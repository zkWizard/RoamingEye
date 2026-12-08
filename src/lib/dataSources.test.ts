import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { FEEDS } from "../live/feedHealth/config";
import {
  SATELLITE_GROUPS,
  satelliteOverlayId,
} from "../live/satellites/groups";
import { HIRES_LAYER } from "./imagery";
import { PLAIN_LAYER_NAMES } from "./plainLanguage";
import { LAYERS, LAYER_ORDER } from "./timeline";
import {
  DATA_ENTRIES,
  NON_DATA_SURFACES,
  OTHER_SOURCES,
  SATELLITES,
  yearsInOrbit,
} from "./dataSources";

const SRC = fileURLToPath(new URL("..", import.meta.url));
const ROOT = fileURLToPath(new URL("../..", import.meta.url));

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

function overlayIds(): string[] {
  const ids: string[] = [];
  for (const file of walk(SRC)) {
    if (!file.endsWith(".ts") || file.endsWith(".test.ts")) continue;
    const text = readFileSync(file, "utf8");
    for (const match of text.matchAll(/readonly id = "([^"]+)"/g)) {
      ids.push(match[1]);
    }
  }
  return ids;
}

function menuIds(): string[] {
  const ids: string[] = [];
  for (const file of walk(join(SRC, "live"))) {
    if (!file.endsWith("menu.ts")) continue;
    const text = readFileSync(file, "utf8");
    for (const match of text.matchAll(/id:\s*"([a-z0-9-]+)"/g)) {
      ids.push(match[1]);
    }
  }
  return ids;
}

function covered(
  kind: "layer" | "feed" | "overlay" | "menu" | "hls"
): Set<string> {
  const ids = new Set<string>();
  for (const entry of DATA_ENTRIES) {
    if (kind === "layer" && entry.layerId) ids.add(entry.layerId);
    if (kind === "hls" && entry.hls) ids.add(entry.id);
    if (kind === "feed") for (const id of entry.feedIds) ids.add(id);
    if (kind === "overlay") for (const id of entry.overlayIds) ids.add(id);
    if (kind === "menu") for (const id of entry.menuIds) ids.add(id);
  }
  if (kind === "overlay") {
    for (const surface of NON_DATA_SURFACES) ids.add(surface.id);
  }
  return ids;
}

function strings(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) {
    for (const item of value) strings(item, out);
  } else if (value && typeof value === "object") {
    for (const item of Object.values(value)) strings(item, out);
  }
  return out;
}

describe("data sources registry", () => {
  it("names every science layer in the words the app shows", () => {
    const layers = covered("layer");
    for (const id of LAYER_ORDER) {
      expect(layers.has(id), id).toBe(true);
      const entry = DATA_ENTRIES.find((item) => item.layerId === id);
      const dataset = LAYERS[id].dataset;
      expect(entry, id).toBeDefined();
      expect(dataset, id).toBeDefined();
      if (!entry || !dataset) return;
      expect(entry.productId).toBe(LAYERS[id].wmsLayer);
      expect(entry.dataset).toContain(dataset.shortName);
      expect(entry.name).toBe(PLAIN_LAYER_NAMES[id]);
    }
  });

  it("names the high-res study patch", () => {
    const entry = DATA_ENTRIES.find((item) => item.hls);
    expect(entry?.id).toBe(HIRES_LAYER.id);
    expect(entry?.productId).toBe(HIRES_LAYER.wmsLayer);
    expect(entry?.dataset).toContain(HIRES_LAYER.dataset.shortName);
  });

  it("names every live feed", () => {
    const feeds = covered("feed");
    for (const feed of FEEDS) {
      expect(feeds.has(feed.id), feed.id).toBe(true);
    }
    for (const entry of DATA_ENTRIES) {
      for (const id of entry.feedIds) {
        expect(
          FEEDS.some((feed) => feed.id === id),
          id
        ).toBe(true);
      }
    }
  });

  it("names every map overlay, or says why it is not data", () => {
    const overlays = covered("overlay");
    for (const id of overlayIds()) {
      expect(overlays.has(id), id).toBe(true);
    }
    for (const group of SATELLITE_GROUPS) {
      expect(overlays.has(satelliteOverlayId(group.id))).toBe(true);
    }
  });

  it("names every live menu entry", () => {
    const menus = covered("menu");
    for (const id of menuIds()) {
      expect(menus.has(id), id).toBe(true);
    }
  });

  it("keeps ids unique and safe for a link", () => {
    const entryIds = DATA_ENTRIES.map((entry) => entry.id);
    const satelliteIds = SATELLITES.map((satellite) => satellite.id);
    expect(new Set(entryIds).size).toBe(entryIds.length);
    expect(new Set(satelliteIds).size).toBe(satelliteIds.length);
    for (const id of [...entryIds, ...satelliteIds]) {
      expect(id).toMatch(/^[a-z0-9-]+$/);
    }
    for (const id of satelliteIds) {
      expect(entryIds).not.toContain(id);
    }
    for (const satellite of SATELLITES) {
      for (const id of satellite.entryIds) {
        expect(entryIds).toContain(id);
      }
    }
    for (const entry of DATA_ENTRIES) {
      for (const id of entry.satelliteIds) {
        expect(satelliteIds).toContain(id);
      }
    }
    const other = OTHER_SOURCES.map((source) => source.id);
    expect(new Set(other).size).toBe(other.length);
  });

  it("counts years from the launch date", () => {
    expect(yearsInOrbit("2017-11-18", new Date("2026-12-08T00:00:00Z"))).toBe(
      9
    );
    expect(yearsInOrbit("1999-12-18", new Date("2026-12-08T00:00:00Z"))).toBe(
      26
    );
    expect(yearsInOrbit("2026-12-08", new Date("2026-12-08T00:00:00Z"))).toBe(
      0
    );
  });

  it("keeps the satellite card facts short enough to scan", () => {
    for (const satellite of SATELLITES) {
      const sentences = satellite.gives
        .split(/[.!?]+/)
        .map((part) => part.trim())
        .filter(Boolean);
      expect(sentences, satellite.id).toHaveLength(1);
      expect(satellite.gives.length, satellite.id).toBeLessThan(110);
      expect(satellite.heightKm, satellite.id).toMatch(/\d/);
      expect(satellite.heightKm, satellite.id).toMatch(/km/i);
      expect(satellite.heightKm.length, satellite.id).toBeLessThan(20);
      expect(satellite.sees.length, satellite.id).toBeLessThan(40);
      const launched = satellite.launched ?? satellite.launchLabel;
      expect(launched.length, satellite.id).toBeLessThan(32);
      const operator = satellite.operatorShort ?? satellite.operator;
      expect(operator.length, satellite.id).toBeLessThan(48);
      expect(satellite.altitude.length, satellite.id).toBeGreaterThan(
        satellite.heightKm.length
      );
      expect(satellite.revisit.length, satellite.id).toBeGreaterThan(
        satellite.sees.length
      );
      for (const line of [
        satellite.gives,
        satellite.heightKm,
        satellite.sees,
        launched,
        operator,
      ]) {
        expect(line, satellite.id).not.toMatch(
          /status page|lists the|updated \d/i
        );
      }
    }
  });

  it("ships a picture for every satellite card", () => {
    for (const satellite of SATELLITES) {
      expect(
        existsSync(join(ROOT, "public", "sources", satellite.image.file)),
        satellite.image.file
      ).toBe(true);
    }
  });

  it("does not use an em dash in the copy", () => {
    for (const text of strings({
      DATA_ENTRIES,
      SATELLITES,
      OTHER_SOURCES,
      NON_DATA_SURFACES,
    })) {
      expect(text).not.toMatch(/[\u2013\u2014]/);
    }
  });
});
