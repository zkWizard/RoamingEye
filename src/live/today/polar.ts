import { isTrueColorNoData } from "./gaps";

/**
 * Winter polar night is black in the daily photo, so the bright base map
 * shows through as a jagged teal band. This paints that cap a dark blue
 * slate. The photo eases into that night by latitude, in the drape shader,
 * so the dusk is the same on both sides of a tile edge. Clouds at the cut
 * fade all the way. Coloured land keeps its hue. A missed pass below the
 * polar gate is left for the base map.
 */

/** Deep water ratio from glint.ts, held at polar-night brightness. */
export const POLAR_NIGHT = { r: 11, g: 16, b: 32 };

/** A slightly lighter navy where the cap meets the photo. */
const NIGHT_RIM = { r: 19, g: 28, b: 56 };

/** A hole that reaches this far from the equator is the polar cap. */
const DEEP_LAT = 58;

/** The band where a large hole is still polar night, not a missed pass. */
const BAND_LAT = 50;

/** How far the photo eases into the night, in degrees. */
export const POLAR_FEATHER_DEG = 8;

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
  south: number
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
  const imagery = new Uint8Array(polar.length);
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const p = y * width + x;
      if (!polar[p]) imagery[p] = 1;
    }
  }
  const fromImagery = chamfer(imagery, width, height);
  const degPerPx = span / height;
  paintNight(pixels, polar, fromHole, fromImagery, width, cols, rows, degPerPx);
  noteCutoff(polar, width, cols, rows, latOfRow);
  return count;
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

function paintNight(
  pixels: Uint8ClampedArray,
  polar: Uint8Array,
  fromHole: Uint16Array,
  fromImagery: Uint16Array,
  width: number,
  cols: number,
  rows: number,
  degPerPx: number
): void {
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const p = y * width + x;
      const i = p * 4;
      if (polar[p]) {
        const dDeg = (fromImagery[p] / 2) * degPerPx;
        const rim = smooth(clamp(dDeg / 1.1, 0, 1));
        pixels[i] = mixByte(NIGHT_RIM.r, POLAR_NIGHT.r, rim);
        pixels[i + 1] = mixByte(NIGHT_RIM.g, POLAR_NIGHT.g, rim);
        pixels[i + 2] = mixByte(NIGHT_RIM.b, POLAR_NIGHT.b, rim);
        pixels[i + 3] = 255;
        continue;
      }
      const dPx = fromHole[p] / 2;
      if (dPx >= 32000) continue;
      const dDeg = dPx * degPerPx;
      if (dPx < ALPHA_RIM_PX || dDeg < POLAR_FEATHER_DEG) pixels[i + 3] = 255;
    }
  }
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
