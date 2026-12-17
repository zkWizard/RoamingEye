/**
 * How far back a highlight should sit. The height follows the size of
 * the thing on the ground, with a wide floor so a coast stays in frame,
 * and a cap just inside the phone's whole-Earth snap (distance 2.2).
 *
 * The narrow window is a phone held upright. Vertical field of view is
 * 45 degrees, so the horizontal half-angle is the one that has to fit.
 */

const VERTICAL_FOV_DEG = 45;
const PHONE_ASPECT = 390 / 844;
const MIN_DISTANCE = 1.72;
// Just inside the phone snap that pulls a view back to the whole Earth.
const MAX_DISTANCE = 2.16;

export interface LonLat {
  lat: number;
  lon: number;
}

function wrapLon(lon: number): number {
  const wrapped = ((((lon + 180) % 360) + 360) % 360) - 180;
  return Object.is(wrapped, -0) ? 0 : wrapped;
}

/** Great-circle distance in degrees. */
export function angularDistanceDeg(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return (2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)))) / rad;
}

/**
 * Geocentric camera distance that fits `spanDeg` across a phone.
 * `D = cos(α) + sin(α) / tan(β)`, where α is half the ground span and
 * β is the phone's horizontal half-angle.
 */
export function cameraDistanceForSpan(spanDeg: number): number {
  const span = Math.min(56, Math.max(8, spanDeg));
  const alpha = ((span / 2) * Math.PI) / 180;
  const verticalHalf = (VERTICAL_FOV_DEG * Math.PI) / 180 / 2;
  const beta = Math.atan(Math.tan(verticalHalf) * PHONE_ASPECT);
  const distance = Math.cos(alpha) + Math.sin(alpha) / Math.tan(beta);
  return Math.min(MAX_DISTANCE, Math.max(MIN_DISTANCE, distance));
}

function destination(
  lat: number,
  lon: number,
  distanceDeg: number,
  bearingDeg: number
): LonLat {
  const rad = Math.PI / 180;
  const delta = distanceDeg * rad;
  const theta = bearingDeg * rad;
  const lat1 = lat * rad;
  const lon1 = lon * rad;
  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(delta) +
      Math.cos(lat1) * Math.sin(delta) * Math.cos(theta)
  );
  const lon2 =
    lon1 +
    Math.atan2(
      Math.sin(theta) * Math.sin(delta) * Math.cos(lat1),
      Math.cos(delta) - Math.sin(lat1) * Math.sin(lat2)
    );
  return { lat: lat2 / rad, lon: wrapLon(lon2 / rad) };
}

/** Farthest track or cone point, ignoring a dateline jump. */
export function farthestDeg(
  lat: number,
  lon: number,
  points: readonly LonLat[]
): number {
  let max = 0;
  for (const point of points) {
    if (!Number.isFinite(point.lat) || !Number.isFinite(point.lon)) continue;
    const distance = angularDistanceDeg(lat, lon, point.lat, point.lon);
    if (distance > max && distance <= 50) max = distance;
  }
  return max;
}

/**
 * A short storm sits close enough that the cloud swirl fills the frame.
 * The wide floor hid that swirl in a field of blue. A storm whose
 * track already spans a region stays back so the whole path fits,
 * still under the phone's whole-Earth snap.
 */
const STORM_SWIRL_DISTANCE = 1.72;

export function stormDistance(
  lat: number,
  lon: number,
  points: readonly LonLat[]
): number {
  const radius = farthestDeg(lat, lon, points);
  const wide = cameraDistanceForSpan(Math.max(28, radius * 2 * 1.25));
  if (radius >= 8) return wide;
  return Math.min(wide, STORM_SWIRL_DISTANCE);
}

/** Hot spots in the middle, the country around them. */
export function fireDistance(clusterDeg: number): number {
  const cell = Number.isFinite(clusterDeg) ? clusterDeg : 12;
  return cameraDistanceForSpan(Math.max(20, cell * 1.7));
}

/** Day on one side of the line and night on the other, across land. */
export function sunriseDistance(): number {
  return cameraDistanceForSpan(30);
}

/**
 * Slide an ocean storm toward the nearest coast so the phone frame,
 * which is only about 25 degrees across at the cap, still holds land.
 * A storm already over land stays put. The pull stays under 6 degrees
 * so the eye and its label stay inside a phone frame, and the nearest
 * coast about 16 degrees away still shares that wider frame.
 */
export function coastAim(
  lat: number,
  lon: number,
  onLand: (lat: number, lon: number) => boolean
): LonLat {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return { lat, lon };
  if (onLand(lat, lon)) return { lat, lon };
  for (const step of [8, 12, 16, 20, 24]) {
    for (let i = 0; i < 24; i += 1) {
      const bearing = i * 15;
      const sample = destination(lat, lon, step, bearing);
      if (!onLand(sample.lat, sample.lon)) continue;
      // Enough of the way that the coast enters a phone frame, and
      // not so far that the storm's name runs off the right edge.
      return destination(lat, lon, Math.min(step * 0.45, 6), bearing);
    }
  }
  return { lat, lon };
}
