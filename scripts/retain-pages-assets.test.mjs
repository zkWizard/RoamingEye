import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  MANIFEST_NAME,
  RETENTION_MS,
  formatManifest,
  isHashedAsset,
  parseManifest,
  planAssetRetention,
  retainPagesAssets,
} from "./retain-pages-assets.mjs";

const NOW = Date.parse("2026-12-02T13:00:00.000Z");
const DAY = 24 * 60 * 60 * 1000;
const OLD_CHUNK = "nearHereController-DVNf2epL.js";
const NEW_CHUNK = "placeInsightsController-BmaeJds1.js";
const ENTRY = "index-NewHash11.js";
const PREVIOUS_ENTRY = "index-OldHash11.js";

function iso(ms) {
  return new Date(ms).toISOString();
}

describe("isHashedAsset", () => {
  it("accepts Vite content hashes and rejects unhashed site files", () => {
    expect(isHashedAsset(OLD_CHUNK)).toBe(true);
    expect(isHashedAsset(NEW_CHUNK)).toBe(true);
    expect(isHashedAsset("index-CDzPGmQE.css")).toBe(true);
    expect(isHashedAsset("fonts/geist-AbCdEf12.woff2")).toBe(true);
    expect(isHashedAsset("vendor-AbCdEfGh.js.map")).toBe(true);
    // Real names from a production build. The hash may include "-" or "_".
    expect(isHashedAsset("cities-DQtPS6O-.js")).toBe(true);
    expect(isHashedAsset("boot-u8x2niU_.js")).toBe(true);
    expect(isHashedAsset("markerPick-BB-eYi--.js")).toBe(true);
    expect(isHashedAsset("tiltUi--IYN2cQi.js")).toBe(true);
    expect(isHashedAsset("tiles-extras-BX70m0Hh.js")).toBe(true);
    expect(isHashedAsset("geist-cyrillic-ext-wght-normal-DjL33-gN.woff2")).toBe(
      true
    );

    expect(isHashedAsset("index.html")).toBe(false);
    expect(isHashedAsset("sw.js")).toBe(false);
    expect(isHashedAsset("sw-AbCdEfGh.js")).toBe(false);
    expect(isHashedAsset("service-worker.js")).toBe(false);
    expect(isHashedAsset("service-worker-AbCdEfGh.js")).toBe(false);
    expect(isHashedAsset("service-worker-BB-eYi--.js")).toBe(false);
    expect(isHashedAsset("registerSW.js")).toBe(false);
    expect(isHashedAsset("workbox-AbCdEfGh.js")).toBe(false);
    expect(isHashedAsset("manifest.json")).toBe(false);
    expect(isHashedAsset("manifest.webmanifest")).toBe(false);
    expect(isHashedAsset(MANIFEST_NAME)).toBe(false);
    expect(isHashedAsset("nearHereController.js")).toBe(false);
    expect(isHashedAsset("chunk-AbCdEfG.js")).toBe(false);
    expect(isHashedAsset("../secrets-AbCdEfGh.js")).toBe(false);
    expect(isHashedAsset("/tmp/chunk-AbCdEfGh.js")).toBe(false);
  });
});

describe("planAssetRetention", () => {
  it("carries a previous chunk and never replaces a file in the new build", () => {
    const plan = planAssetRetention({
      previous: [OLD_CHUNK, ENTRY, "index.html", "sw.js", "cities-DQtPS6O-.js"],
      next: [ENTRY, NEW_CHUNK],
      manifest: { [OLD_CHUNK]: iso(NOW - 2 * DAY), [ENTRY]: iso(NOW - DAY) },
      now: NOW,
    });
    expect(plan.copy).toEqual(["cities-DQtPS6O-.js", OLD_CHUNK]);
    expect(plan.pruned).toEqual([]);
    expect(plan.manifest["cities-DQtPS6O-.js"]).toBe(iso(NOW));
    expect(plan.manifest[OLD_CHUNK]).toBe(iso(NOW - 2 * DAY));
    expect(plan.manifest[ENTRY]).toBe(iso(NOW - DAY));
    expect(plan.manifest[NEW_CHUNK]).toBe(iso(NOW));
    expect(plan.manifest["index.html"]).toBeUndefined();
  });

  it("keeps a current file even when its first-seen time is past 7 days", () => {
    const seen = iso(NOW - 30 * DAY);
    const plan = planAssetRetention({
      previous: [ENTRY],
      next: [ENTRY],
      manifest: { [ENTRY]: seen },
      now: NOW,
    });
    expect(plan.copy).toEqual([]);
    expect(plan.pruned).toEqual([]);
    expect(plan.manifest[ENTRY]).toBe(seen);
  });

  it("prunes carried files older than 7 days and keeps one at exactly 7 days", () => {
    const aged = "exportPanel-OldButOk1.js";
    const expired = "liveSatellites-TooOld111.js";
    const plan = planAssetRetention({
      previous: [aged, expired],
      next: [],
      manifest: {
        [aged]: iso(NOW - RETENTION_MS),
        [expired]: iso(NOW - RETENTION_MS - 1),
      },
      now: NOW,
    });
    expect(plan.copy).toEqual([aged]);
    expect(plan.pruned).toEqual([expired]);
    expect(plan.manifest[aged]).toBe(iso(NOW - RETENTION_MS));
    expect(plan.manifest[expired]).toBeUndefined();
  });

  it("starts the clock now when the manifest is missing or silent about a file", () => {
    const plan = planAssetRetention({
      previous: [OLD_CHUNK, PREVIOUS_ENTRY],
      next: [ENTRY],
      manifest: null,
      now: NOW,
    });
    expect(plan.copy).toEqual([PREVIOUS_ENTRY, OLD_CHUNK]);
    expect(plan.manifest[OLD_CHUNK]).toBe(iso(NOW));
    expect(plan.manifest[PREVIOUS_ENTRY]).toBe(iso(NOW));
    expect(plan.manifest[ENTRY]).toBe(iso(NOW));
  });

  it("ignores a corrupt manifest the same way as a missing one", () => {
    expect(parseManifest("{")).toBeNull();
    expect(parseManifest("[]")).toBeNull();
    expect(parseManifest('{"nope":1}')).toEqual({});
    const plan = planAssetRetention({
      previous: [OLD_CHUNK],
      next: [],
      manifest: parseManifest("not json"),
      now: NOW,
    });
    expect(plan.copy).toEqual([OLD_CHUNK]);
    expect(plan.manifest[OLD_CHUNK]).toBe(iso(NOW));
  });
});

describe("retainPagesAssets", () => {
  it("copies previous hashed files and leaves unhashed files from the new build", () => {
    const root = mkdtempSync(join(tmpdir(), "retain-assets-"));
    const previous = join(root, "previous");
    const dist = join(root, "dist");
    try {
      mkdirSync(join(previous, "assets"), { recursive: true });
      mkdirSync(join(dist, "assets"), { recursive: true });
      writeFileSync(join(previous, "index.html"), "old html");
      writeFileSync(join(previous, "sw.js"), "old sw");
      writeFileSync(join(previous, "manifest.json"), '{"name":"old"}');
      writeFileSync(join(previous, "manifest.webmanifest"), "old web");
      writeFileSync(join(previous, "assets", OLD_CHUNK), "old near here");
      writeFileSync(join(previous, "assets", PREVIOUS_ENTRY), "old entry");
      writeFileSync(
        join(previous, "assets", "service-worker-AbCdEfGh.js"),
        "old worker"
      );
      writeFileSync(join(previous, "assets", "plain.js"), "not hashed");
      writeFileSync(
        join(previous, "assets", MANIFEST_NAME),
        formatManifest({
          [OLD_CHUNK]: iso(NOW - 2 * DAY),
          [PREVIOUS_ENTRY]: iso(NOW - 8 * DAY),
          [ENTRY]: iso(NOW - DAY),
        })
      );
      writeFileSync(join(dist, "index.html"), "new html");
      writeFileSync(join(dist, "sw.js"), "new sw");
      writeFileSync(join(dist, "manifest.json"), '{"name":"new"}');
      writeFileSync(join(dist, "manifest.webmanifest"), "new web");
      writeFileSync(join(dist, "assets", ENTRY), "new entry bytes");
      writeFileSync(join(dist, "assets", NEW_CHUNK), "new insights");
      // Same name as a file we must not overwrite, with different bytes.
      writeFileSync(join(previous, "assets", ENTRY), "previous entry bytes");

      const result = retainPagesAssets({
        previousRoot: previous,
        distRoot: dist,
        now: NOW,
      });

      expect(readFileSync(join(dist, "index.html"), "utf8")).toBe("new html");
      expect(readFileSync(join(dist, "sw.js"), "utf8")).toBe("new sw");
      expect(readFileSync(join(dist, "manifest.json"), "utf8")).toBe(
        '{"name":"new"}'
      );
      expect(readFileSync(join(dist, "manifest.webmanifest"), "utf8")).toBe(
        "new web"
      );
      expect(readFileSync(join(dist, "assets", OLD_CHUNK), "utf8")).toBe(
        "old near here"
      );
      expect(readFileSync(join(dist, "assets", ENTRY), "utf8")).toBe(
        "new entry bytes"
      );
      expect(readFileSync(join(dist, "assets", NEW_CHUNK), "utf8")).toBe(
        "new insights"
      );
      expect(result.copied).toBe(1);
      expect(result.pruned).toEqual([PREVIOUS_ENTRY]);
      expect(existsSyncSafe(join(dist, "assets", PREVIOUS_ENTRY))).toBe(false);
      expect(
        existsSyncSafe(join(dist, "assets", "service-worker-AbCdEfGh.js"))
      ).toBe(false);
      expect(existsSyncSafe(join(dist, "assets", "plain.js"))).toBe(false);

      const written = JSON.parse(
        readFileSync(join(dist, "assets", MANIFEST_NAME), "utf8")
      );
      expect(written[OLD_CHUNK]).toBe(iso(NOW - 2 * DAY));
      expect(written[ENTRY]).toBe(iso(NOW - DAY));
      expect(written[NEW_CHUNK]).toBe(iso(NOW));
      expect(written[PREVIOUS_ENTRY]).toBeUndefined();
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("keeps previous hashed files when gh-pages has no manifest yet", () => {
    const root = mkdtempSync(join(tmpdir(), "retain-first-"));
    const previous = join(root, "previous");
    const dist = join(root, "dist");
    try {
      mkdirSync(join(previous, "assets"), { recursive: true });
      mkdirSync(join(dist, "assets"), { recursive: true });
      writeFileSync(join(previous, "assets", OLD_CHUNK), "still served");
      writeFileSync(join(dist, "index.html"), "new html");
      writeFileSync(join(dist, "assets", NEW_CHUNK), "new");

      const result = retainPagesAssets({
        previousRoot: previous,
        distRoot: dist,
        now: NOW,
      });

      expect(readFileSync(join(dist, "assets", OLD_CHUNK), "utf8")).toBe(
        "still served"
      );
      expect(readFileSync(join(dist, "index.html"), "utf8")).toBe("new html");
      expect(result.warnings).toEqual([]);
      expect(result.summary).toContain("1 carried");
      expect(result.summary).toContain("7 day clock");
      const written = JSON.parse(
        readFileSync(join(dist, "assets", MANIFEST_NAME), "utf8")
      );
      expect(written[OLD_CHUNK]).toBe(iso(NOW));
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe("retain-pages-assets CLI", () => {
  it("copies a previous chunk into dist when given a fake gh-pages tree", () => {
    const root = mkdtempSync(join(tmpdir(), "retain-cli-"));
    const previous = join(root, "gh-pages");
    const dist = join(root, "dist");
    const repo = join(dirname(fileURLToPath(import.meta.url)), "..");
    try {
      mkdirSync(join(previous, "assets"), { recursive: true });
      mkdirSync(join(dist, "assets"), { recursive: true });
      writeFileSync(join(previous, "index.html"), "old html");
      writeFileSync(join(previous, "assets", OLD_CHUNK), "old chunk");
      writeFileSync(join(dist, "index.html"), "new html");
      writeFileSync(join(dist, "assets", NEW_CHUNK), "new chunk");

      const output = execFileSync(
        "node",
        [
          "scripts/retain-pages-assets.mjs",
          "--previous",
          previous,
          "--dist",
          dist,
        ],
        { cwd: repo, encoding: "utf8" }
      );

      expect(output).toContain("1 carried");
      expect(readFileSync(join(dist, "assets", OLD_CHUNK), "utf8")).toBe(
        "old chunk"
      );
      expect(readFileSync(join(dist, "index.html"), "utf8")).toBe("new html");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

function existsSyncSafe(path) {
  try {
    readFileSync(path);
    return true;
  } catch {
    return false;
  }
}
