/**
 * Ground height for an extruded footprint.
 *
 * TerrariumMeshPlugin.sampleCartographicElevation already multiplies by the
 * terrain height scale (the same factor the GPU displacement uses). Multiplying
 * again lifts the base, and from a tilt that gap reads as a shift off the street.
 */

export function rawGroundMetres(
  sampledScaled: number | null | undefined,
  heightScale: number
): number | null {
  if (sampledScaled == null || !Number.isFinite(sampledScaled)) return null;
  if (!(heightScale > 0)) return null;
  return sampledScaled / heightScale;
}

/**
 * Metres above the ellipsoid, before the current height scale is applied:
 * the surveyed ground plus the part's min height (a podium or a bridge deck).
 */
export function baseRawMetres(rawGround: number, minHeight: number): number {
  const ground = Number.isFinite(rawGround) ? rawGround : 0;
  const min = Number.isFinite(minHeight) ? Math.max(0, minHeight) : 0;
  return ground + min;
}

/** Prism height. OpenMapTiles `render_height` is the top, not the thickness. */
export function extrudeMetres(top: number, minHeight: number): number {
  const span = top - Math.max(0, minHeight);
  if (!(span > 0.5)) return 0;
  return span;
}

export interface PlanPoint {
  east: number;
  north: number;
}

/** Twice the signed area. Positive when the ring is counter-clockwise. */
export function ringCrossSum(ring: readonly PlanPoint[]): number {
  let sum = 0;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i];
    const q = ring[(i + 1) % ring.length];
    sum += p.east * q.north - q.east * p.north;
  }
  return sum;
}

/** Outer walls need a counter-clockwise ring so the face normal points out. */
export function ensureCounterClockwise<T extends PlanPoint>(ring: T[]): T[] {
  if (ringCrossSum(ring) >= 0) return ring;
  return [...ring].reverse();
}
