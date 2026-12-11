import { isTrueColorNoData } from "./gaps";

/**
 * Winter polar night is black in the daily photo. An older day of the same
 * mosaic still has ice, land, and cloud there, so the cap is filled from
 * that picture. The photo eases into it by latitude, in the drape shader,
 * so the join is the same on both sides of a tile edge. Clouds at the cut
 * fade all the way. Coloured land keeps its hue. A missed pass below the
 * polar gate is left for the monthly map.
 */

/** A hole that reaches this far from the equator is the polar cap. */
const DEEP_LAT = 58;

/** The band where a large hole is still polar night, not a missed pass. */
const BAND_LAT = 50;

/** How far the photo eases into the older day, in degrees. */
export const POLAR_FEATHER_DEG = 8;

/** How far two archive days blend where the newer one runs out, in degrees. */
const ARCHIVE_FEATHER_DEG = 4;

/**
 * Geodetic latitude where the cap becomes night. 100 and -100 mean the
 * shader draws no dusk yet. The drape shares these objects as uniforms.
 */
export const polarCutNorth = { value: 100 };
export const polarCutSouth = { value: -100 };

/** The old alpha feather is about this many pixels. Restore those. */
const ALPHA_RIM_PX = 26;

/** Above this, a pixel is cloud or snow and fades fully into the night. */
const CLOUD_LUMA = 156;

export function resetPolarCuts(): void {
  polarCutNorth.value = 100;
  polarCutSouth.value = -100;
}

/**
 * 1 on the night side of the cut, 0 once the feather has run out.
 * Sentinels (no cap yet) stay 0.
 */
export function polarNightWeight(lat: number): number {
  const northT =
    polarCutNorth.value < 80
      ? clamp(
          (lat - (polarCutNorth.value - POLAR_FEATHER_DEG)) / POLAR_FEATHER_DEG,
          0,
          1
        )
      : 0;
  const southT =
    polarCutSouth.value > -80
      ? clamp(
          (polarCutSouth.value + POLAR_FEATHER_DEG - lat) / POLAR_FEATHER_DEG,
          0,
          1
        )
      : 0;
  return smooth(Math.max(northT, southT));
}

/** Clouds and open water take the full dusk. Land only dims a little. */
export function polarDuskWeight(
  lat: number,
  r: number,
  g: number,
  b: number
): number {
  const edge = polarNightWeight(lat);
  if (edge <= 0) return 0;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const sat = Math.max(r, g, b) - Math.min(r, g, b);
  if (r > b + 8 || (g > b + 10 && g > r + 4)) return edge * 0.2;
  if (sat <= 14 && lum >= 48 && lum < CLOUD_LUMA) return edge * 0.28;
  return edge;
}

export function blendPolarNight(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  onGlobeCols: number,
  onGlobeRows: number,
  north: number,
  south: number,
  base: Uint8ClampedArray | null = null
): number {
  if (width < 1 || height < 1) return 0;
  const span = north - south;
  if (!(span > 0)) return 0;
  const cols = Math.max(0, Math.min(width, onGlobeCols));
  const rows = Math.max(0, Math.min(height, onGlobeRows));
  const latOfRow = (y: number): number => north - ((y + 0.5) / height) * span;
  const hole = holeMask(pixels, width, height, cols, rows);
  const polar = polarMask(hole, width, rows, latOfRow, north);
  let count = 0;
  for (let i = 0; i < polar.length; i += 1) if (polar[i]) count += 1;
  if (count === 0) return 0;

  const fromHole = chamfer(polar, width, height);
  paintFill(
    pixels,
    polar,
    fromHole,
    width,
    height,
    cols,
    rows,
    span / height,
    base
  );
  noteCutoff(polar, width, cols, rows, latOfRow);
  return count;
}

/**
 * Newest archive day first. Where a newer day is black, the older day
 * shows through, and the join fades instead of cutting.
 */
export function stackPolarArchives(
  layers: readonly Uint8ClampedArray[],
  width: number,
  height: number,
  north: number,
  south: number
): Uint8ClampedArray | null {
  if (width < 1 || height < 1) return null;
  const span = north - south;
  if (!(span > 0)) return null;
  const usable = layers.filter((layer) => layer.length >= width * height * 4);
  if (usable.length === 0) return null;
  const out = new Uint8ClampedArray(width * height * 4);
  const oldest = usable[usable.length - 1];
  if (!oldest) return null;
  out.set(oldest.subarray(0, out.length));
  const featherPx = Math.max(1, ARCHIVE_FEATHER_DEG / (span / height));
  for (let index = usable.length - 2; index >= 0; index -= 1) {
    const newer = usable[index];
    if (newer) overlayArchive(out, newer, width, height, featherPx);
  }
  return out;
}

function holeMask(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  cols: number,
  rows: number
): Uint8Array {
  const hole = new Uint8Array(width * height);
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const p = y * width + x;
      const i = p * 4;
      if (
        isTrueColorNoData(
          pixels[i] ?? 0,
          pixels[i + 1] ?? 0,
          pixels[i + 2] ?? 0
        )
      ) {
        hole[p] = 1;
      }
    }
  }
  return hole;
}

/**
 * A connected empty region is polar night when it reaches the high cap,
 * when it touches the poleward edge of a high-latitude tile, or when it
 * sits in the polar band and is large enough to see.
 */
function polarMask(
  hole: Uint8Array,
  width: number,
  rows: number,
  latOfRow: (y: number) => number,
  north: number
): Uint8Array {
  const polar = new Uint8Array(hole.length);
  const seen = new Uint8Array(hole.length);
  const stack: number[] = [];
  const height = Math.floor(hole.length / Math.max(1, width));
  for (let start = 0; start < hole.length; start += 1) {
    if (!hole[start] || seen[start]) continue;
    stack.length = 0;
    stack.push(start);
    seen[start] = 1;
    const component: number[] = [];
    let deep = false;
    let band = 0;
    let touchesPole = false;
    while (stack.length > 0) {
      const p = stack.pop();
      if (p === undefined) break;
      component.push(p);
      const x = p % width;
      const y = (p - x) / width;
      const lat = latOfRow(y);
      const abs = Math.abs(lat);
      if (abs >= DEEP_LAT) deep = true;
      if (abs >= BAND_LAT) band += 1;
      if (y === 0 && north >= BAND_LAT) touchesPole = true;
      if (y === rows - 1 && lat <= -BAND_LAT) touchesPole = true;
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
    const polarCap =
      deep ||
      (touchesPole && component.length >= 12) ||
      (band >= 40 && band >= component.length * 0.45);
    if (!polarCap) continue;
    for (const p of component) polar[p] = 1;
  }
  return polar;
}

function paintFill(
  pixels: Uint8ClampedArray,
  polar: Uint8Array,
  fromHole: Uint16Array,
  width: number,
  height: number,
  cols: number,
  rows: number,
  degPerPx: number,
  base: Uint8ClampedArray | null
): void {
  const bleed = unfilledPolar(polar, base)
    ? nearestImagery(pixels, polar, width, height, cols, rows)
    : null;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const p = y * width + x;
      const i = p * 4;
      if (polar[p]) {
        const filled =
          sampleBase(base, p) ?? (bleed ? sampleBleed(bleed, p) : null);
        if (!filled) continue;
        pixels[i] = filled[0];
        pixels[i + 1] = filled[1];
        pixels[i + 2] = filled[2];
        pixels[i + 3] = 255;
        continue;
      }
      const dPx = (fromHole[p] ?? 0) / 2;
      if (dPx >= 32000) continue;
      const dDeg = dPx * degPerPx;
      if (dPx < ALPHA_RIM_PX || dDeg < POLAR_FEATHER_DEG) pixels[i + 3] = 255;
    }
  }
}

function unfilledPolar(
  polar: Uint8Array,
  base: Uint8ClampedArray | null
): boolean {
  for (let p = 0; p < polar.length; p += 1) {
    if (!polar[p]) continue;
    if (!sampleBase(base, p)) return true;
  }
  return false;
}

function sampleBase(
  base: Uint8ClampedArray | null,
  p: number
): [number, number, number] | null {
  if (!base || p * 4 + 2 >= base.length) return null;
  const i = p * 4;
  const r = base[i] ?? 0;
  const g = base[i + 1] ?? 0;
  const b = base[i + 2] ?? 0;
  if (isTrueColorNoData(r, g, b)) return null;
  return [r, g, b];
}

function sampleBleed(
  bleed: { rgb: Uint8ClampedArray; dist: Uint16Array },
  p: number
): [number, number, number] | null {
  if ((bleed.dist[p] ?? 65535) >= 32000) return null;
  const i = p * 3;
  return [bleed.rgb[i] ?? 0, bleed.rgb[i + 1] ?? 0, bleed.rgb[i + 2] ?? 0];
}

/**
 * Paint `newer` over `out`. Black in `newer` keeps the older picture.
 * The edge of the newer picture fades across `featherPx` so the days
 * do not meet on a hard line.
 */
function overlayArchive(
  out: Uint8ClampedArray,
  newer: Uint8ClampedArray,
  width: number,
  height: number,
  featherPx: number
): void {
  const count = width * height;
  const valid = new Uint8Array(count);
  let pictured = 0;
  for (let p = 0; p < count; p += 1) {
    const i = p * 4;
    if (
      isTrueColorNoData(newer[i] ?? 0, newer[i + 1] ?? 0, newer[i + 2] ?? 0)
    ) {
      continue;
    }
    valid[p] = 1;
    pictured += 1;
  }
  if (pictured === 0) return;
  const hole = new Uint8Array(count);
  for (let p = 0; p < count; p += 1) if (!valid[p]) hole[p] = 1;
  const fromHole = chamfer(hole, width, height);
  for (let p = 0; p < count; p += 1) {
    if (!valid[p]) continue;
    const px = (fromHole[p] ?? 0) / 2;
    const weight = px >= featherPx ? 1 : smooth(px / featherPx);
    const i = p * 4;
    out[i] = mixByte(out[i] ?? 0, newer[i] ?? 0, weight);
    out[i + 1] = mixByte(out[i + 1] ?? 0, newer[i + 1] ?? 0, weight);
    out[i + 2] = mixByte(out[i + 2] ?? 0, newer[i + 2] ?? 0, weight);
    out[i + 3] = 255;
  }
}

/** Nearest real pixel, so a cap with no archive is not one flat colour. */
function nearestImagery(
  pixels: Uint8ClampedArray,
  polar: Uint8Array,
  width: number,
  height: number,
  cols: number,
  rows: number
): { rgb: Uint8ClampedArray; dist: Uint16Array } {
  const rgb = new Uint8ClampedArray(polar.length * 3);
  const dist = new Uint16Array(polar.length);
  dist.fill(65535);
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const p = y * width + x;
      if (polar[p]) continue;
      const i = p * 4;
      const r = pixels[i] ?? 0;
      const g = pixels[i + 1] ?? 0;
      const b = pixels[i + 2] ?? 0;
      if (isTrueColorNoData(r, g, b)) continue;
      dist[p] = 0;
      const c = p * 3;
      rgb[c] = r;
      rgb[c + 1] = g;
      rgb[c + 2] = b;
    }
  }
  const take = (p: number, q: number, step: number): void => {
    const next = (dist[q] ?? 0) + step;
    if (next >= (dist[p] ?? 0)) return;
    dist[p] = next;
    const pc = p * 3;
    const qc = q * 3;
    rgb[pc] = rgb[qc] ?? 0;
    rgb[pc + 1] = rgb[qc + 1] ?? 0;
    rgb[pc + 2] = rgb[qc + 2] ?? 0;
  };
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const p = y * width + x;
      if (x > 0) take(p, p - 1, 2);
      if (y > 0) {
        take(p, p - width, 2);
        if (x > 0) take(p, p - width - 1, 3);
        if (x + 1 < width) take(p, p - width + 1, 3);
      }
    }
  }
  for (let y = height - 1; y >= 0; y -= 1) {
    for (let x = width - 1; x >= 0; x -= 1) {
      const p = y * width + x;
      if (x + 1 < width) take(p, p + 1, 2);
      if (y + 1 < height) {
        take(p, p + width, 2);
        if (x > 0) take(p, p + width - 1, 3);
        if (x + 1 < width) take(p, p + width + 1, 3);
      }
    }
  }
  return { rgb, dist };
}

/** The most equatorial row that is still mostly night sets the dusk line. */
function noteCutoff(
  polar: Uint8Array,
  width: number,
  cols: number,
  rows: number,
  latOfRow: (y: number) => number
): void {
  if (cols < 1) return;
  for (let y = 0; y < rows; y += 1) {
    let count = 0;
    const row = y * width;
    for (let x = 0; x < cols; x += 1) if (polar[row + x]) count += 1;
    if (count < cols * 0.5) continue;
    const lat = latOfRow(y);
    if (lat >= 0) polarCutNorth.value = Math.min(polarCutNorth.value, lat);
    else polarCutSouth.value = Math.max(polarCutSouth.value, lat);
  }
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

function mixByte(from: number, to: number, weight: number): number {
  return clamp(Math.round(from * (1 - weight) + to * weight), 0, 255);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/** Orthogonal steps cost 2, diagonals cost 3, so the rim stays round. */
function chamfer(mask: Uint8Array, width: number, height: number): Uint16Array {
  const dist = new Uint16Array(mask.length);
  dist.fill(65535);
  for (let i = 0; i < mask.length; i += 1) {
    if (mask[i]) dist[i] = 0;
  }
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const p = y * width + x;
      let v = dist[p] ?? 0;
      if (x > 0) v = Math.min(v, (dist[p - 1] ?? 0) + 2);
      if (y > 0) {
        v = Math.min(v, (dist[p - width] ?? 0) + 2);
        if (x > 0) v = Math.min(v, (dist[p - width - 1] ?? 0) + 3);
        if (x + 1 < width) v = Math.min(v, (dist[p - width + 1] ?? 0) + 3);
      }
      dist[p] = v;
    }
  }
  for (let y = height - 1; y >= 0; y -= 1) {
    for (let x = width - 1; x >= 0; x -= 1) {
      const p = y * width + x;
      let v = dist[p] ?? 0;
      if (x + 1 < width) v = Math.min(v, (dist[p + 1] ?? 0) + 2);
      if (y + 1 < height) {
        v = Math.min(v, (dist[p + width] ?? 0) + 2);
        if (x > 0) v = Math.min(v, (dist[p + width - 1] ?? 0) + 3);
        if (x + 1 < width) v = Math.min(v, (dist[p + width + 1] ?? 0) + 3);
      }
      dist[p] = v;
    }
  }
  return dist;
}
