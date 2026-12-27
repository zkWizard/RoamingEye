import { describe, expect, it } from "vitest";
import { LAYERS, isAvailable, type LayerId } from "../lib/timeline";
import { WATER_SHOWCASE_MONTH } from "../lib/waterTimeline";
import {
  GUIDED_TOUR_COUNT,
  GUIDED_TOURS,
  HEADLINE_TOUR_ID,
  guidedTourById,
  stopAnnounceLabel,
  stopProgressLabel,
} from "./catalog";
import { hasTourDash, hasTourJargon, isOneSentence } from "./copy";
import { greatCirclePoints, tourRouteLines } from "./route";

const LAYER_IDS = new Set<string>(Object.keys(LAYERS));
const REQUIRED_TITLES = [
  "See Earth in one minute",
  "Volcanoes around the Pacific",
  "Great rivers",
  "Famous natural wonders",
  "Islands and reefs",
  "Deserts and icy places",
  "Ancient cities",
];
const HEADLINE_LAYERS: readonly LayerId[] = [
  "nightlights",
  "water",
  "precip",
  "swe",
  "ndvi",
];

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

  it("opens with a one minute tour of the headline maps", () => {
    const tour = GUIDED_TOURS[0];
    expect(tour?.id).toBe(HEADLINE_TOUR_ID);
    expect(tour?.stops).toHaveLength(5);
    const layers = tour?.stops.map((stop) => stop.layer) ?? [];
    expect(layers).toEqual(HEADLINE_LAYERS);
    expect(tour?.stops[0]?.name).toBe("Nile lights at night");
    expect(tour?.stops[1]?.name).toBe("Lake Mead");
    expect(tour?.stops[1]?.date).toEqual({
      year: WATER_SHOWCASE_MONTH.year,
      month: WATER_SHOWCASE_MONTH.month,
    });
    expect(tour?.stops[2]?.latest).toBe(true);
  });

  it("gives every stop a valid camera pose and plain copy", () => {
    const tourIds = new Set<string>();
    for (const tour of GUIDED_TOURS) {
      expect(tour.id.length).toBeGreaterThan(0);
      expect(tourIds.has(tour.id), tour.id).toBe(false);
      tourIds.add(tour.id);
      expect(tour.title.trim().length, tour.id).toBeGreaterThan(0);
      expect(isOneSentence(tour.subtitle), tour.id).toBe(true);
      expect(tour.badge.trim().length, tour.id).toBeGreaterThan(0);
      expect(hasTourDash(tour.title), tour.id).toBe(false);
      expect(hasTourDash(tour.subtitle), tour.id).toBe(false);
      expect(hasTourJargon(tour.title), tour.id).toBe(false);
      expect(hasTourJargon(tour.subtitle), tour.id).toBe(false);
      const stopIds = new Set<string>();
      for (const stop of tour.stops) {
        expect(stopIds.has(stop.id), stop.id).toBe(false);
        stopIds.add(stop.id);
        expect(stop.name.trim().length, stop.id).toBeGreaterThan(0);
        expect(stop.region.trim().length, stop.id).toBeGreaterThan(0);
        expect(isOneSentence(stop.story), stop.id).toBe(true);
        expect(hasTourDash(stop.story), stop.id).toBe(false);
        expect(hasTourDash(stop.name), stop.id).toBe(false);
        expect(hasTourJargon(stop.story), stop.id).toBe(false);
        expect(hasTourJargon(stop.name), stop.id).toBe(false);
        expect(stop.lat, stop.id).toBeGreaterThanOrEqual(-90);
        expect(stop.lat, stop.id).toBeLessThanOrEqual(90);
        expect(stop.lon, stop.id).toBeGreaterThanOrEqual(-180);
        expect(stop.lon, stop.id).toBeLessThanOrEqual(180);
        expect(stop.distance, stop.id).toBeGreaterThan(1.1);
        expect(stop.distance, stop.id).toBeLessThan(2.2);
        expect(stop.pitch, stop.id).toBeGreaterThanOrEqual(0);
        expect(stop.pitch, stop.id).toBeLessThanOrEqual(40);
        if (stop.layer && stop.layer !== "photo") {
          expect(LAYER_IDS.has(stop.layer), stop.id).toBe(true);
          const layer: LayerId = stop.layer;
          expect(LAYERS[layer].id).toBe(layer);
          if (stop.latest) {
            expect(stop.layer, stop.id).toBe("precip");
          } else if (stop.date) {
            expect(isAvailable(LAYERS[layer], stop.date), stop.id).toBe(true);
          }
        }
      }
    }
  });

  it("looks up a tour and names the current stop", () => {
    const tour = guidedTourById(HEADLINE_TOUR_ID);
    expect(tour?.title).toBe("See Earth in one minute");
    expect(stopProgressLabel(tour!, 0)).toBe("Stop 1 of 5");
    expect(stopProgressLabel(tour!, 4)).toBe("Stop 5 of 5");
    expect(stopAnnounceLabel(tour!, 1)).toBe(
      "Stop 2 of 5: Lake Mead, Nevada and Arizona, United States"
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
