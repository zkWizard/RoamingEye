import { describe, expect, it } from "vitest";
import { DATA_FEED_MAX_AGE_MS } from "./dataDelay";
import { cacheBust, sourceIsFresh } from "./liveFresh";

const NOW = Date.parse("2026-12-11T23:36:00Z");

describe("live feed freshness", () => {
  it("treats a wind grid inside the status window as fresh", () => {
    const recent = new Date(NOW - 20 * 60 * 60 * 1000).toISOString();
    expect(sourceIsFresh(recent, DATA_FEED_MAX_AGE_MS.wind, NOW)).toBe(true);
  });

  it("treats the nine-day wind file from the live review as stale", () => {
    expect(
      sourceIsFresh("2026-12-02T15:45:00Z", DATA_FEED_MAX_AGE_MS.wind, NOW)
    ).toBe(false);
  });

  it("treats the eleven-day storm file from the live review as stale", () => {
    expect(
      sourceIsFresh(
        "2026-11-30T03:31:47.802Z",
        DATA_FEED_MAX_AGE_MS.cyclones,
        NOW
      )
    ).toBe(false);
  });

  it("busts a snapshot on a five-minute bucket without touching the path", () => {
    const first = cacheBust("https://example.test/data/wind/latest.json", NOW);
    const later = cacheBust(
      "https://example.test/data/wind/latest.json",
      NOW + 5 * 60 * 1000
    );
    expect(first).toContain("/data/wind/latest.json?fresh=");
    expect(first).not.toBe(later);
    expect(cacheBust("/data/cyclones.json?x=1", NOW)).toContain("&fresh=");
  });
});
