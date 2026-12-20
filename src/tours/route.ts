/**
 * Great circle samples for a tour path. Halo lines skip a jump longer
 * than about 20 degrees, so long hops need points in between.
 */

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const STEP_DEG = 4;

export interface RoutePoint {
  lat: number;
  lon: number;
}

function wrapLon(lon: number): number {
  return ((((lon + 180) % 360) + 360) % 360) - 180;
}

function toVec(lat: number, lon: number): [number, number, number] {
  const phi = (90 - lat) * DEG2RAD;
  const theta = (lon + 180) * DEG2RAD;
  return [
    -Math.sin(phi) * Math.cos(theta),
    Math.cos(phi),
    Math.sin(phi) * Math.sin(theta),
  ];
}

function fromVec(x: number, y: number, z: number): RoutePoint {
  const r = Math.hypot(x, y, z) || 1;
  const lat = Math.asin(Math.min(1, Math.max(-1, y / r))) * RAD2DEG;
  const lon = wrapLon(Math.atan2(z, -x) * RAD2DEG - 180);
  return { lat, lon };
}

/** Points along the shorter great circle from a to b, including both ends. */
export function greatCirclePoints(
  a: RoutePoint,
  b: RoutePoint,
  stepDeg = STEP_DEG
): RoutePoint[] {
  const va = toVec(a.lat, a.lon);
  const vb = toVec(b.lat, b.lon);
  const dot = Math.min(
    1,
    Math.max(-1, va[0] * vb[0] + va[1] * vb[1] + va[2] * vb[2])
  );
  const angle = Math.acos(dot) * RAD2DEG;
  if (!Number.isFinite(angle) || angle < 0.05) return [a, b];
  const steps = Math.max(1, Math.ceil(angle / Math.max(stepDeg, 0.5)));
  const out: RoutePoint[] = [];
  const sinAngle = Math.sin(angle * DEG2RAD);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    if (sinAngle < 1e-6) {
      out.push(i === 0 ? a : b);
      continue;
    }
    const w1 = Math.sin((1 - t) * angle * DEG2RAD) / sinAngle;
    const w2 = Math.sin(t * angle * DEG2RAD) / sinAngle;
    out.push(
      fromVec(
        va[0] * w1 + vb[0] * w2,
        va[1] * w1 + vb[1] * w2,
        va[2] * w1 + vb[2] * w2
      )
    );
  }
  return out;
}

/** One polyline per hop, as [lon, lat] pairs for the halo line builder. */
export function tourRouteLines(
  stops: readonly RoutePoint[]
): Array<Array<readonly [number, number]>> {
  const lines: Array<Array<readonly [number, number]>> = [];
  for (let i = 0; i + 1 < stops.length; i++) {
    const from = stops[i];
    const to = stops[i + 1];
    if (!from || !to) continue;
    const pts = greatCirclePoints(from, to);
    lines.push(pts.map((p) => [p.lon, p.lat] as const));
  }
  return lines;
}
