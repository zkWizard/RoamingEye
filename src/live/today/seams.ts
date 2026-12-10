import { isTrueColorNoData } from "./gaps";

/**
 * A published true-colour day is a stack of orbital passes. Where a pass
 * is missing, the JPEG is black and the cloud-free base map shows through
 * as a hard straight cut. This module fills that black from the previous
 * day, paints over small black specks, and fades whatever is still empty
 * so the join is a soft edge. Sun glint and a brighter pass are handled
 * in glint.ts. A hard brightness shift here carved a new line through
 * clouds that already met.
 */

/** Pixels of empty ground before a gap is worth a second day's tile. */
export const PRIOR_FILL_MIN_HOLES = 400;

/** A hole smaller than this is a gap in the picture, not a missed swath. */
const SPECK_MAX = 400;

/** How far a remaining hole fades into the photo, in pixels. */
const HOLE_FEATHER = 22;

export function countOnGlobeHoles(
  pixels: Uint8ClampedArray,
  width: number,
  onGlobeCols: number,
  onGlobeRows: number
): number {
  const height = Math.floor(pixels.length / 4 / Math.max(1, width));
  const cols = Math.max(0, Math.min(width, onGlobeCols));
  const rows = Math.max(0, Math.min(height, onGlobeRows));
  let holes = 0;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const i = (y * width + x) * 4;
      if (isTrueColorNoData(pixels[i], pixels[i + 1], pixels[i + 2])) {
        holes += 1;
      }
    }
  }
  return holes;
}

/**
 * Paint the previous day's picture into today's empty ground. Real
 * pixels, and the black padding past the map edge, stay as they are.
 * Returns how many on-globe pixels were filled.
 */
export function fillTrueColorFromPrior(
  today: Uint8ClampedArray,
  prior: Uint8ClampedArray,
  width: number,
  onGlobeCols: number,
  onGlobeRows: number
): number {
  const height = Math.floor(today.length / 4 / Math.max(1, width));
  const cols = Math.max(0, Math.min(width, onGlobeCols));
  const rows = Math.max(0, Math.min(height, onGlobeRows));
  const priorPixels = Math.floor(prior.length / 4);
  let filled = 0;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const p = y * width + x;
      if (p >= priorPixels) return filled;
      const i = p * 4;
      if (!isTrueColorNoData(today[i], today[i + 1], today[i + 2])) continue;
      if (isTrueColorNoData(prior[i], prior[i + 1], prior[i + 2])) continue;
      today[i] = prior[i];
      today[i + 1] = prior[i + 1];
      today[i + 2] = prior[i + 2];
      today[i + 3] = 255;
      filled += 1;
    }
  }
  return filled;
}

/**
 * Close specks, then fade remaining holes into the base map. Returns how
 * many on-globe pixels are still empty.
 */
export function prepareTrueColorTile(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  onGlobeCols: number,
  onGlobeRows: number
): number {
  const cols = Math.max(0, Math.min(width, onGlobeCols));
  const rows = Math.max(0, Math.min(height, onGlobeRows));
  const hole = holeMask(pixels, width, height, cols, rows);
  closeSpecks(pixels, hole, width, height);
  return featherHoles(pixels, hole, width, height, cols, rows);
}

function holeMask(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  cols: number,
  rows: number
): Uint8Array {
  const hole = new Uint8Array(width * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const p = y * width + x;
      const i = p * 4;
      // Padding past the map edge stays clear, but it is not a hole the
      // photo should fade into. Only empty ground on the globe is.
      if (x >= cols || y >= rows) {
        pixels[i + 3] = 0;
        continue;
      }
      if (isTrueColorNoData(pixels[i], pixels[i + 1], pixels[i + 2])) {
        hole[p] = 1;
      } else {
        pixels[i + 3] = 255;
      }
    }
  }
  return hole;
}

/** Fill tiny empty clusters from the surrounding picture. */
function closeSpecks(
  pixels: Uint8ClampedArray,
  hole: Uint8Array,
  width: number,
  height: number
): void {
  const seen = new Uint8Array(hole.length);
  const stack: number[] = [];
  for (let start = 0; start < hole.length; start += 1) {
    if (!hole[start] || seen[start]) continue;
    stack.length = 0;
    stack.push(start);
    seen[start] = 1;
    const component: number[] = [];
    let touchesPadding = false;
    while (stack.length > 0) {
      const p = stack.pop();
      if (p === undefined) break;
      component.push(p);
      const x = p % width;
      const y = (p - x) / width;
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
        touchesPadding = true;
      }
      const next = [
        x > 0 ? p - 1 : -1,
        x + 1 < width ? p + 1 : -1,
        y > 0 ? p - width : -1,
        y + 1 < height ? p + width : -1,
      ];
      for (const n of next) {
        if (n < 0 || seen[n] || !hole[n]) continue;
        seen[n] = 1;
        stack.push(n);
      }
    }
    if (component.length === 0 || component.length > SPECK_MAX) continue;
    if (touchesPadding) continue;
    // Grow inward. A wide gap has no picture inside a 5x5 on the first pass.
    for (let pass = 0; pass < 24; pass += 1) {
      if (!inpaint(pixels, hole, component, width, height)) break;
    }
  }
}

/** Fill hole pixels that already touch the picture. Returns true if any were filled. */
function inpaint(
  pixels: Uint8ClampedArray,
  hole: Uint8Array,
  component: number[],
  width: number,
  height: number
): boolean {
  let filled = 0;
  for (const p of component) {
    const x = p % width;
    const y = (p - x) / width;
    let n = 0;
    let r = 0;
    let g = 0;
    let b = 0;
    for (let dy = -2; dy <= 2; dy += 1) {
      const yy = y + dy;
      if (yy < 0 || yy >= height) continue;
      for (let dx = -2; dx <= 2; dx += 1) {
        const xx = x + dx;
        if (xx < 0 || xx >= width) continue;
        const q = yy * width + xx;
        if (hole[q]) continue;
        const i = q * 4;
        r += pixels[i];
        g += pixels[i + 1];
        b += pixels[i + 2];
        n += 1;
      }
    }
    if (n < 4) continue;
    const i = p * 4;
    pixels[i] = Math.round(r / n);
    pixels[i + 1] = Math.round(g / n);
    pixels[i + 2] = Math.round(b / n);
    pixels[i + 3] = 255;
    hole[p] = 0;
    filled += 1;
  }
  return filled > 0;
}

function featherHoles(
  pixels: Uint8ClampedArray,
  hole: Uint8Array,
  width: number,
  height: number,
  cols: number,
  rows: number
): number {
  const dist = chamfer(hole, width, height);
  const rim = HOLE_FEATHER * 2;
  let gaps = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const p = y * width + x;
      const i = p * 4;
      const onGlobe = x < cols && y < rows;
      if (!onGlobe) {
        pixels[i + 3] = 0;
        continue;
      }
      if (hole[p]) {
        pixels[i + 3] = 0;
        gaps += 1;
        continue;
      }
      const d = dist[p];
      const alpha = d >= rim ? 255 : Math.round((255 * d) / rim);
      pixels[i + 3] = alpha;
    }
  }
  return gaps;
}

/** Orthogonal steps cost 2, diagonals cost 3, so the rim stays round. */
function chamfer(hole: Uint8Array, width: number, height: number): Uint16Array {
  const dist = new Uint16Array(hole.length);
  dist.fill(65535);
  for (let i = 0; i < hole.length; i += 1) {
    if (hole[i]) dist[i] = 0;
  }
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const p = y * width + x;
      let v = dist[p];
      if (x > 0) v = Math.min(v, dist[p - 1] + 2);
      if (y > 0) {
        v = Math.min(v, dist[p - width] + 2);
        if (x > 0) v = Math.min(v, dist[p - width - 1] + 3);
        if (x + 1 < width) v = Math.min(v, dist[p - width + 1] + 3);
      }
      dist[p] = v;
    }
  }
  for (let y = height - 1; y >= 0; y -= 1) {
    for (let x = width - 1; x >= 0; x -= 1) {
      const p = y * width + x;
      let v = dist[p];
      if (x + 1 < width) v = Math.min(v, dist[p + 1] + 2);
      if (y + 1 < height) {
        v = Math.min(v, dist[p + width] + 2);
        if (x > 0) v = Math.min(v, dist[p + width - 1] + 3);
        if (x + 1 < width) v = Math.min(v, dist[p + width + 1] + 3);
      }
      dist[p] = v;
    }
  }
  return dist;
}
