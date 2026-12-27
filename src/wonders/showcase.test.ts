import { describe, expect, it } from "vitest";
import { LAYERS, isAvailable, type LayerId } from "../lib/timeline";
import { WATER_SHOWCASE_MONTH } from "../lib/waterTimeline";
import { WonderDeck } from "./shuffle";
import { SHOWCASE_COUNT, SHOWCASE_SPOTS } from "./showcase";

const LAYER_IDS = new Set<string>(Object.keys(LAYERS));
const REQUIRED_LAYERS: readonly LayerId[] = [
  "nightlights",
  "water",
  "precip",
  "swe",
  "snow",
  "ndvi",
  "aerosol",
];

describe("surprise showcase", () => {
  it("holds a rich reel of curated Earth views", () => {
    expect(SHOWCASE_COUNT).toBeGreaterThanOrEqual(16);
    expect(SHOWCASE_SPOTS).toHaveLength(SHOWCASE_COUNT);
  });

  it("includes the everyday maps and the iconic live Earth views", () => {
    const layers = new Set(SHOWCASE_SPOTS.map((spot) => spot.layer));
    for (const id of REQUIRED_LAYERS) {
      expect(layers.has(id), id).toBe(true);
    }
    expect(SHOWCASE_SPOTS.some((spot) => spot.id === "nile-night-lights")).toBe(
      true
    );
    expect(SHOWCASE_SPOTS.some((spot) => spot.id === "lake-mead-water")).toBe(
      true
    );
    expect(
      SHOWCASE_SPOTS.some((spot) => spot.id === "pacific-northwest-rain")
    ).toBe(true);
    expect(SHOWCASE_SPOTS.some((spot) => spot.id === "alps-snow-cover")).toBe(
      true
    );
    expect(SHOWCASE_SPOTS.some((spot) => spot.id === "arctic-sea-ice")).toBe(
      true
    );
    expect(SHOWCASE_SPOTS.some((spot) => spot.id === "sahara-dust")).toBe(true);
  });

  it("gives every spot a valid camera, plain copy, and a catalog layer", () => {
    const ids = new Set<string>();
    const names = new Set<string>();
    for (const spot of SHOWCASE_SPOTS) {
      expect(spot.id.length, spot.id).toBeGreaterThan(0);
      expect(ids.has(spot.id), spot.id).toBe(false);
      ids.add(spot.id);
      expect(names.has(spot.name), spot.name).toBe(false);
      names.add(spot.name);
      expect(spot.region.trim().length, spot.id).toBeGreaterThan(0);
      expect(spot.blurb.trim().endsWith("."), spot.id).toBe(true);
      expect(spot.blurb.includes("\u2014"), spot.id).toBe(false);
      expect(spot.name.includes("\u2014"), spot.id).toBe(false);
      expect(spot.blurb.includes("."), spot.id).toBe(true);
      expect(spot.lat, spot.id).toBeGreaterThanOrEqual(-90);
      expect(spot.lat, spot.id).toBeLessThanOrEqual(90);
      expect(spot.lon, spot.id).toBeGreaterThanOrEqual(-180);
      expect(spot.lon, spot.id).toBeLessThanOrEqual(180);
      expect(spot.distance, spot.id).toBeGreaterThan(1.05);
      expect(spot.distance, spot.id).toBeLessThan(2.2);
      expect(spot.pitch, spot.id).toBeGreaterThanOrEqual(0);
      expect(spot.pitch, spot.id).toBeLessThanOrEqual(55);
      if (spot.layer !== "photo") {
        expect(LAYER_IDS.has(spot.layer), spot.id).toBe(true);
        expect(LAYERS[spot.layer].id).toBe(spot.layer);
      }
    }
  });

  it("pins known good dates for historical and swath layers", () => {
    const mead = SHOWCASE_SPOTS.find((spot) => spot.id === "lake-mead-water");
    expect(mead?.date).toEqual({
      year: WATER_SHOWCASE_MONTH.year,
      month: WATER_SHOWCASE_MONTH.month,
    });
    for (const spot of SHOWCASE_SPOTS) {
      if (spot.layer === "photo") continue;
      if (spot.latest) {
        expect(spot.layer, spot.id).toBe("precip");
        continue;
      }
      expect(spot.date, spot.id).toBeDefined();
      expect(isAvailable(LAYERS[spot.layer], spot.date!), spot.id).toBe(true);
    }
  });

  it("never repeats a showcase spot until the reel is finished", () => {
    const deck = new WonderDeck(SHOWCASE_SPOTS, () => 0.37);
    const seen = new Set<string>();
    let previous = "";
    for (let i = 0; i < SHOWCASE_SPOTS.length; i++) {
      const spot = deck.next();
      expect(seen.has(spot.id), spot.id).toBe(false);
      expect(spot.id).not.toBe(previous);
      seen.add(spot.id);
      previous = spot.id;
    }
    expect(seen.size).toBe(SHOWCASE_SPOTS.length);
    const next = deck.next();
    expect(next.id).not.toBe(previous);
  });
});
