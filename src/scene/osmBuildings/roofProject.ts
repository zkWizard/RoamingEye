/**
 * Where a roof reads the satellite picture.
 *
 * One building tile is a zoom-14 square. The picture is the next zoom,
 * a 2 by 2 of tiles, so a roof keeps the streets and the roof colour
 * under it instead of one flat sample. North is texture v = 1, matching
 * a canvas whose top row is north and whose flip puts that row at v = 1.
 */

export const ROOF_DETAIL_STEPS = 1;

export interface SlippyTile {
  z: number;
  x: number;
  y: number;
}

export interface RoofBox {
  minE: number;
  minN: number;
  spanE: number;
  spanN: number;
}

/** Child imagery tiles that cover one building tile, north-west first. */
export function roofChildTiles(
  z: number,
  x: number,
  y: number,
  steps = ROOF_DETAIL_STEPS
): SlippyTile[] {
  const zoom = Number.isFinite(z) ? Math.round(z) : 0;
  const stepsN = Number.isFinite(steps)
    ? Math.max(0, Math.min(3, Math.round(steps)))
    : 1;
  const n = 2 ** stepsN;
  const x0 = (Number.isFinite(x) ? Math.round(x) : 0) * n;
  const y0 = (Number.isFinite(y) ? Math.round(y) : 0) * n;
  const out: SlippyTile[] = [];
  for (let dy = 0; dy < n; dy++) {
    for (let dx = 0; dx < n; dx++) {
      out.push({ z: zoom + stepsN, x: x0 + dx, y: y0 + dy });
    }
  }
  return out;
}

export function roofBoxFromClip(clip: {
  minE: number;
  maxE: number;
  minN: number;
  maxN: number;
}): RoofBox {
  return {
    minE: clip.minE,
    minN: clip.minN,
    spanE: clip.maxE - clip.minE,
    spanN: clip.maxN - clip.minN,
  };
}

/**
 * 0..1 across the tile picture. East grows to the right. North is 1,
 * so it lines up with the top of the source image after the usual flip.
 */
export function roofMapUv(
  east: number,
  north: number,
  box: RoofBox
): { u: number; v: number } {
  const u = box.spanE !== 0 ? (east - box.minE) / box.spanE : 0;
  const v = box.spanN !== 0 ? (north - box.minN) / box.spanN : 0;
  return { u, v };
}
