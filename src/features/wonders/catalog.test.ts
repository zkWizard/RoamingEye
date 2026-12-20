import { describe, expect, it } from "vitest";
import { WONDER_PLACE_COUNT, WONDER_PLACES, wonderById } from "./catalog";
import { WONDER_CATEGORY_LABEL } from "./copy";

const NAMES = [
  "Grand Canyon",
  "Great Barrier Reef",
  "Machu Picchu",
  "Mount Fuji",
  "Victoria Falls",
  "Petra",
  "Serengeti",
  "Banff",
  "Angkor Wat",
  "Iceland northern lights",
  "Galapagos Islands",
  "Yosemite Valley",
  "Ha Long Bay",
  "Patagonia",
  "Santorini",
];

describe("wonders catalog", () => {
  it("holds at least 40 famous places", () => {
    expect(WONDER_PLACE_COUNT).toBeGreaterThanOrEqual(40);
    expect(WONDER_PLACES).toHaveLength(WONDER_PLACE_COUNT);
  });

  it("includes the places a first visit is likely to look for", () => {
    const names = new Set(WONDER_PLACES.map((place) => place.name));
    for (const name of NAMES) {
      expect(names.has(name), name).toBe(true);
    }
  });

  it("gives every place a real Earth spot, category, and plain copy", () => {
    const ids = new Set<string>();
    const names = new Set<string>();
    for (const place of WONDER_PLACES) {
      expect(place.id.length, place.id).toBeGreaterThan(0);
      expect(ids.has(place.id), place.id).toBe(false);
      ids.add(place.id);
      expect(names.has(place.name), place.name).toBe(false);
      names.add(place.name);
      expect(Number.isFinite(place.lat), place.id).toBe(true);
      expect(Number.isFinite(place.lon), place.id).toBe(true);
      expect(place.lat, place.id).toBeGreaterThanOrEqual(-90);
      expect(place.lat, place.id).toBeLessThanOrEqual(90);
      expect(place.lon, place.id).toBeGreaterThanOrEqual(-180);
      expect(place.lon, place.id).toBeLessThanOrEqual(180);
      expect(place.distance, place.id).toBeGreaterThan(1.1);
      expect(place.distance, place.id).toBeLessThan(2.1);
      expect(WONDER_CATEGORY_LABEL[place.category], place.id).toBeTruthy();
      expect(place.region.trim().length, place.id).toBeGreaterThan(0);
      expect(place.blurb.trim().endsWith("."), place.id).toBe(true);
      expect(place.bestMonths.trim().length, place.id).toBeGreaterThan(0);
      expect(place.blurb.includes("\u2014"), place.id).toBe(false);
      expect(place.name.includes("\u2014"), place.id).toBe(false);
      expect(place.bestMonths.includes("\u2014"), place.id).toBe(false);
      expect(wonderById(place.id)?.name).toBe(place.name);
    }
  });
});
