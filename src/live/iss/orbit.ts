/**
 * A circular stand-in for the space station orbit.
 * Used when the live feed is quiet, and to draw the next 90 minutes
 * from a live ground point. No catalog codes in the results.
 */

export const ISS_INCLINATION_DEG = 51.64;
export const ISS_ALT_KM = 408;
export const ISS_SPEED_KMH = 27600;
export const ISS_PERIOD_MIN = 92.9;
export const TRACK_AHEAD_MIN = 90;

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
const EARTH_KM = 6371;

/** Fixed epoch so the spare path is the same every time for a given clock. */
export const FALLBACK_EPOCH_MS = Date.UTC(2026, 0, 1, 0, 0, 0);
const FALLBACK_U0 = 0.35;
const FALLBACK_RAAN0 = 1.15;

export interface IssFix {
  lat: number;
  lon: number;
  altKm: number;
  speedKmh: number;
  at: number;
  daylight: boolean;
  live: boolean;
}

export interface TrackPoint {
  lat: number;
  lon: number;
  minutes: number;
}

export interface OrbitPhase {
  u: number;
  raan: number;
  epochMs: number;
  altKm: number;
  speedKmh: number;
}

export function wrapLon(lon: number): number {
  const wrapped = ((((lon + 180) % 360) + 360) % 360) - 180;
  return Object.is(wrapped, -0) ? 0 : wrapped;
}

export function wrapRad(angle: number): number {
  const twoPi = Math.PI * 2;
  let wrapped = angle % twoPi;
  if (wrapped < 0) wrapped += twoPi;
  return wrapped;
}

/** Greenwich hour angle, radians. Good enough for a spare ground track. */
export function gmstRad(date: Date): number {
  const jd = date.getTime() / 86400000 + 2440587.5;
  const t = (jd - 2451545.0) / 36525;
  let gmst =
    280.46061837 + 360.98564736629 * (jd - 2451545.0) + 0.000387933 * t * t;
  gmst = ((gmst % 360) + 360) % 360;
  return gmst * DEG;
}

function meanMotionRadPerMs(): number {
  return (Math.PI * 2) / (ISS_PERIOD_MIN * 60_000);
}

function latFromU(u: number): number {
  const inc = ISS_INCLINATION_DEG * DEG;
  return Math.asin(Math.sin(inc) * Math.sin(u)) * RAD;
}

function lonFromPhase(u: number, raan: number, date: Date): number {
  const inc = ISS_INCLINATION_DEG * DEG;
  const inertial = raan + Math.atan2(Math.cos(inc) * Math.sin(u), Math.cos(u));
  return wrapLon((inertial - gmstRad(date)) * RAD);
}

export function fallbackPhase(atMs: number): OrbitPhase {
  const dt = atMs - FALLBACK_EPOCH_MS;
  return {
    u: FALLBACK_U0 + meanMotionRadPerMs() * dt,
    raan: FALLBACK_RAAN0,
    epochMs: atMs,
    altKm: ISS_ALT_KM,
    speedKmh: ISS_SPEED_KMH,
  };
}

export function fixFromPhase(
  phase: OrbitPhase,
  atMs: number,
  live: boolean,
  daylight: boolean
): IssFix {
  const dt = atMs - phase.epochMs;
  const u = phase.u + meanMotionRadPerMs() * dt;
  const date = new Date(atMs);
  return {
    lat: latFromU(u),
    lon: lonFromPhase(u, phase.raan, date),
    altKm: phase.altKm,
    speedKmh: phase.speedKmh,
    at: atMs,
    daylight,
    live,
  };
}

/** Spare position for this clock. Always returns a usable point. */
export function fallbackFix(atMs: number, daylight: boolean): IssFix {
  return fixFromPhase(fallbackPhase(atMs), atMs, false, daylight);
}

/**
 * Fit the circular orbit to a live ground point.
 * `nextLat` tells whether the station is climbing north or heading south.
 */
export function alignPhase(
  lat: number,
  lon: number,
  nextLat: number,
  atMs: number,
  altKm: number,
  speedKmh: number
): OrbitPhase {
  const inc = ISS_INCLINATION_DEG * DEG;
  const latClamped = Math.max(
    -ISS_INCLINATION_DEG,
    Math.min(ISS_INCLINATION_DEG, lat)
  );
  const sinU = Math.max(
    -1,
    Math.min(1, Math.sin(latClamped * DEG) / Math.sin(inc))
  );
  const uAsc = Math.asin(sinU);
  const ascending = nextLat >= latClamped;
  const u = ascending ? uAsc : Math.PI - uAsc;
  const date = new Date(atMs);
  const inertial = lon * DEG + gmstRad(date);
  const node = Math.atan2(Math.cos(inc) * Math.sin(u), Math.cos(u));
  return {
    u,
    raan: inertial - node,
    epochMs: atMs,
    altKm: Number.isFinite(altKm) && altKm > 0 ? altKm : ISS_ALT_KM,
    speedKmh:
      Number.isFinite(speedKmh) && speedKmh > 0 ? speedKmh : ISS_SPEED_KMH,
  };
}

/** Ground points from now through the next 90 minutes, one per minute. */
export function upcomingTrack(
  phase: OrbitPhase,
  fromMs: number,
  aheadMin = TRACK_AHEAD_MIN
): TrackPoint[] {
  const points: TrackPoint[] = [];
  const last = Math.max(1, Math.round(aheadMin));
  for (let minutes = 0; minutes <= last; minutes += 1) {
    const at = fromMs + minutes * 60_000;
    const fix = fixFromPhase(phase, at, false, true);
    points.push({ lat: fix.lat, lon: fix.lon, minutes });
  }
  return points;
}

export function fallbackTrack(atMs: number): TrackPoint[] {
  return upcomingTrack(fallbackPhase(atMs), atMs);
}

/** True when two ground points sit on nearly the same spot. */
export function nearbyGround(
  a: { lat: number; lon: number },
  b: { lat: number; lon: number },
  maxDeg = 1.5
): boolean {
  const dLat = a.lat - b.lat;
  let dLon = a.lon - b.lon;
  if (dLon > 180) dLon -= 360;
  if (dLon < -180) dLon += 360;
  return Math.hypot(dLat, dLon) <= maxDeg;
}

export function orbitalSpeedKmh(altKm: number): number {
  const radius = EARTH_KM + (Number.isFinite(altKm) ? altKm : ISS_ALT_KM);
  const mu = 398600.4418;
  return Math.sqrt(mu / radius) * 3600;
}
