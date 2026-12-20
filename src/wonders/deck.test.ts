import { describe, expect, it } from "vitest";
import { LAYERS, type LayerId } from "../lib/timeline";
import { WONDERS, WONDER_COUNT } from "./deck";

const LAYER_IDS = new Set<string>(Object.keys(LAYERS));

describe("wonder deck", () => {
  it("holds at least 36 places", () => {
    expect(WONDER_COUNT).toBeGreaterThanOrEqual(36);
    expect(WONDERS).toHaveLength(WONDER_COUNT);
  });

  it("gives every entry a valid Earth coordinate and camera pose", () => {
    for (const wonder of WONDERS) {
      expect(Number.isFinite(wonder.lat), wonder.id).toBe(true);
      expect(Number.isFinite(wonder.lon), wonder.id).toBe(true);
      expect(wonder.lat, wonder.id).toBeGreaterThanOrEqual(-90);
      expect(wonder.lat, wonder.id).toBeLessThanOrEqual(90);
      expect(wonder.lon, wonder.id).toBeGreaterThanOrEqual(-180);
      expect(wonder.lon, wonder.id).toBeLessThanOrEqual(180);
      expect(wonder.distance, wonder.id).toBeGreaterThan(1.05);
      expect(wonder.distance, wonder.id).toBeLessThan(2.2);
      expect(wonder.pitch, wonder.id).toBeGreaterThanOrEqual(0);
      expect(wonder.pitch, wonder.id).toBeLessThanOrEqual(55);
      expect(wonder.heading, wonder.id).toBeGreaterThanOrEqual(-180);
      expect(wonder.heading, wonder.id).toBeLessThanOrEqual(180);
    }
  });

  it("keeps ids and names unique, with plain copy and a real layer", () => {
    const ids = new Set<string>();
    const names = new Set<string>();
    for (const wonder of WONDERS) {
      expect(wonder.id.length, wonder.id).toBeGreaterThan(0);
      expect(ids.has(wonder.id), wonder.id).toBe(false);
      ids.add(wonder.id);
      expect(names.has(wonder.name), wonder.name).toBe(false);
      names.add(wonder.name);
      expect(wonder.region.trim().length, wonder.id).toBeGreaterThan(0);
      expect(wonder.blurb.trim().endsWith("."), wonder.id).toBe(true);
      expect(wonder.blurb.includes("\u2014"), wonder.id).toBe(false);
      expect(wonder.name.includes("\u2014"), wonder.id).toBe(false);
      if (wonder.layer !== "photo") {
        expect(LAYER_IDS.has(wonder.layer), wonder.id).toBe(true);
        const layer: LayerId = wonder.layer;
        expect(LAYERS[layer].id).toBe(layer);
      }
    }
  });
});
