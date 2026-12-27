import { describe, expect, it } from "vitest";
import { EARTH_EXTREMES, EXTREME_COUNT, extremeById } from "./data";

describe("Earth's Extremes dataset", () => {
  it("holds 16 unique record-holding places", () => {
    expect(EXTREME_COUNT).toBe(16);
    expect(EARTH_EXTREMES).toHaveLength(16);
    const ids = new Set(EARTH_EXTREMES.map((extreme) => extreme.id));
    const names = new Set(EARTH_EXTREMES.map((extreme) => extreme.name));
    expect(ids.size).toBe(16);
    expect(names.size).toBe(16);
  });

  it("gives every stop a valid pose, badge, stat, and everyday story", () => {
    for (const extreme of EARTH_EXTREMES) {
      expect(extremeById(extreme.id)?.name).toBe(extreme.name);
      expect(extreme.lat).toBeGreaterThanOrEqual(-90);
      expect(extreme.lat).toBeLessThanOrEqual(90);
      expect(extreme.lon).toBeGreaterThanOrEqual(-180);
      expect(extreme.lon).toBeLessThanOrEqual(180);
      expect(extreme.distance).toBeGreaterThan(1.05);
      expect(extreme.distance).toBeLessThan(2.2);
      expect(extreme.badge.trim().length).toBeGreaterThan(0);
      expect(extreme.badge).not.toBe(extreme.badge.toUpperCase());
      expect(extreme.stat.trim().length).toBeGreaterThan(0);
      expect(extreme.story.trim().endsWith(".")).toBe(true);
      expect(extreme.story.includes("\u2014")).toBe(false);
      expect(extreme.name.includes("\u2014")).toBe(false);
      expect(extreme.stat.includes("\u2014")).toBe(false);
      expect(extreme.badge.includes("\u2014")).toBe(false);
      expect(extreme.aliases.length).toBeGreaterThan(0);
      expect(extreme.pictureHalfDeg).toBeGreaterThan(0.2);
      expect(["photo", "relief"]).toContain(extreme.pictureKind);
    }
  });

  it("covers the named records from the showcase brief", () => {
    const ids = EARTH_EXTREMES.map((extreme) => extreme.id);
    expect(ids).toEqual(
      expect.arrayContaining([
        "everest",
        "mariana",
        "death-valley",
        "oymyakon",
        "vostok",
        "mawsynram",
        "atacama",
        "point-nemo",
        "tristan",
        "angel-falls",
        "dead-sea",
        "nile",
        "grand-canyon",
        "commonwealth-bay",
        "inga-falls",
      ])
    );
  });

  it("gives Inga Falls a water number instead of repeating the badge", () => {
    const inga = extremeById("inga-falls");
    expect(inga?.stat).toMatch(/25,800/);
    expect(inga?.story.includes("More water than any other waterfall")).toBe(
      false
    );
  });
});
