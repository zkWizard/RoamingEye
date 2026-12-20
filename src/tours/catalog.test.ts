import { describe, expect, it } from "vitest";
import { LAYERS, type LayerId } from "../lib/timeline";
import {
  GUIDED_TOUR_COUNT,
  GUIDED_TOURS,
  guidedTourById,
  stopProgressLabel,
} from "./catalog";
import { greatCirclePoints, tourRouteLines } from "./route";

const LAYER_IDS = new Set<string>(Object.keys(LAYERS));
const REQUIRED_TITLES = [
  "Ring of Fire Volcanoes",
  "Great Rivers of Earth",
  "Natural Wonders of the World",
  "Iconic Islands and Reefs",
  "Extreme Weather and Deserts",
  "Ancient Cities from Space",
];

function hasDash(text: string): boolean {
  return text.includes("\u2014") || text.includes("\u2013");
}

describe("guided tour catalog", () => {
  it("holds at least six tours with five to seven stops each", () => {
    expect(GUIDED_TOUR_COUNT).toBeGreaterThanOrEqual(6);
    expect(GUIDED_TOURS).toHaveLength(GUIDED_TOUR_COUNT);
    for (const title of REQUIRED_TITLES) {
      expect(
        GUIDED_TOURS.some((tour) => tour.title === title),
        title
      ).toBe(true);
    }
    for (const tour of GUIDED_TOURS) {
      expect(tour.stops.length, tour.id).toBeGreaterThanOrEqual(5);
      expect(tour.stops.length, tour.id).toBeLessThanOrEqual(7);
    }
  });

  it("gives every stop a valid camera pose and plain copy", () => {
    const tourIds = new Set<string>();
    for (const tour of GUIDED_TOURS) {
      expect(tour.id.length).toBeGreaterThan(0);
      expect(tourIds.has(tour.id), tour.id).toBe(false);
      tourIds.add(tour.id);
      expect(tour.title.trim().length, tour.id).toBeGreaterThan(0);
      expect(tour.subtitle.trim().length, tour.id).toBeGreaterThan(0);
      expect(tour.badge.trim().length, tour.id).toBeGreaterThan(0);
      expect(hasDash(tour.title), tour.id).toBe(false);
      expect(hasDash(tour.subtitle), tour.id).toBe(false);
      const stopIds = new Set<string>();
      for (const stop of tour.stops) {
        expect(stopIds.has(stop.id), stop.id).toBe(false);
        stopIds.add(stop.id);
        expect(stop.name.trim().length, stop.id).toBeGreaterThan(0);
        expect(stop.region.trim().length, stop.id).toBeGreaterThan(0);
        expect(stop.story.trim().endsWith("."), stop.id).toBe(true);
        expect(hasDash(stop.story), stop.id).toBe(false);
        expect(hasDash(stop.name), stop.id).toBe(false);
        expect(stop.lat, stop.id).toBeGreaterThanOrEqual(-90);
        expect(stop.lat, stop.id).toBeLessThanOrEqual(90);
        expect(stop.lon, stop.id).toBeGreaterThanOrEqual(-180);
        expect(stop.lon, stop.id).toBeLessThanOrEqual(180);
        expect(stop.distance, stop.id).toBeGreaterThan(1.2);
        expect(stop.distance, stop.id).toBeLessThan(2.2);
        expect(stop.pitch, stop.id).toBeGreaterThanOrEqual(0);
        expect(stop.pitch, stop.id).toBeLessThanOrEqual(40);
        if (stop.layer && stop.layer !== "photo") {
          expect(LAYER_IDS.has(stop.layer), stop.id).toBe(true);
          const layer: LayerId = stop.layer;
          expect(LAYERS[layer].id).toBe(layer);
        }
      }
    }
  });

  it("looks up a tour and names the current stop", () => {
    const tour = guidedTourById("ring-of-fire");
    expect(tour?.title).toBe("Ring of Fire Volcanoes");
    expect(stopProgressLabel(tour!, 1)).toBe(
      "Stop 2 of 6: Krakatau, Indonesia"
    );
  });

  it("samples a long hop so the globe path can follow the curve", () => {
    const pts = greatCirclePoints(
      { lat: 35.36, lon: 138.73 },
      { lat: -6.1, lon: 105.42 }
    );
    expect(pts.length).toBeGreaterThan(4);
    const lines = tourRouteLines([
      { lat: 35.36, lon: 138.73 },
      { lat: -6.1, lon: 105.42 },
      { lat: 15.13, lon: 120.35 },
    ]);
    expect(lines).toHaveLength(2);
    expect(lines[0]?.length).toBeGreaterThan(4);
  });
});
