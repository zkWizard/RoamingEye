import { describe, it, expect } from "vitest";
import {
  latLngToVector3,
  vector3ToLatLng,
  formatLatLng,
  greatCircleDistance,
  globeLatitude,
  geodeticLatitude,
  globePlaceAim,
} from "./geo";

describe("latLngToVector3", () => {
  it("maps (0, 0) to +X on the unit sphere", () => {
    const v = latLngToVector3(0, 0);
    expect(v.x).toBeCloseTo(1);
    expect(v.y).toBeCloseTo(0);
    expect(v.z).toBeCloseTo(0);
  });

  it("maps the north pole to +Y", () => {
    const v = latLngToVector3(90, 0);
    expect(v.x).toBeCloseTo(0);
    expect(v.y).toBeCloseTo(1);
    expect(v.z).toBeCloseTo(0);
  });

  it("maps (0, 90) to -Z", () => {
    const v = latLngToVector3(0, 90);
    expect(v.x).toBeCloseTo(0);
    expect(v.y).toBeCloseTo(0);
    expect(v.z).toBeCloseTo(-1);
  });

  it("keeps longitudes 180° apart antipodal in the XZ plane", () => {
    const east = latLngToVector3(0, 90);
    const west = latLngToVector3(0, -90);
    expect(east.x).toBeCloseTo(-west.x);
    expect(east.z).toBeCloseTo(-west.z);
  });

  it("always lands on the sphere of the requested radius", () => {
    const radius = 5;
    for (const [lat, lon] of [
      [12, 34],
      [-45, 170],
      [80, -120],
    ]) {
      expect(latLngToVector3(lat, lon, radius).length()).toBeCloseTo(radius);
    }
  });
});

describe("vector3ToLatLng", () => {
  it("round-trips lat/lng through the projection", () => {
    for (const [lat, lon] of [
      [0, 0],
      [40.24, -3.69], // Toledo-ish
      [-33.87, 151.21], // Sydney-ish
      [64, -22], // Reykjavik-ish
    ]) {
      const back = vector3ToLatLng(latLngToVector3(lat, lon, 1));
      expect(back.lat).toBeCloseTo(lat, 4);
      expect(back.lon).toBeCloseTo(lon, 4);
    }
  });

  it("is radius-independent", () => {
    const back = vector3ToLatLng(latLngToVector3(12, 34, 7));
    expect(back.lat).toBeCloseTo(12, 4);
    expect(back.lon).toBeCloseTo(34, 4);
  });

  it("does not invent longitude at either exact pole", () => {
    for (const lat of [-90, 90]) {
      for (const lon of [-179, -45, 0, 83, 179]) {
        expect(vector3ToLatLng(latLngToVector3(lat, lon))).toEqual({
          lat,
          lon: 0,
        });
      }
    }
  });

  it("retains longitude for real near-pole locations", () => {
    const back = vector3ToLatLng(latLngToVector3(89.999999999, 73));
    expect(back.lat).toBeCloseTo(89.999999999, 9);
    expect(back.lon).toBeCloseTo(73, 4);
  });

  it("uses -180 as the canonical antimeridian longitude", () => {
    const east = vector3ToLatLng(latLngToVector3(0, 180));
    const west = vector3ToLatLng(latLngToVector3(0, -180));
    expect(east.lon).toBe(-180);
    expect(west.lon).toBe(-180);
  });
});

describe("formatLatLng", () => {
  it("labels hemispheres", () => {
    expect(formatLatLng({ lat: 40.24, lon: -3.69 })).toBe("40.24°N, 3.69°W");
    expect(formatLatLng({ lat: -33.87, lon: 151.21 })).toBe(
      "33.87°S, 151.21°E"
    );
  });
});

describe("greatCircleDistance", () => {
  it("is zero between a point and itself", () => {
    expect(greatCircleDistance(40.7, -74, 40.7, -74)).toBeCloseTo(0);
  });

  it("spans half the circumference between antipodes", () => {
    const r = 6_371_000;
    const expected = Math.PI * r; // half the great circle
    expect(greatCircleDistance(0, 0, 0, 180)).toBeCloseTo(expected, 0);
  });

  it("approximates the London↔New York distance (~5570 km)", () => {
    const km = greatCircleDistance(51.5074, -0.1278, 40.7128, -74.006) / 1000;
    expect(km).toBeGreaterThan(5500);
    expect(km).toBeLessThan(5600);
  });
});

describe("globeLatitude", () => {
  it("matches the equator and the poles", () => {
    expect(globeLatitude(0)).toBeCloseTo(0, 6);
    expect(globeLatitude(90)).toBe(90);
    expect(globeLatitude(-90)).toBe(-90);
  });

  it("shifts mid-latitudes toward the equator", () => {
    const midtown = globeLatitude(40.758);
    expect(midtown).toBeLessThan(40.758);
    expect(midtown).toBeGreaterThan(40.5);
  });

  it("round-trips with geodetic latitude", () => {
    expect(geodeticLatitude(globeLatitude(40.758))).toBeCloseTo(40.758, 4);
    expect(geodeticLatitude(0)).toBeCloseTo(0, 6);
  });
});

describe("globePlaceAim", () => {
  it("aims a Paris search at the globe latitude", () => {
    const aim = globePlaceAim(48.8581, [48.4581, 49.2581, 1.953, 2.753]);
    expect(aim.lat).toBeCloseTo(48.667, 2);
    expect(aim.lat).toBeCloseTo(globeLatitude(48.8581), 6);
    expect(aim.box?.[0]).toBeCloseTo(globeLatitude(48.4581), 6);
    expect(aim.box?.[1]).toBeCloseTo(globeLatitude(49.2581), 6);
    expect(aim.box?.[2]).toBe(1.953);
    expect(aim.box?.[3]).toBe(2.753);
  });

  it("leaves a point place without a box", () => {
    expect(globePlaceAim(40.758, null)).toEqual({
      lat: globeLatitude(40.758),
      box: null,
    });
  });
});
