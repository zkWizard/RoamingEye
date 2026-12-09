/**
 * A simple roof on top of a footprint.
 *
 * Houses and other low blocks get a hipped cap, so the silhouette is not a
 * box. Towers, courtyards, and odd outlines keep a flat top. The shader
 * tints that top from the picture, whether or not the cap is pitched.
 */

import { ringCrossSum, type PlanPoint } from "./buildingPlacement";

function sameWinding(
  a: readonly PlanPoint[],
  b: readonly PlanPoint[]
): boolean {
  return ringCrossSum(a) * ringCrossSum(b) > 0;
}

export interface RoofPlan {
  /** Metres from the eave up to the cap. 0 keeps a flat roof. */
  rise: number;
  /** Cap size compared with the footprint. 1 is the full outline. */
  cap: number;
}

const FLAT: RoofPlan = { rise: 0, cap: 1 };

const PITCHED = new Set([
  "gabled",
  "hipped",
  "half_hipped",
  "half-hipped",
  "pyramidal",
  "gambrel",
  "mansard",
  "skillion",
  "saltbox",
  "round",
  "dome",
  "onion",
]);

export function ensureClockwise<T extends PlanPoint>(ring: T[]): T[] {
  if (ringCrossSum(ring) <= 0) return ring;
  return [...ring].reverse();
}

export function isConvex(ring: readonly PlanPoint[]): boolean {
  const n = ring.length;
  if (n < 3) return false;
  for (let i = 0; i < n; i++) {
    const a = ring[(i + n - 1) % n];
    const b = ring[i];
    const c = ring[(i + 1) % n];
    const turn =
      (b.east - a.east) * (c.north - b.north) -
      (b.north - a.north) * (c.east - b.east);
    if (turn < -1e-4) return false;
  }
  return true;
}

export function boundsSpan(ring: readonly PlanPoint[]): {
  short: number;
  long: number;
} {
  let minE = Infinity;
  let maxE = -Infinity;
  let minN = Infinity;
  let maxN = -Infinity;
  for (const point of ring) {
    if (point.east < minE) minE = point.east;
    if (point.east > maxE) maxE = point.east;
    if (point.north < minN) minN = point.north;
    if (point.north > maxN) maxN = point.north;
  }
  const width = Math.max(0, maxE - minE);
  const depth = Math.max(0, maxN - minN);
  return { short: Math.min(width, depth), long: Math.max(width, depth) };
}

export function areaCentroid(ring: readonly PlanPoint[]): PlanPoint {
  let twice = 0;
  let east = 0;
  let north = 0;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i];
    const q = ring[(i + 1) % ring.length];
    const cross = p.east * q.north - q.east * p.north;
    twice += cross;
    east += (p.east + q.east) * cross;
    north += (p.north + q.north) * cross;
  }
  if (Math.abs(twice) < 1e-8) {
    let e = 0;
    let n = 0;
    for (const point of ring) {
      e += point.east;
      n += point.north;
    }
    return { east: e / ring.length, north: n / ring.length };
  }
  return { east: east / (3 * twice), north: north / (3 * twice) };
}

/**
 * Pitched when the footprint is a simple low block, or the source named a
 * pitched shape. A courtyard stays flat so the open middle is not a tent.
 */
export function chooseRoof(input: {
  plan: readonly PlanPoint[];
  holes: number;
  heightM: number;
  roofShape?: string | null;
  roofHeight?: number | null;
}): RoofPlan {
  if (input.holes > 0) return FLAT;
  const plan = input.plan;
  if (plan.length < 3 || plan.length > 12) return FLAT;
  if (!isConvex(plan)) return FLAT;
  const { short, long } = boundsSpan(plan);
  if (short < 3.5 || short > 42 || long > 72) return FLAT;
  const shape = (input.roofShape ?? "").trim().toLowerCase();
  if (shape === "flat" || shape === "none") return FLAT;
  const pitched = PITCHED.has(shape);
  const low = input.heightM <= 24 && short <= 28 && long <= 52;
  if (!pitched && !low) return FLAT;
  let rise: number;
  const given = input.roofHeight;
  if (typeof given === "number" && given >= 0.8 && given <= 12) rise = given;
  else rise = Math.min(4.8, Math.max(2, short * 0.18));
  rise = Math.min(rise, Math.max(0, input.heightM) * 0.42);
  if (!(rise >= 1.2)) return FLAT;
  const cap =
    shape === "pyramidal" || shape === "dome" || shape === "onion"
      ? 0.12
      : 0.36;
  return { rise, cap };
}

interface IndexedPoint extends PlanPoint {
  at: number;
}

function turn(a: PlanPoint, b: PlanPoint, c: PlanPoint): number {
  return (
    (b.east - a.east) * (c.north - a.north) -
    (b.north - a.north) * (c.east - a.east)
  );
}

/** Strict interior. A bridge repeats a corner, and that repeat is not inside. */
function pointInTri(
  p: PlanPoint,
  a: PlanPoint,
  b: PlanPoint,
  c: PlanPoint
): boolean {
  const ab = turn(a, b, p);
  const bc = turn(b, c, p);
  const ca = turn(c, a, p);
  return ab > 1e-8 && bc > 1e-8 && ca > 1e-8;
}

export function pointInRing(p: PlanPoint, ring: readonly PlanPoint[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i];
    const b = ring[j];
    const crosses = a.north > p.north !== b.north > p.north;
    if (!crosses) continue;
    const x =
      ((b.east - a.east) * (p.north - a.north)) / (b.north - a.north) + a.east;
    if (p.east < x) inside = !inside;
  }
  return inside;
}

function segmentsCross(
  a: PlanPoint,
  b: PlanPoint,
  c: PlanPoint,
  d: PlanPoint
): boolean {
  const d1 = turn(c, d, a);
  const d2 = turn(c, d, b);
  const d3 = turn(a, b, c);
  const d4 = turn(a, b, d);
  return (
    ((d1 > 1e-8 && d2 < -1e-8) || (d1 < -1e-8 && d2 > 1e-8)) &&
    ((d3 > 1e-8 && d4 < -1e-8) || (d3 < -1e-8 && d4 > 1e-8))
  );
}

function samePoint(a: PlanPoint, b: PlanPoint): boolean {
  return Math.abs(a.east - b.east) < 1e-6 && Math.abs(a.north - b.north) < 1e-6;
}

function segmentClear(
  a: PlanPoint,
  b: PlanPoint,
  ring: readonly PlanPoint[]
): boolean {
  for (let i = 0; i < ring.length; i++) {
    const c = ring[i];
    const d = ring[(i + 1) % ring.length];
    if (
      samePoint(c, a) ||
      samePoint(d, a) ||
      samePoint(c, b) ||
      samePoint(d, b)
    ) {
      continue;
    }
    if (segmentsCross(a, b, c, d)) return false;
  }
  return true;
}

function bridgeHole(
  ring: IndexedPoint[],
  hole: IndexedPoint[]
): IndexedPoint[] | null {
  let hinge = 0;
  for (let i = 1; i < hole.length; i++) {
    if (hole[i].east > hole[hinge].east) hinge = i;
  }
  const inner = hole[hinge];
  let best = -1;
  let bestDist = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const outer = ring[i];
    const dx = outer.east - inner.east;
    const dy = outer.north - inner.north;
    const dist = dx * dx + dy * dy;
    if (dist >= bestDist) continue;
    if (!segmentClear(outer, inner, ring)) continue;
    if (!segmentClear(outer, inner, hole)) continue;
    const mid = {
      east: (outer.east + inner.east) / 2,
      north: (outer.north + inner.north) / 2,
    };
    if (!pointInRing(mid, ring)) continue;
    if (pointInRing(mid, hole)) continue;
    bestDist = dist;
    best = i;
  }
  if (best < 0) return null;
  const merged: IndexedPoint[] = [];
  for (let i = 0; i <= best; i++) merged.push(ring[i]);
  for (let k = 0; k <= hole.length; k++) {
    merged.push(hole[(hinge + k) % hole.length]);
  }
  for (let i = best; i < ring.length; i++) merged.push(ring[i]);
  return merged;
}

function earClip(ring: readonly IndexedPoint[]): number[] {
  const idx = ring.map((_, i) => i);
  const tris: number[] = [];
  let guard = ring.length * ring.length;
  while (idx.length > 3 && guard > 0) {
    guard -= 1;
    let clipped = false;
    for (let i = 0; i < idx.length; i++) {
      const i0 = idx[(i + idx.length - 1) % idx.length];
      const i1 = idx[i];
      const i2 = idx[(i + 1) % idx.length];
      const a = ring[i0];
      const b = ring[i1];
      const c = ring[i2];
      const area = turn(a, b, c);
      if (area <= 1e-6) {
        if (area > -1e-6) {
          idx.splice(i, 1);
          clipped = true;
          break;
        }
        continue;
      }
      let blocked = false;
      for (const k of idx) {
        if (k === i0 || k === i1 || k === i2) continue;
        if (pointInTri(ring[k], a, b, c)) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;
      if (a.at !== b.at && b.at !== c.at && a.at !== c.at) {
        tris.push(a.at, b.at, c.at);
      }
      idx.splice(i, 1);
      clipped = true;
      break;
    }
    if (!clipped) return [];
  }
  if (idx.length === 3) {
    const a = ring[idx[0]];
    const b = ring[idx[1]];
    const c = ring[idx[2]];
    if (
      turn(a, b, c) > 1e-6 &&
      a.at !== b.at &&
      b.at !== c.at &&
      a.at !== c.at
    ) {
      tris.push(a.at, b.at, c.at);
    }
  }
  return tris;
}

/**
 * Triangle indices into `outer` followed by each hole. Empty when the
 * outline will not triangulate, so the caller leaves the cap off instead
 * of covering a courtyard.
 */
export function triangulatePolygon(
  outer: readonly PlanPoint[],
  holes: readonly (readonly PlanPoint[])[]
): number[] {
  if (outer.length < 3) return [];
  let ring: IndexedPoint[] = outer.map((point, at) => ({ ...point, at }));
  let next = outer.length;
  for (const hole of holes) {
    if (hole.length < 3) continue;
    const ordered = sameWinding(outer, hole) ? [...hole].reverse() : hole;
    const nodes = ordered.map((point) => ({ ...point, at: next++ }));
    const merged = bridgeHole(ring, nodes);
    if (!merged) return [];
    ring = merged;
  }
  return earClip(ring);
}
