import { isTrueColorNoData } from "./gaps";

/**
 * A daily true-colour mosaic is a stack of orbital passes. Sun glint is a
 * pale vertical streak on the water, and a pass taken in brighter light
 * makes one side of the ocean look washed out. High latitudes go grey for
 * the same reason: the JPEG stretch is flat.
 *
 * Glint pixels are pale and sit on open water in the previous day, so they
 * are mixed back toward that day. Grey water that is still flat after that
 * mix is painted a deep navy. Yesterday's own blue is used when that day
 * was already clear water, so a tile does not become one flat colour.
 * Cloud brighter than the glare, and coloured land, stay as they are. The
 * mix and the navy are one pixel and the same pixel yesterday, so a tile
 * edge cannot grow a new line. A grey wash on land is pulled darker so
 * snow and thick cloud stay white.
 */

/** A tile must mix at least this many pixels before the caption mentions it. */
export const GLARE_MIN_PIXELS = 400;

const PRIOR_OCEAN_MAX = 102;
const STRICT_PRIOR_MAX = 96;
const STRICT_TODAY_MAX = 205;
const STRICT_SAT_MAX = 40;
const STRICT_LIFT = 22;
const STRICT_WEIGHT = 0.92;

const VEIL_TODAY_MAX = 170;
const VEIL_SAT_MAX = 36;
const VEIL_LIFT = 18;
const VEIL_WEIGHT = 0.72;

const WASH_SAT = 24;
const VEIL_GREY_SAT = 18;

/** Flat grey water sits under this. Cloud and snow sit above it. */
const DEEP_LUMA_MAX = 156;
/** Chroma divided by brightness. Open water in these tiles is above this. */
const ALREADY_BLUE = 0.45;
/** A brighter pass has to clear this before a blue pixel is repainted. */
const BLUE_LIFT = 16;

export interface TrueColorCalm {
  /** On-globe pixels mixed with the previous day. */
  filled: number;
}

export function calmTrueColor(
  today: Uint8ClampedArray,
  prior: Uint8ClampedArray | null,
  width: number,
  height: number,
  onGlobeCols: number,
  onGlobeRows: number,
  preserveClouds = false
): TrueColorCalm {
  const cols = Math.max(0, Math.min(width, onGlobeCols));
  const rows = Math.max(0, Math.min(height, onGlobeRows));
  // A storm highlight keeps the swirl. The grey-ocean paint below
  // turns those clouds into flat blue.
  if (preserveClouds) return { filled: 0 };
  const priorOk =
    prior != null && prior.length >= today.length && width > 0 && height > 0;
  let filled = 0;
  if (priorOk && prior) {
    filled = blendGlare(today, prior, width, cols, rows);
    deepenOcean(today, prior, width, cols, rows);
  } else {
    deepenOcean(today, null, width, cols, rows);
  }
  sinkGreyVeil(today, width, cols, rows);
  liftGreyWash(today, width, cols, rows);
  return { filled };
}

function blendGlare(
  today: Uint8ClampedArray,
  prior: Uint8ClampedArray,
  width: number,
  cols: number,
  rows: number
): number {
  let filled = 0;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const i = (y * width + x) * 4;
      const r = today[i];
      const g = today[i + 1];
      const b = today[i + 2];
      if (r === undefined || isTrueColorNoData(r, g ?? 0, b ?? 0)) continue;
      const pr = prior[i] ?? 0;
      const pg = prior[i + 1] ?? 0;
      const pb = prior[i + 2] ?? 0;
      if (!isPriorOcean(pr, pg, pb)) continue;
      const lum = luma(r, g ?? 0, b ?? 0);
      const sat = chroma(r, g ?? 0, b ?? 0);
      const priorLum = luma(pr, pg, pb);
      const lift = lum - priorLum;
      let weight = 0;
      if (
        priorLum < STRICT_PRIOR_MAX &&
        lift > STRICT_LIFT &&
        lum < STRICT_TODAY_MAX &&
        sat < STRICT_SAT_MAX &&
        (b ?? 0) + 14 >= r
      ) {
        weight = STRICT_WEIGHT;
      } else if (
        lift > VEIL_LIFT &&
        lum < VEIL_TODAY_MAX &&
        sat < VEIL_SAT_MAX &&
        (b ?? 0) + 12 >= r
      ) {
        weight = VEIL_WEIGHT;
      }
      if (weight <= 0) continue;
      today[i] = mix(r, pr, weight);
      today[i + 1] = mix(g ?? 0, pg, weight);
      today[i + 2] = mix(b ?? 0, pb, weight);
      today[i + 3] = 255;
      filled += 1;
    }
  }
  return filled;
}

/**
 * Grey ocean still looks murky after a mix, because yesterday is often
 * grey there too. Paint that water a deep navy. A pixel that is already
 * blue, and not a brighter streak, stays. Cloud and land stay.
 * The colour comes from that pixel and the same pixel yesterday, so two
 * tiles meet on the same colour.
 */
function deepenOcean(
  today: Uint8ClampedArray,
  prior: Uint8ClampedArray | null,
  width: number,
  cols: number,
  rows: number
): void {
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const i = (y * width + x) * 4;
      const r = today[i];
      const g = today[i + 1];
      const b = today[i + 2];
      if (r === undefined || isTrueColorNoData(r, g ?? 0, b ?? 0)) continue;
      const pr = prior?.[i] ?? 0;
      const pg = prior?.[i + 1] ?? 0;
      const pb = prior?.[i + 2] ?? 0;
      const red = r;
      const green = g ?? 0;
      const blue = b ?? 0;
      const priorMissing = prior == null || isTrueColorNoData(pr, pg, pb);
      const seaPrior = !priorMissing && isPriorOcean(pr, pg, pb);
      const flatSea = isFlatSea(red, green, blue);
      if (!seaPrior && !flatSea) continue;
      if (isLandTone(red, green, blue)) continue;
      if (!priorMissing && !seaPrior && isLandTone(pr, pg, pb)) continue;
      const lum = luma(red, green, blue);
      const sat = chroma(red, green, blue);
      if (lum >= DEEP_LUMA_MAX || lum < 16) continue;
      if (red > 168 && green > 168 && blue > 168) continue;
      const priorLum = priorMissing ? lum : luma(pr, pg, pb);
      const relToday = sat / lum;
      const relPrior = priorMissing
        ? 0
        : chroma(pr, pg, pb) / Math.max(priorLum, 1);
      const lift = priorMissing ? 0 : lum - priorLum;
      if (relToday >= ALREADY_BLUE && lift < BLUE_LIFT) continue;
      const painted = oceanPaint(pr, pg, pb, priorLum, relPrior, lum);
      const weight =
        relToday < 0.32 || lift >= BLUE_LIFT
          ? 1
          : clamp((ALREADY_BLUE - relToday) / 0.16, 0.45, 1);
      today[i] = mix(red, painted.r, weight);
      today[i + 1] = mix(green, painted.g, weight);
      today[i + 2] = mix(blue, painted.b, weight);
      today[i + 3] = 255;
    }
  }
}

/**
 * Clear water yesterday keeps its own colour, darkened when that day was
 * a pale blue. A grey day is painted navy at a deep brightness, so a
 * streak cannot stay lighter than the water around it.
 */
function oceanPaint(
  pr: number,
  pg: number,
  pb: number,
  priorLum: number,
  relPrior: number,
  todayLum: number
): { r: number; g: number; b: number } {
  if (relPrior >= 0.8 && priorLum < 90 && priorLum > 8) {
    const target = clamp(18 + Math.max(0, priorLum - 20) * 0.1, 16, 34);
    const scale = Math.min(1, target / priorLum);
    return { r: pr * scale, g: pg * scale, b: pb * scale };
  }
  const base = Math.min(priorLum, todayLum);
  const target = clamp(
    16 + Math.max(0, Math.min(base, 80) - 16) * 0.08,
    16,
    30
  );
  return navyAt(Math.min(target, todayLum));
}

/** Brown rock and green land. Flat water is bluer than both. */
function isLandTone(r: number, g: number, b: number): boolean {
  return r > b + 8 || (g > b + 10 && g > r + 4);
}

/**
 * Grey-blue water. The blue channel leads, and the colour is flat.
 * A lead of about ten keeps grey land and thin cloud, which are
 * almost the same in every channel, on their own colour.
 */
function isFlatSea(r: number, g: number, b: number): boolean {
  if (isTrueColorNoData(r, g, b) || isLandTone(r, g, b)) return false;
  const lum = luma(r, g, b);
  if (lum < 22 || lum >= 148) return false;
  if (b < r + 10 || b < g + 4) return false;
  return chroma(r, g, b) / lum < 0.42;
}

/** Deep water in this imagery is about one third red, half green, full blue. */
function navyAt(target: number): { r: number; g: number; b: number } {
  const blue = target / 0.502;
  return { r: blue * 0.34, g: blue * 0.5, b: blue };
}

function isPriorOcean(r: number, g: number, b: number): boolean {
  if (isTrueColorNoData(r, g, b)) return false;
  return luma(r, g, b) < PRIOR_OCEAN_MAX && b > r + 4 && chroma(r, g, b) > 4;
}

/**
 * A flat JPEG leaves high latitudes as one grey field. Darken that grey
 * and leave white snow and thick cloud alone. The curve is per pixel, so
 * a tile edge cannot grow a new line.
 */
function liftGreyWash(
  pixels: Uint8ClampedArray,
  width: number,
  cols: number,
  rows: number
): void {
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const i = (y * width + x) * 4;
      const r = pixels[i] ?? 0;
      const g = pixels[i + 1] ?? 0;
      const b = pixels[i + 2] ?? 0;
      if (isTrueColorNoData(r, g, b)) continue;
      const lum = luma(r, g, b);
      const sat = chroma(r, g, b);
      if (lum <= 8 || sat >= WASH_SAT || lum <= 120 || lum >= 215) continue;
      const fadeIn = clamp((lum - 120) / 20, 0, 1);
      const fadeOut = clamp((215 - lum) / 20, 0, 1);
      const satGate = clamp((WASH_SAT - sat) / 10, 0, 1);
      const weight = fadeIn * fadeOut * satGate;
      if (weight <= 0) continue;
      const next = 86 + (lum - 125) * 0.48;
      const scale = (lum * (1 - weight) + next * weight) / lum;
      pixels[i] = scaleByte(r, scale);
      pixels[i + 1] = scaleByte(g, scale);
      pixels[i + 2] = scaleByte(b, scale);
    }
  }
}

/**
 * A sunglint shoulder is blue-grey, not as bright as cloud and not as blue
 * as open water. Pull that grey down. The curve is per pixel, so two tiles
 * meet on the same colour.
 */
function sinkGreyVeil(
  pixels: Uint8ClampedArray,
  width: number,
  cols: number,
  rows: number
): void {
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const i = (y * width + x) * 4;
      const r = pixels[i] ?? 0;
      const g = pixels[i + 1] ?? 0;
      const b = pixels[i + 2] ?? 0;
      if (isTrueColorNoData(r, g, b)) continue;
      const lum = luma(r, g, b);
      const sat = chroma(r, g, b);
      if (sat >= VEIL_GREY_SAT || lum <= 52 || lum >= 130) continue;
      if (b + 4 < r) continue;
      const satGate = clamp((VEIL_GREY_SAT - sat) / 10, 0, 1);
      const fadeIn = clamp((lum - 52) / 16, 0, 1);
      const fadeOut = clamp((130 - lum) / 18, 0, 1);
      const weight = satGate * fadeIn * fadeOut;
      if (weight <= 0) continue;
      const next = 36 + (lum - 52) * 0.32;
      const scale = (lum * (1 - weight) + next * weight) / lum;
      pixels[i] = scaleByte(r, scale);
      pixels[i + 1] = scaleByte(g, scale);
      pixels[i + 2] = scaleByte(b, scale);
    }
  }
}

function luma(r: number, g: number, b: number): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function chroma(r: number, g: number, b: number): number {
  return Math.max(r, g, b) - Math.min(r, g, b);
}

function mix(today: number, older: number, weight: number): number {
  return clampByte(today * (1 - weight) + older * weight);
}

function scaleByte(value: number, factor: number): number {
  return clampByte(value * factor);
}

function clampByte(value: number): number {
  return clamp(Math.round(value), 0, 255);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
