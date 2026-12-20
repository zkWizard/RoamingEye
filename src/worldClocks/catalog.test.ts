import { describe, expect, it } from "vitest";
import { findCityByName, WORLD_CITIES } from "./catalog";
import { formatClockFace } from "./clock";

describe("world city catalog", () => {
  it("lists at least 40 cities with zones Intl can read", () => {
    expect(WORLD_CITIES.length).toBeGreaterThanOrEqual(40);
    const instant = new Date("2026-06-15T12:00:00Z");
    const ids = new Set<string>();
    for (const city of WORLD_CITIES) {
      expect(ids.has(city.id)).toBe(false);
      ids.add(city.id);
      expect(city.timeZone.includes("/")).toBe(true);
      expect(formatClockFace(instant, city.timeZone)).toMatch(
        /^\d{1,2}:\d{2} [ap]m$/
      );
    }
  });

  it("finds Tokyo and New York by everyday names", () => {
    expect(findCityByName("Tokyo")?.timeZone).toBe("Asia/Tokyo");
    expect(findCityByName("new york")?.id).toBe("new-york");
  });
});
