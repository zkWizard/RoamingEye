import { describe, expect, it } from "vitest";
import type {
  Admin1Region,
  CountryIndex,
  RegionIndex,
} from "../lib/countryIndex";
import { geodeticLatitude, globeLatitude } from "../lib/geo";
import { describeGroundPoint, groundPlaceName } from "./HoverInspector";

/**
 * The center chip and the hover tooltip both name a unit-globe angle.
 * Maps and Natural Earth want the geodetic latitude, about 0.19 degrees
 * farther from the equator at Paris.
 */
describe("describeGroundPoint", () => {
  it("names a Paris globe point as about 48.86°N and looks up that latitude", () => {
    const globeLat = globeLatitude(48.8566);
    expect(globeLat).toBeLessThan(48.7);
    const seen: { lat: number; lon: number }[] = [];
    const admin1: RegionIndex<Admin1Region> = {
      lookup(lat, lon) {
        seen.push({ lat, lon });
        return { name: "Paris", country: "France" };
      },
    };

    const text = describeGroundPoint(
      { lat: globeLat, lon: 2.3522 },
      admin1,
      undefined
    );

    expect(text).toBe("48.86°N, 2.35°E · Paris, France");
    expect(seen).toHaveLength(1);
    expect(seen[0].lat).toBeCloseTo(48.8566, 3);
    expect(seen[0].lat).toBeCloseTo(geodeticLatitude(globeLat), 6);
    expect(seen[0].lon).toBeCloseTo(2.3522, 4);
  });

  it("gives the country lookup the same geodetic latitude when no province matches", () => {
    const globeLat = globeLatitude(48.8566);
    let seen: { lat: number; lon: number } | undefined;
    const country: CountryIndex = {
      lookup(lat, lon) {
        seen = { lat, lon };
        return "France";
      },
    };

    const text = describeGroundPoint(
      { lat: globeLat, lon: 2.3522 },
      { lookup: () => null },
      country
    );

    expect(text).toBe("48.86°N, 2.35°E · France");
    expect(seen?.lat).toBeCloseTo(48.8566, 3);
    expect(seen?.lon).toBeCloseTo(2.3522, 4);
  });
});

describe("groundPlaceName", () => {
  it("names the province, then the country, then open ocean", () => {
    const point = { lat: 0, lon: 0 };
    expect(
      groundPlaceName(
        point,
        { lookup: () => ({ name: "Tombouctou", country: "Mali" }) },
        { lookup: () => "Mali" }
      )
    ).toBe("Tombouctou, Mali");
    expect(
      groundPlaceName(point, { lookup: () => null }, { lookup: () => "Mali" })
    ).toBe("Mali");
    expect(
      groundPlaceName(point, { lookup: () => null }, { lookup: () => null })
    ).toBe("Open ocean");
    expect(groundPlaceName(point, undefined, undefined)).toBeNull();
  });
});
