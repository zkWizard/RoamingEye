import { Vector3 } from "three";

/**
 * Geographic ↔ 3D coordinate helpers.
 *
 * These are pure functions with no rendering dependencies, which makes them
 * fast and deterministic to unit-test — the highest-value testing target in a
 * 3D app (see CONTRIBUTING.md).
 */

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

export interface LatLng {
  lat: number;
  lon: number;
}

/**
 * Convert a latitude/longitude (in degrees) to a point on a sphere of the
 * given radius, in Three.js world space.
 *
 * The result is aligned with an equirectangular texture (such as the NASA GIBS
 * composites) mapped onto a Three.js SphereGeometry, so a point placed at a
 * given lat/lon lands on the correct spot of the rendered globe. The north pole
 * (lat 90°) maps to +Y.
 *
 * @param latDeg Latitude in degrees, in [-90, 90].
 * @param lonDeg Longitude in degrees, in [-180, 180].
 * @param radius Sphere radius (defaults to 1, the unit globe).
 */
export function latLngToVector3(
  latDeg: number,
  lonDeg: number,
  radius = 1
): Vector3 {
  // Standard mapping for an equirectangular texture on a Three.js
  // SphereGeometry: phi is the polar angle from the +Y (north) pole, theta the
  // azimuth. The +180° longitude offset aligns the prime meridian with the way
  // SphereGeometry seams the texture. Calibrated against the rendered globe.
  const phi = (90 - latDeg) * DEG2RAD;
  const theta = (lonDeg + 180) * DEG2RAD;

  const x = -radius * Math.sin(phi) * Math.cos(theta);
  const y = radius * Math.cos(phi);
  const z = radius * Math.sin(phi) * Math.sin(theta);

  return new Vector3(x, y, z);
}

/**
 * Great-circle distance between two lat/lng points along a sphere's surface,
 * using the haversine formula.
 *
 * @param radius Sphere radius — pass Earth's mean radius (6_371_000 m, the
 *   default) to get a distance in metres.
 */
export function greatCircleDistance(
  lat1Deg: number,
  lon1Deg: number,
  lat2Deg: number,
  lon2Deg: number,
  radius = 6_371_000
): number {
  const lat1 = lat1Deg * DEG2RAD;
  const lat2 = lat2Deg * DEG2RAD;
  const dLat = (lat2Deg - lat1Deg) * DEG2RAD;
  const dLon = (lon2Deg - lon1Deg) * DEG2RAD;

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;

  return 2 * radius * Math.asin(Math.min(1, Math.sqrt(a)));
}

/**
 * Inverse of {@link latLngToVector3}: a point on (or off) the globe back to
 * latitude/longitude in degrees. Longitude is wrapped to [-180, 180].
 */
export function vector3ToLatLng(v: Vector3): LatLng {
  const r = v.length();
  if (r === 0) return { lat: 0, lon: 0 };

  const horizontalRadius = Math.hypot(v.x, v.z);
  // atan2 retains latitude precision close to the poles. Computing latitude
  // through acos(y / r) rounds the ratio to 1 before a genuine near-pole
  // offset has vanished from the Cartesian vector.
  const lat = Math.atan2(v.y, horizontalRadius) * RAD2DEG;

  // Longitude is undefined at the poles. Sphere conversion leaves tiny
  // floating-point X/Z components there, and atan2 would otherwise turn those
  // numerical remnants into an apparently exact, input-dependent longitude.
  // Canonicalising only within round-off of the axis preserves real near-pole
  // locations while keeping exact poles reproducible and honest.
  if (horizontalRadius <= r * Number.EPSILON * 16) {
    return { lat, lon: 0 };
  }

  const rawLon = Math.atan2(v.z, -v.x) * RAD2DEG - 180;
  // Use one spelling for the antimeridian. +180 and -180 identify the same
  // meridian, but allowing both makes serialized coordinates depend on
  // floating-point path history.
  const lon = ((((rawLon + 180) % 360) + 360) % 360) - 180;

  return { lat, lon: Object.is(lon, -0) ? 0 : lon };
}

const WGS84_F = 1 / 298.257223563;

/**
 * Latitude on the unit globe for a WGS84 geodetic latitude.
 * The globe and the share hash use the geocentric angle. Terrain and OSM
 * use geodetic latitude, which is up to about 0.2° farther from the equator.
 */
export function globeLatitude(geodeticDeg: number): number {
  if (!Number.isFinite(geodeticDeg)) return 0;
  const clamped = Math.min(90, Math.max(-90, geodeticDeg));
  if (Math.abs(clamped) >= 90) return clamped;
  const phi = clamped * DEG2RAD;
  const polarScale = (1 - WGS84_F) * (1 - WGS84_F);
  return Math.atan(Math.tan(phi) * polarScale) * RAD2DEG;
}

/**
 * Camera point and frame for a WGS84 place.
 *
 * Search, the city catalog, hotspots, and a shared place store geodetic
 * latitude. The globe, the highlight pin, and `flyTo` use the geocentric
 * angle. Longitude is unchanged. A missing box stays missing.
 */
export function globePlaceAim(
  lat: number,
  box?: readonly [number, number, number, number] | null
): { lat: number; box: [number, number, number, number] | null } {
  return {
    lat: globeLatitude(lat),
    box: box
      ? [globeLatitude(box[0]), globeLatitude(box[1]), box[2], box[3]]
      : null,
  };
}

/** Inverse of {@link globeLatitude}: geodetic latitude for a unit-globe angle. */
export function geodeticLatitude(globeDeg: number): number {
  if (!Number.isFinite(globeDeg)) return 0;
  const clamped = Math.min(90, Math.max(-90, globeDeg));
  if (Math.abs(clamped) >= 90) return clamped;
  const theta = clamped * DEG2RAD;
  const polarScale = (1 - WGS84_F) * (1 - WGS84_F);
  return Math.atan(Math.tan(theta) / polarScale) * RAD2DEG;
}

/** Human-readable coordinate, e.g. "40.24°N, 3.69°W". */
export function formatLatLng({ lat, lon }: LatLng): string {
  const ns = lat >= 0 ? "N" : "S";
  const ew = lon >= 0 ? "E" : "W";
  return `${Math.abs(lat).toFixed(2)}°${ns}, ${Math.abs(lon).toFixed(2)}°${ew}`;
}
