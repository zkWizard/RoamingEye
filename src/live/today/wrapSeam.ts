import {
  clampedTileBounds,
  tileBounds,
  tileGridSize,
  tileSpanDegrees,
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
 * The outer columns of that cut take the colour just inland of it.
 * Farther in, each side eases its brightness toward the other and keeps
 * its own texture, so the join is not a hard step or a flat stripe.
 * A row that is empty on both sides stays empty. A row that is empty on
 * only one side takes the painted side, so the join is not a hole.
 */

/** Columns blended across the antimeridian on a coarse tile. */
export const WRAP_FEATHER_PX = 8;

/** Outer columns that carry the dark cut. The blend aims at the pixel inland of these. */
export const WRAP_FRINGE_PX = 2;

/**
 * Longitude the join eases across. A short ramp still reads as a cut on a
 * phone. This is long enough to hide that step, and the ease only changes
 * brightness, so it does not become a flat stripe.
 */
const WRAP_FEATHER_DEG = 6;

/** How far a side's brightness may move. Past this, texture would wash out. */
const GAIN_MIN = 0.86;
const GAIN_MAX = 1.16;

/**
 * Feather width for one tile. A fixed column count is a hairline on a fine
 * tile and a wide stripe on a coarse one, so this follows the tile span.
 */
export function datelineFeatherPx(level: number, cols: number): number {
  if (!(cols >= 2)) return 1;
  const span = tileSpanDegrees(Math.max(0, Math.floor(level)));
  const wanted = Math.round((cols / Math.max(1, span)) * WRAP_FEATHER_DEG);
  return Math.max(
    WRAP_FRINGE_PX + 1,
    Math.min(Math.floor(cols / 2), Math.max(1, wanted))
  );
}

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

interface SeamSample {
  r: number;
  g: number;
  b: number;
  a: number;
}

function sharedSeamColor(
  west: SeamSample | null,
  east: SeamSample | null
): SeamSample | null {
  if (west && east) {
    return {
      r: (west.r + east.r) / 2,
      g: (west.g + east.g) / 2,
      b: (west.b + east.b) / 2,
      a: (west.a + east.a) / 2,
    };
  }
  return west ?? east;
}

/** Mean of the painted pixels inland of the dark cut. */
function sideTone(
  strip: Uint8ClampedArray,
  y: number,
  span: number,
  fringe: number
): SeamSample | null {
  const start = Math.max(0, Math.min(span - 1, fringe));
  let r = 0;
  let g = 0;
  let b = 0;
  let a = 0;
  let n = 0;
  for (let i = start; i < span; i += 1) {
    const sample = seamSample(strip, y, span, i);
    if (!painted(sample.r, sample.g, sample.b, sample.a)) continue;
    r += sample.r;
    g += sample.g;
    b += sample.b;
    a += sample.a;
    n += 1;
  }
  if (n < 1) return null;
  return { r: r / n, g: g / n, b: b / n, a: a / n };
}

function toneSum(sample: SeamSample): number {
  return sample.r + sample.g + sample.b;
}

function seamSample(
  strip: Uint8ClampedArray,
  y: number,
  span: number,
  i: number
): SeamSample {
  const base = (y * span + i) * 4;
  return {
    r: strip[base] ?? 0,
    g: strip[base + 1] ?? 0,
    b: strip[base + 2] ?? 0,
    a: strip[base + 3] ?? 0,
  };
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
 * Ease two seam strips together. Both results share one colour on index 0,
 * taken from the inland side of the dark cut. Past that, each side's
 * brightness moves toward the other and the original texture returns at
 * the inner end of the feather.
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
    const westTone = sideTone(west, y, span, fringe);
    const eastTone = sideTone(east, y, span, fringe);
    const shared = sharedSeamColor(westTone, eastTone);
    if (!shared) continue;
    const sharedSum = toneSum(shared);
    const westSum = westTone ? toneSum(westTone) : sharedSum;
    const eastSum = eastTone ? toneSum(eastTone) : sharedSum;
    for (let i = 0; i < span; i += 1) {
      const keep = span === 1 ? 0 : smooth(i / (span - 1));
      writeBlend(
        west,
        westOut,
        y,
        span,
        i,
        keep,
        shared,
        westSum,
        sharedSum,
        westTone == null
      );
      writeBlend(
        east,
        eastOut,
        y,
        span,
        i,
        keep,
        shared,
        eastSum,
        sharedSum,
        eastTone == null
      );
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
  shared: SeamSample,
  sideSum: number,
  sharedSum: number,
  fillAll: boolean
): void {
  const base = (y * span + i) * 4;
  const sample = seamSample(src, y, span, i);
  const empty = fillAll || !painted(sample.r, sample.g, sample.b, sample.a);
  // The outer columns are the dark cut, so they take the shared colour.
  // An empty side is filled the same way, or the join would be a hole.
  if (empty || i < WRAP_FRINGE_PX) {
    const hold = empty ? 0 : keep;
    dst[base] = mixByte(shared.r, sample.r, hold);
    dst[base + 1] = mixByte(shared.g, sample.g, hold);
    dst[base + 2] = mixByte(shared.b, sample.b, hold);
    dst[base + 3] = mixByte(shared.a, sample.a, hold);
    return;
  }
  // One factor for the whole side, from that side's mean brightness.
  // A per-pixel goal would chase a bright cloud and paint a white stripe.
  const ratio =
    sideSum > 24
      ? Math.min(GAIN_MAX, Math.max(GAIN_MIN, sharedSum / sideSum))
      : 1;
  const factor = 1 + (ratio - 1) * (1 - keep);
  dst[base] = mixByte(0, sample.r * factor, 1);
  dst[base + 1] = mixByte(0, sample.g * factor, 1);
  dst[base + 2] = mixByte(0, sample.b * factor, 1);
  dst[base + 3] = sample.a;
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
