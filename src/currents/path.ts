/**
 * Smooth a current path on the globe and pick the nearest line on screen.
 */

export interface PathSample {
  lat: number;
  lon: number;
}

const DEG2RAD = Math.PI / 180;

/** Keep a longitude on the short step from the previous point. */
export function unwrapLongitude(previous: number, next: number): number {
  let lon = next;
  let delta = lon - previous;
  while (delta > 180) {
    lon -= 360;
    delta -= 360;
  }
  while (delta < -180) {
    lon += 360;
    delta += 360;
  }
  return lon;
}

export function wrapLongitude(lon: number): number {
  const wrapped = ((((lon + 180) % 360) + 360) % 360) - 180;
  return Object.is(wrapped, -0) ? 0 : wrapped;
}

function catmullRom(
  p0: number,
  p1: number,
  p2: number,
  p3: number,
  t: number
): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

/**
 * Densify waypoints into a smooth curve. Longitudes stay unwrapped so a
 * path that crosses the date line does not jump the long way around.
 */
export function smoothCurrentPath(
  path: ReadonlyArray<readonly [number, number]>,
  samplesPerSpan = 10
): PathSample[] {
  if (path.length === 0) return [];
  if (path.length === 1) {
    const only = path[0]!;
    return [{ lat: only[0], lon: wrapLongitude(only[1]) }];
  }

  const unwrapped: PathSample[] = [];
  for (let i = 0; i < path.length; i++) {
    const point = path[i]!;
    const lat = point[0];
    const lon =
      i === 0 ? point[1] : unwrapLongitude(unwrapped[i - 1]!.lon, point[1]);
    unwrapped.push({ lat, lon });
  }

  const steps = Math.max(2, Math.floor(samplesPerSpan));
  const out: PathSample[] = [];
  for (let i = 0; i < unwrapped.length - 1; i++) {
    const p0 = unwrapped[Math.max(0, i - 1)]!;
    const p1 = unwrapped[i]!;
    const p2 = unwrapped[i + 1]!;
    const p3 = unwrapped[Math.min(unwrapped.length - 1, i + 2)]!;
    for (let step = 0; step < steps; step++) {
      const t = step / steps;
      out.push({
        lat: catmullRom(p0.lat, p1.lat, p2.lat, p3.lat, t),
        lon: wrapLongitude(catmullRom(p0.lon, p1.lon, p2.lon, p3.lon, t)),
      });
    }
  }
  const last = unwrapped[unwrapped.length - 1]!;
  out.push({ lat: last.lat, lon: wrapLongitude(last.lon) });
  return out;
}

/** Midpoint of a smoothed path, used when a current has no custom focus. */
export function pathMidpoint(samples: readonly PathSample[]): PathSample {
  if (samples.length === 0) return { lat: 0, lon: 0 };
  const mid = samples[Math.floor(samples.length / 2)]!;
  return { lat: mid.lat, lon: mid.lon };
}

export function angularDistanceDeg(a: PathSample, b: PathSample): number {
  const lat1 = a.lat * DEG2RAD;
  const lat2 = b.lat * DEG2RAD;
  const dLat = (b.lat - a.lat) * DEG2RAD;
  const dLon = (b.lon - a.lon) * DEG2RAD;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return (2 * Math.asin(Math.min(1, Math.sqrt(h)))) / DEG2RAD;
}

export interface ScreenSample {
  x: number;
  y: number;
  facing: boolean;
}

/**
 * Closest current whose projected samples pass near the pointer.
 * Samples that face away from the camera are ignored.
 */
export function pickNearestCurrent(
  currents: ReadonlyArray<{ id: string; samples: readonly ScreenSample[] }>,
  pointerX: number,
  pointerY: number,
  maxDist: number
): { id: string; dist: number } | null {
  let best: { id: string; dist: number } | null = null;
  for (const current of currents) {
    for (const sample of current.samples) {
      if (!sample.facing) continue;
      const dist = Math.hypot(sample.x - pointerX, sample.y - pointerY);
      if (dist > maxDist) continue;
      if (!best || dist < best.dist) best = { id: current.id, dist };
    }
  }
  return best;
}
