/**
 * Buildings thin out before the edge of the loaded square, one whole
 * footprint at a time. A pixel hatch drew a hard circle and left pale
 * scraps at the rim. The square is the block of zoom-14 tiles around
 * the place you are looking at (two tiles each way).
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
 * Every loaded tile stays, including the corner tiles. Only the outer
 * rim of those tiles thins out, so the city does not end in a hard line
 * and the middle is not a hole.
 */
export const EDGE_SOLID = 1.16;
export const EDGE_GONE = 1.42;

export function buildingEdgeRange(
  latDeg: number,
  zoom = 14,
  radiusTiles = 1
): { start: number; end: number; half: number } {
  const half = loadedHalfMetres(latDeg, zoom, radiusTiles);
  return { start: half * EDGE_SOLID, end: half * EDGE_GONE, half };
}

/**
 * True when this whole footprint is drawn. `seed` is stable for one
 * block (0..1), so the rim loses buildings, not pixels. A see-through
 * wall is what made the towers look like ghosts.
 */
export function footprintKept(alpha: number, seed: number): boolean {
  if (!Number.isFinite(alpha) || alpha <= 0.02) return false;
  if (alpha >= 0.995) return true;
  const s = Number.isFinite(seed) ? Math.min(1, Math.max(0, seed)) : 1;
  return s <= alpha;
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
