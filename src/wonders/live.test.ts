import { describe, expect, it } from "vitest";
import type { Earthquake } from "../lib/earthquakes";
import { loadLiveShowcase, setLiveShowcaseForTest } from "./live";

function quake(
  partial: Partial<Earthquake> & Pick<Earthquake, "lat" | "lon">
): Earthquake {
  return {
    depthKm: 10,
    magnitude: 5,
    time: 1,
    place: "the Pacific",
    ...partial,
  };
}

describe("live surprise spots", () => {
  it("adds fires and earthquakes only when the feeds have data", async () => {
    const spots = await loadLiveShowcase({
      loadFires: async () => ({
        detections: Array.from({ length: 50 }, (_, i) => ({
          id: `f${i}`,
          lat: 10 + (i % 3) * 0.1,
          lon: 20 + (i % 3) * 0.1,
          frp: 12,
          confidence: "high",
          acquiredDate: "2026-12-26",
          acquiredTime: "12:00",
          satellite: "N20",
          dayNight: "D",
          uid: null,
        })),
        perimeters: [],
      }),
      loadQuakes: async () => [
        quake({ lat: 1, lon: 2, magnitude: 4.6, place: "a small shock" }),
        quake({ lat: -8, lon: 120, magnitude: 6.4, place: "near an island" }),
      ],
    });
    expect(spots.map((spot) => spot.id)).toEqual(["live-fires", "live-quakes"]);
    expect(spots[0]?.overlays).toEqual(["fires"]);
    expect(spots[1]?.lat).toBe(-8);
    expect(spots[1]?.lon).toBe(120);
    expect(spots[0]?.blurb.includes("\u2014")).toBe(false);
    expect(spots[1]?.blurb.includes("\u2014")).toBe(false);
  });

  it("leaves live spots out when the feeds are empty or fail", async () => {
    const empty = await loadLiveShowcase({
      loadFires: async () => ({ detections: [], perimeters: [] }),
      loadQuakes: async () => [],
    });
    expect(empty).toEqual([]);
    const failed = await loadLiveShowcase({
      loadFires: async () => {
        throw new Error("offline");
      },
      loadQuakes: async () => {
        throw new Error("offline");
      },
    });
    expect(failed).toEqual([]);
    setLiveShowcaseForTest([]);
  });
});
