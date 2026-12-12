import {
  clampedTileBounds,
  tileBounds,
  tileGridSize,
  type TileAddress,
} from "../../lib/tiles";
import { isTrueColorNoData } from "./gaps";

/**
 * The daily mosaic is a flat rectangle. Longitude 180 and longitude -180
 * are the same meridian, but they are the right edge of one tile and the
 * left edge of another. Those two columns are a little darker than the
 * ice just inland, so the join reads as a faint line, especially where
 * the meridians crowd together at the pole.
 *
 * A short crossfade replaces that line with the colour just inland of it.
 * Pixels farther in stay as they were, so cloud detail is not blurred.
 * A row that is still empty on either side is left alone, so a missed
 * pass is not painted across the join.
 */

/** Columns blended across the antimeridian. */
export const WRAP_FEATHER_PX = 8;

/** Outer columns that carry the dark cut. The blend aims at the pixel inland of these. */
export const WRAP_FRINGE_PX = 2;

/** Padding texels copied from the last real column so filtering does not fade the edge. */
export const SEAL_PAD_PX = 2;

export type DatelineSide = "west" | "east";

/** West tile starts at -180. East tile ends at +180. A middle tile does neither. */
export function datelineSide(tile: TileAddress): DatelineSide | null {
  const raw = tileBounds(tile);
  const clamped = clampedTileBounds(tile);
  const onWest = raw.west <= -179.999;
  const onEast = clamped.east >= 179.999;
  if (onWest === onEast) return null;
  return onWest ? "west" : "east";
}

/** Column, on the same row, whose edge meets this tile at 180 degrees. */
export function oppositeDatelineColumn(tile: TileAddress): number {
  const { cols } = tileGridSize(tile.level);
  return tile.col === 0 ? cols - 1 : 0;
}

export function wrapFeatherFor(cols: number): number {
  if (!(cols >= 2)) return 1;
  return Math.max(1, Math.min(WRAP_FEATHER_PX, Math.floor(cols / 4)));
}

function smooth(t: number): number {
  const x = t <= 0 ? 0 : t >= 1 ? 1 : t;
  return x * x * (3 - 2 * x);
}

function painted(r: number, g: number, b: number, a: number): boolean {
  return a > 16 && !isTrueColorNoData(r, g, b);
}

function mixByte(from: number, to: number, keep: number): number {
  return Math.max(0, Math.min(255, Math.round(from * (1 - keep) + to * keep)));
}

/**
 * Copy the columns that touch 180 degrees. Index 0 of each row is the
 * shared meridian. Later indexes step inland. North is the first row.
 */
export function copySeamColumns(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  side: DatelineSide,
  cols: number,
  rows: number,
  feather: number
): Uint8ClampedArray {
  const span = Math.max(1, feather);
  const out = new Uint8ClampedArray(span * Math.max(0, rows) * 4);
  const usableCols = Math.max(0, Math.min(width, cols));
  const usableRows = Math.max(0, Math.min(height, rows));
  const limit = Math.min(span, usableCols);
  for (let y = 0; y < usableRows; y += 1) {
    for (let i = 0; i < limit; i += 1) {
      const x = side === "west" ? i : usableCols - 1 - i;
      if (x < 0 || x >= width) continue;
      const src = (y * width + x) * 4;
      const dst = (y * span + i) * 4;
      out[dst] = pixels[src] ?? 0;
      out[dst + 1] = pixels[src + 1] ?? 0;
      out[dst + 2] = pixels[src + 2] ?? 0;
      out[dst + 3] = pixels[src + 3] ?? 0;
    }
  }
  return out;
}

/**
 * Crossfade two seam strips. Both results share one colour on index 0,
 * taken from the inland side of the dark cut, and ease back to the
 * original pixel at the inner end of the feather.
 */
export function blendDatelineStrips(
  west: Uint8ClampedArray,
  east: Uint8ClampedArray,
  rows: number,
  feather: number
): { west: Uint8ClampedArray; east: Uint8ClampedArray } {
  const span = Math.max(1, feather);
  const westOut = new Uint8ClampedArray(west);
  const eastOut = new Uint8ClampedArray(east);
  const fringe = Math.min(WRAP_FRINGE_PX, span - 1);
  for (let y = 0; y < rows; y += 1) {
    const ref = (y * span + fringe) * 4;
    const wr = west[ref] ?? 0;
    const wg = west[ref + 1] ?? 0;
    const wb = west[ref + 2] ?? 0;
    const wa = west[ref + 3] ?? 0;
    const er = east[ref] ?? 0;
    const eg = east[ref + 1] ?? 0;
    const eb = east[ref + 2] ?? 0;
    const ea = east[ref + 3] ?? 0;
    if (!painted(wr, wg, wb, wa) || !painted(er, eg, eb, ea)) continue;
    const mr = (wr + er) / 2;
    const mg = (wg + eg) / 2;
    const mb = (wb + eb) / 2;
    const ma = (wa + ea) / 2;
    for (let i = 0; i < span; i += 1) {
      const keep = span === 1 ? 0 : smooth(i / (span - 1));
      writeBlend(west, westOut, y, span, i, keep, mr, mg, mb, ma);
      writeBlend(east, eastOut, y, span, i, keep, mr, mg, mb, ma);
    }
  }
  return { west: westOut, east: eastOut };
}

function writeBlend(
  src: Uint8ClampedArray,
  dst: Uint8ClampedArray,
  y: number,
  span: number,
  i: number,
  keep: number,
  mr: number,
  mg: number,
  mb: number,
  ma: number
): void {
  const base = (y * span + i) * 4;
  dst[base] = mixByte(mr, src[base] ?? 0, keep);
  dst[base + 1] = mixByte(mg, src[base + 1] ?? 0, keep);
  dst[base + 2] = mixByte(mb, src[base + 2] ?? 0, keep);
  dst[base + 3] = mixByte(ma, src[base + 3] ?? 0, keep);
}

/**
 * Write a blended strip back into the full tile. Index 0 is the meridian.
 */
export function paintSeamColumns(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  side: DatelineSide,
  cols: number,
  rows: number,
  strip: Uint8ClampedArray,
  feather: number
): void {
  const span = Math.max(1, feather);
  const usableCols = Math.max(0, Math.min(width, cols));
  const usableRows = Math.max(0, Math.min(height, rows));
  const limit = Math.min(span, usableCols);
  for (let y = 0; y < usableRows; y += 1) {
    for (let i = 0; i < limit; i += 1) {
      const x = side === "west" ? i : usableCols - 1 - i;
      if (x < 0 || x >= width) continue;
      const src = (y * span + i) * 4;
      const dst = (y * width + x) * 4;
      pixels[dst] = strip[src] ?? 0;
      pixels[dst + 1] = strip[src + 1] ?? 0;
      pixels[dst + 2] = strip[src + 2] ?? 0;
      pixels[dst + 3] = strip[src + 3] ?? 0;
    }
  }
}

/**
 * The on-globe edge is the antimeridian. The next texel is padding that
 * was cleared, and a bilinear sample on that boundary fades toward empty.
 * Copy the edge colour into those texels so the sample stays solid.
 * Real on-globe pixels are not changed.
 */
export function sealOverhangPadding(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  cols: number,
  rows: number
): void {
  const usableCols = Math.max(0, Math.min(width, cols));
  const usableRows = Math.max(0, Math.min(height, rows));
  if (usableCols < 1 || usableRows < 1) return;
  const padX = Math.min(SEAL_PAD_PX, Math.max(0, width - usableCols));
  const padY = Math.min(SEAL_PAD_PX, Math.max(0, height - usableRows));
  if (padX > 0) {
    const x0 = usableCols - 1;
    for (let y = 0; y < usableRows; y += 1) {
      const src = (y * width + x0) * 4;
      const r = pixels[src] ?? 0;
      const g = pixels[src + 1] ?? 0;
      const b = pixels[src + 2] ?? 0;
      const a = pixels[src + 3] ?? 0;
      if (!painted(r, g, b, a)) continue;
      for (let i = 1; i <= padX; i += 1) {
        const dst = (y * width + x0 + i) * 4;
        pixels[dst] = r;
        pixels[dst + 1] = g;
        pixels[dst + 2] = b;
        pixels[dst + 3] = 255;
      }
    }
  }
  if (padY > 0) {
    const y0 = usableRows - 1;
    for (let x = 0; x < width; x += 1) {
      const src = (y0 * width + x) * 4;
      const r = pixels[src] ?? 0;
      const g = pixels[src + 1] ?? 0;
      const b = pixels[src + 2] ?? 0;
      const a = pixels[src + 3] ?? 0;
      if (!painted(r, g, b, a)) continue;
      for (let i = 1; i <= padY; i += 1) {
        const dst = ((y0 + i) * width + x) * 4;
        pixels[dst] = r;
        pixels[dst + 1] = g;
        pixels[dst + 2] = b;
        pixels[dst + 3] = 255;
      }
    }
  }
}

/**
 * Paint one tile's antimeridian columns from the stored originals of both
 * sides, then reseal any overhang. Safe to run again: the originals, not
 * the previous blend, are the source.
 */
export function applyDatelineBlend(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  side: DatelineSide,
  cols: number,
  rows: number,
  ownEdge: Uint8ClampedArray,
  otherEdge: Uint8ClampedArray,
  feather: number
): void {
  const west = side === "west" ? ownEdge : otherEdge;
  const east = side === "east" ? ownEdge : otherEdge;
  const blended = blendDatelineStrips(west, east, rows, feather);
  paintSeamColumns(
    pixels,
    width,
    height,
    side,
    cols,
    rows,
    side === "west" ? blended.west : blended.east,
    feather
  );
  sealOverhangPadding(pixels, width, height, cols, rows);
}
