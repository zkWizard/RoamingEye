import { describe, expect, it } from "vitest";
import { FEEDS, feedById, type FeedDefinition } from "./config";
import { evaluate } from "./evaluate";
import type { ProbeResult } from "./types";

const NOW = Date.parse("2026-12-02T12:00:00Z");

function feed(id: string): FeedDefinition {
  const found = feedById(id);
  if (!found) throw new Error(`missing feed ${id}`);
  return found;
}

function ok(newestMs: number | null, quiet = false): ProbeResult {
  return { ok: true, newestMs, quiet, detail: null };
}

describe("feed list", () => {
  it("names each source once and keeps the copy free of dashes", () => {
    const ids = FEEDS.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual([
      "usgs",
      "gibs-true-color",
      "fires-noaa20",
      "fires-noaa21",
      "wfigs",
      "cyclones-noaa",
      "snapshot-cyclones",
      "snapshot-wind",
      "open-meteo",
      "rainviewer",
      "celestrak",
      "nominatim",
      "terrain",
      "basemap",
    ]);
    for (const item of FEEDS) {
      const text = [
        item.name,
        item.about,
        item.cadence,
        item.copy.healthy,
        item.copy.delayed,
        item.copy.missed,
        item.copy.replied,
        item.copy.quietHealthy ?? "",
        item.copy.unchecked ?? "",
      ].join("\n");
      expect(text, item.id).not.toMatch(/[—–]/);
    }
  });

  it("holds the satellite list for two hours", () => {
    expect(feed("celestrak").minAttemptMs).toBeGreaterThanOrEqual(
      2 * 60 * 60 * 1000
    );
    expect(feed("celestrak").uncheckedOnBrowserBlock).toBe(true);
  });
});

describe("evaluate", () => {
  it("calls a fresh earthquake list healthy", () => {
    const verdict = evaluate(feed("usgs"), ok(NOW - 60_000), NOW);
    expect(verdict.status).toBe("healthy");
    expect(verdict.reachable).toBe("yes");
    expect(verdict.explanation).toBe(feed("usgs").copy.healthy);
  });

  it("calls a stale earthquake list delayed", () => {
    const verdict = evaluate(feed("usgs"), ok(NOW - 30 * 60_000), NOW);
    expect(verdict.status).toBe("delayed");
    expect(verdict.explanation).toBe(feed("usgs").copy.delayed);
  });

  it("does not call a browser block Down when the feed says it cannot be checked", () => {
    const verdict = evaluate(
      feed("celestrak"),
      { ok: false, failure: "blocked" },
      NOW
    );
    expect(verdict.status).toBe("unchecked");
    expect(verdict.reachable).toBe("unknown");
    expect(verdict.explanation).toMatch(/cannot be checked from the browser/i);
    expect(verdict.explanation).not.toMatch(/down/i);
  });

  it("treats the same block as Down for a feed the browser should be able to read", () => {
    const verdict = evaluate(
      feed("usgs"),
      { ok: false, failure: "blocked" },
      NOW
    );
    expect(verdict.status).toBe("down");
    expect(verdict.reachable).toBe("no");
    expect(verdict.explanation).toBe(feed("usgs").copy.missed);
  });

  it("keeps an HTTP error reachable and Down", () => {
    const verdict = evaluate(feed("usgs"), { ok: false, failure: "http" }, NOW);
    expect(verdict.status).toBe("down");
    expect(verdict.reachable).toBe("yes");
    expect(verdict.explanation).toBe(feed("usgs").copy.replied);
  });

  it("does not treat a rate limit as Down", () => {
    const verdict = evaluate(
      feed("open-meteo"),
      { ok: false, failure: "rate-limit" },
      NOW
    );
    expect(verdict.status).toBe("delayed");
    expect(verdict.reachable).toBe("yes");
    expect(verdict.explanation).toMatch(/slow down/);
  });

  it("treats an empty storm map as healthy even when the last edit is old", () => {
    const verdict = evaluate(
      feed("cyclones-noaa"),
      ok(NOW - 40 * 86_400_000, true),
      NOW
    );
    expect(verdict.status).toBe("healthy");
    expect(verdict.explanation).toBe(feed("cyclones-noaa").copy.quietHealthy);
  });

  it("marks daily photos by UTC day, not by the clock time", () => {
    const photo = feed("gibs-true-color");
    const yesterday = evaluate(
      photo,
      ok(Date.parse("2026-12-01T00:00:00Z")),
      NOW
    );
    const threeDays = evaluate(
      photo,
      ok(Date.parse("2026-11-29T00:00:00Z")),
      NOW
    );
    expect(yesterday.status).toBe("healthy");
    expect(yesterday.newestKind).toBe("day");
    expect(threeDays.status).toBe("delayed");
  });

  it("accepts today or yesterday for fire detections", () => {
    const fires = feed("fires-noaa20");
    expect(
      evaluate(fires, ok(Date.parse("2026-12-02T00:00:00Z")), NOW).status
    ).toBe("healthy");
    expect(
      evaluate(fires, ok(Date.parse("2026-12-01T00:00:00Z")), NOW).status
    ).toBe("healthy");
    expect(
      evaluate(fires, ok(Date.parse("2026-11-30T00:00:00Z")), NOW).status
    ).toBe("delayed");
  });

  it("treats a static tile as healthy even when the file is years old", () => {
    const verdict = evaluate(
      feed("terrain"),
      ok(Date.parse("2017-12-02T02:55:39Z")),
      NOW
    );
    expect(verdict.status).toBe("healthy");
    expect(verdict.newestKind).toBe("instant");
  });

  it("says a base map tile has no single clock time", () => {
    const verdict = evaluate(feed("basemap"), ok(null), NOW);
    expect(verdict.status).toBe("healthy");
    expect(verdict.newestKind).toBe("undated");
  });

  it("does not trust a timestamp that is far ahead of this device", () => {
    const verdict = evaluate(feed("usgs"), ok(NOW + 60 * 60_000), NOW);
    expect(verdict.status).toBe("delayed");
    expect(verdict.explanation).toMatch(/ahead of this device/);
  });
});
