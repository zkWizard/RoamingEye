import { describe, expect, it } from "vitest";
import { climateForMonth, DESTINATIONS } from "./catalog";

const CONTINENTS = [
  "Africa",
  "Europe",
  "Asia",
  "North America",
  "South America",
  "Oceania",
] as const;

describe("where to go catalog", () => {
  it("lists at least 40 places across every continent", () => {
    expect(DESTINATIONS.length).toBeGreaterThanOrEqual(40);
    const continents = new Set(DESTINATIONS.map((place) => place.continent));
    for (const continent of CONTINENTS) {
      expect(continents.has(continent)).toBe(true);
    }
  });

  it("gives every place 12 months of highs, lows, rain, and a visit note", () => {
    for (const place of DESTINATIONS) {
      expect(place.months).toHaveLength(12);
      expect(place.lat).toBeGreaterThanOrEqual(-90);
      expect(place.lat).toBeLessThanOrEqual(90);
      expect(place.lon).toBeGreaterThanOrEqual(-180);
      expect(place.lon).toBeLessThanOrEqual(180);
      for (const month of place.months) {
        expect(month.highC).toBeGreaterThan(month.lowC);
        expect(month.note.length).toBeGreaterThan(12);
        expect(month.note.includes("\u2014")).toBe(false);
      }
    }
  });

  it("reads December as the last month", () => {
    const capeTown = DESTINATIONS.find((place) => place.id === "cape-town");
    expect(capeTown).toBeDefined();
    expect(climateForMonth(capeTown!, 12).highC).toBe(25);
  });
});
