import { describe, expect, it } from "vitest";
import { SphereGeometry, Vector3 } from "three";
import { remapEquirectangularGlobeRows } from "../scene/equirectangularRows";
import {
  geodeticLatLngToVector3,
  geodeticLatitude,
  globeLatitude,
  latLngToVector3,
  vector3ToGeodeticLatLng,
} from "./geo";

/**
 * WGS84 city centres. The camera aim is globeLatitude of these, which is
 * what a search flies to. The 3D tiles frame is ECEF turned so +Y is north,
 * the same rotation TerrainGlobe applies to the tiles group.
 */
const CITIES = [
  { name: "Paris", lat: 48.8566, lon: 2.3522 },
  { name: "London", lat: 51.5074, lon: -0.1278 },
  { name: "Tokyo", lat: 35.6762, lon: 139.6503 },
  { name: "Sydney", lat: -33.8688, lon: 151.2093 },
] as const;

const WGS84_A = 6_378_137;
const WGS84_F = 1 / 298.257223563;
const WGS84_E2 = WGS84_F * (2 - WGS84_F);

/** Metres along the equator between two directions. */
function arcMetres(a: Vector3, b: Vector3): number {
  return a.clone().normalize().angleTo(b.clone().normalize()) * WGS84_A;
}

/**
 * ECEF metres of a point on the ellipsoid, then the tiles-group rotation
 * (X by -90°, so ECEF Z becomes globe +Y).
 */
function tilesPosition(latDeg: number, lonDeg: number): Vector3 {
  const lat = (latDeg * Math.PI) / 180;
  const lon = (lonDeg * Math.PI) / 180;
  const sinLat = Math.sin(lat);
  const cosLat = Math.cos(lat);
  const prime = WGS84_A / Math.sqrt(1 - WGS84_E2 * sinLat * sinLat);
  const x = prime * cosLat * Math.cos(lon);
  const y = prime * cosLat * Math.sin(lon);
  const z = prime * (1 - WGS84_E2) * sinLat;
  return new Vector3(x, z, -y);
}

describe("geodetic placement", () => {
  it.each(CITIES)(
    "puts $name within 200 m of the camera target and the 3D tiles",
    ({ lat, lon }) => {
      const placed = geodeticLatLngToVector3(lat, lon, 1);
      const camera = latLngToVector3(globeLatitude(lat), lon, 1);
      const tiles = tilesPosition(lat, lon);
      expect(arcMetres(placed, camera)).toBeLessThan(200);
      expect(arcMetres(placed, tiles)).toBeLessThan(200);
    }
  );

  it("round-trips a city back to its map latitude", () => {
    for (const city of CITIES) {
      const back = vector3ToGeodeticLatLng(
        geodeticLatLngToVector3(city.lat, city.lon, 1)
      );
      expect(back.lat).toBeCloseTo(city.lat, 6);
      expect(back.lon).toBeCloseTo(city.lon, 6);
      expect(
        arcMetres(
          geodeticLatLngToVector3(back.lat, back.lon, 1),
          geodeticLatLngToVector3(city.lat, city.lon, 1)
        )
      ).toBeLessThan(200);
    }
  });
});

describe("equirectangular globe rows", () => {
  it("samples the WGS84 row at each globe latitude", () => {
    const geometry = new SphereGeometry(1, 24, 16);
    remapEquirectangularGlobeRows(geometry);
    const position = geometry.getAttribute("position");
    const uv = geometry.getAttribute("uv");
    let sawMidLatitude = false;
    for (let i = 0; i < position.count; i++) {
      const point = new Vector3(
        position.getX(i),
        position.getY(i),
        position.getZ(i)
      );
      const globeLat = (Math.asin(point.y / point.length()) * 180) / Math.PI;
      const expected = (geodeticLatitude(globeLat) + 90) / 180;
      expect(uv.getY(i)).toBeCloseTo(expected, 5);
      if (Math.abs(globeLat) > 30 && Math.abs(globeLat) < 60) {
        sawMidLatitude = true;
        const unshifted = (globeLat + 90) / 180;
        expect(Math.abs(uv.getY(i) - unshifted)).toBeGreaterThan(1e-4);
      }
    }
    expect(sawMidLatitude).toBe(true);
    geometry.dispose();
  });
});
