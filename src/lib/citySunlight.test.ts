import { describe, expect, it } from "vitest";
import {
  hourAngleDeg,
  pickSunCities,
  solarElevationDeg,
  terminatorView,
} from "./citySunlight";
import { subsolarPoint } from "./solar";

describe("subsolar point for Day and Night", () => {
  it("puts the June sun north of the equator near 0 longitude at 12 UTC", () => {
    const point = subsolarPoint(new Date("2026-06-21T12:00:00Z"));
    expect(point.lat).toBeGreaterThan(23);
    expect(Math.abs(point.lon)).toBeLessThan(5);
  });

  it("moves the subsolar meridian west as the UTC hour advances", () => {
    const morning = subsolarPoint(new Date("2026-03-20T06:00:00Z"));
    const noon = subsolarPoint(new Date("2026-03-20T12:00:00Z"));
    expect(noon.lon).toBeLessThan(morning.lon);
  });
});

describe("solar elevation", () => {
  it("is near 90 at the subsolar point and negative on the night side", () => {
    const date = new Date("2026-07-15T12:00:00Z");
    const sun = subsolarPoint(date);
    expect(solarElevationDeg(sun.lat, sun.lon, sun)).toBeGreaterThan(89);
    const nightLon = sun.lon + 180 > 180 ? sun.lon - 180 : sun.lon + 180;
    expect(solarElevationDeg(-sun.lat, nightLon, sun)).toBeLessThan(-80);
  });

  it("marks a city west of the sun as morning", () => {
    expect(hourAngleDeg(-20, 10)).toBeLessThan(0);
    expect(hourAngleDeg(40, 10)).toBeGreaterThan(0);
  });
});

describe("pickSunCities", () => {
  it("returns sunrise, midday, and sunset cities that are all different", () => {
    const picks = pickSunCities(new Date("2026-12-20T08:00:00Z"));
    expect(picks.map((pick) => pick.slot)).toEqual([
      "sunrise",
      "midday",
      "sunset",
    ]);
    const names = picks.map((pick) => pick.city.name);
    expect(new Set(names).size).toBe(3);
    const midday = picks.find((pick) => pick.slot === "midday");
    const sunrise = picks.find((pick) => pick.slot === "sunrise");
    const sunset = picks.find((pick) => pick.slot === "sunset");
    expect(midday?.elevationDeg ?? 0).toBeGreaterThan(
      sunrise?.elevationDeg ?? 0
    );
    expect(midday?.elevationDeg ?? 0).toBeGreaterThan(
      sunset?.elevationDeg ?? 0
    );
    expect(sunrise?.label.startsWith("Sunrise in ")).toBe(true);
    expect(midday?.label.startsWith("Midday in ")).toBe(true);
    expect(
      sunset?.label.startsWith("Sunset in ") ||
        sunset?.label.startsWith("Night in ")
    ).toBe(true);
  });

  it("keeps midday near the brightest city at 12 UTC on the solstice", () => {
    const picks = pickSunCities(new Date("2026-06-21T12:00:00Z"));
    const midday = picks.find((pick) => pick.slot === "midday");
    expect(midday).toBeDefined();
    expect(midday!.elevationDeg).toBeGreaterThan(40);
  });
});

describe("terminatorView", () => {
  it("aims the opening view at the sunset city", () => {
    const date = new Date("2026-11-15T16:30:00Z");
    const view = terminatorView(date);
    const sunset = pickSunCities(date).find((pick) => pick.slot === "sunset");
    expect(sunset).toBeDefined();
    expect(view.distance).toBe(2.05);
    expect(view.lat).toBeCloseTo(sunset!.city.lat, 1);
    expect(view.lon).toBeCloseTo(sunset!.city.lon, 1);
  });

  it("keeps a farther opening distance for a narrow screen", () => {
    const view = terminatorView(new Date("2026-11-15T16:30:00Z"), 3.15);
    expect(view.distance).toBe(3.15);
  });
});
