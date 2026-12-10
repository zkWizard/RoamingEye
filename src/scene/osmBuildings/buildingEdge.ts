/**
 * Buildings fade before the edge of the loaded square, so a city view
 * does not end in a straight cut. The square is the 3 by 3 block of
 * zoom-14 tiles around the place you are looking at.
 */

const EARTH_M = 6_371_000;

/** Ground metres across one web-mercator tile at this latitude. */
export function tileSpanMetres(latDeg: number, zoom: number): number {
  const lat = Number.isFinite(latDeg) ? latDeg : 0;
  const z = Number.isFinite(zoom)
    ? Math.max(0, Math.min(22, Math.round(zoom)))
    : 14;
  const cos = Math.cos((lat * Math.PI) / 180);
  const safe = Math.min(1, Math.max(0.2, Math.abs(cos)));
  return (2 * Math.PI * EARTH_M * safe) / 2 ** z;
}

/**
 * Half-width of the loaded square, in metres. `radiusTiles` 1 is the
 * centre tile plus one neighbour: 1.5 tiles from the middle to a flat side.
 */
export function loadedHalfMetres(
  latDeg: number,
  zoom = 14,
  radiusTiles = 1
): number {
  const radius = Number.isFinite(radiusTiles) ? Math.max(0, radiusTiles) : 1;
  return (radius + 0.5) * tileSpanMetres(latDeg, zoom);
}

/**
 * Share of that half-width that stays solid, then the share that is gone.
 * The dissolve starts early enough that the loaded square does not end
 * in a straight wall of blocks.
 */
export const EDGE_SOLID = 0.55;
export const EDGE_GONE = 0.88;

export function buildingEdgeRange(
  latDeg: number,
  zoom = 14,
  radiusTiles = 1
): { start: number; end: number; half: number } {
  const half = loadedHalfMetres(latDeg, zoom, radiusTiles);
  return { start: half * EDGE_SOLID, end: half * EDGE_GONE, half };
}

/**
 * True when this pixel of a block is drawn. The core is always drawn.
 * The fringe and the fade-in drop pixels instead of blending, so the
 * photo never shows through a wall.
 */
export function fragmentSolid(alpha: number, hash: number): boolean {
  if (!Number.isFinite(alpha) || alpha <= 0) return false;
  if (alpha >= 0.995) return true;
  const h = Number.isFinite(hash) ? Math.min(1, Math.max(0, hash)) : 1;
  return h <= alpha;
}

/** 1 beside the place you are looking at, 0 before the straight tile edge. */
export function buildingEdgeAlpha(distanceM: number, halfM: number): number {
  if (!(halfM > 0) || !Number.isFinite(distanceM)) return 1;
  const start = halfM * EDGE_SOLID;
  const end = halfM * EDGE_GONE;
  if (distanceM <= start) return 1;
  if (distanceM >= end) return 0;
  const t = (distanceM - start) / (end - start);
  const s = t * t * (3 - 2 * t);
  return 1 - s;
}
