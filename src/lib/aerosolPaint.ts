import { LEGENDS, type GradientLegendSpec, type LegendStop } from "./legend";

/**
 * Paint Smoke and dust so a plume reads as haze over the Earth, and the bar
 * stays true.
 *
 * NASA draws this field in a long pale yellow, then jumps to one dark brown
 * for every column at 0.9 or above. A flat opacity turns that into an orange
 * shape stuck on the globe. The bar is still linear from 0 to 0.9, pale
 * yellow to deep brown. The picture uses that same ramp.
 *
 * Two opacity curves share that ramp. Dust, including the plain Smoke and
 * dust layer, eases in from 0.18 so a quiet continent stays clear. A light
 * haze stays faint through about 0.42, so a wildfire story can still lift
 * that thinner smoke. From a typical summer dust stream, near 0.45, the
 * plume climbs so it reads over the ocean, and a thick Saharan core is the
 * dark end. A wildfire story uses the smoke curve: monthly smoke over Canada
 * sits near 0.4, and that curve is already easy to see by 0.42. The colours
 * do not move, so the bar still names the same optical thickness.
 * A feather in ground distance softens the edge. The thick core, which is one
 * flat value, gets a wider shoulder so that edge fades instead of drawing a
 * rectangle. Values are not invented above 0.9: that whole range stays the
 * darkest colour on the bar.
 *
 * The image is a full-longitude plate carree unless `degreesPerPixel` says
 * otherwise (a Web Mercator tile). The probe still inverts NASA's colours.
 */

/** How far a JPEG preview may drift and still count as a NASA haze colour. */
export const AEROSOL_MATCH_DISTANCE = 36;

/**
 * Below this optical thickness the pixel is clear air and the photo shows.
 * Clean ocean sits near 0.07. A quiet continent stays under this, so the
 * low end of a smoke month does not paint a wash across the land.
 */
export const HAZE_CLEAR_AOD = 0.18;
/** NASA's open top. Byte 255 is this value and everything thicker. */
export const HAZE_CAP_AOD = 0.9;
/**
 * Above 1, so opacity eases in: just above the floor stays faint, and the
 * thick end is where the curve gets dense. It is still climbing through 0.9.
 */
const HAZE_GAMMA = 1.55;
/**
 * A typical summer dust stream sits near here. Below it the old ease-in
 * stays, so quiet land and a thin smoke body do not become a wash.
 */
const HAZE_STREAM_AOD = 0.42;
/** By here a summer plume should read over the ocean. */
const HAZE_PLUME_AOD = 0.55;
/** Share of full opacity at the plume knee. The curve still climbs after it. */
const HAZE_PLUME_ALPHA = 160;
/** Below 1, so the plume body gets easier to see before the knee. */
const HAZE_PLUME_GAMMA = 0.62;
/** Still climbing from the plume knee to the open top. */
const HAZE_TOP_GAMMA = 0.9;

/**
 * Smoke stories only. Quiet air under this stays clear, so the United States
 * plains in June 2023 (near 0.22) are not a tan wash. The plume body sits
 * just above it.
 */
export const SMOKE_CLEAR_AOD = 0.3;
/** By here a monthly smoke plume should already read. Dust cores are higher. */
const SMOKE_KNEE_AOD = 0.46;
/** Share of full opacity at the knee. The curve still climbs after it. */
const SMOKE_KNEE_ALPHA = 0.74;
/** Below 1, so the smoke body gets opaque before the knee. */
const SMOKE_KNEE_GAMMA = 0.55;
/** Still climbing from the knee to the open top. */
const SMOKE_CLIMB_GAMMA = 0.8;

/** Which opacity curve a paint uses. Colours stay on the same ramp either way. */
export type AerosolPaintScale = "dust" | "smoke";

let displayScale: AerosolPaintScale = "dust";

/** The curve tiles and the picture card use when a caller does not pass one. */
export function aerosolDisplayScale(): AerosolPaintScale {
  return displayScale;
}

/** Wildfire stories set this before the month is painted. Dust is the default. */
export function setAerosolDisplayScale(scale: AerosolPaintScale): void {
  displayScale = scale;
}

/** Stair-step blur, in degrees. About one source cell. Used to find the core. */
const FINE_DEGREES = 0.45;
/** Feather on every edge, in degrees. Soft haze, not a hard shape. */
const FEATHER_DEGREES = 1.8;
/** Shoulder on the thick core, in degrees. */
const WIDE_DEGREES = 2.6;
/** Above this decoded byte, the pixel is the thick core and uses the shoulder. */
const CORE = 160;
/** Blend from the feather into the shoulder between this and CORE. */
const SHOULDER = 120;

interface Rgb {
  r: number;
  g: number;
  b: number;
}

function sampleStops(stops: readonly LegendStop[], size = 256): Rgb[] {
  const colors = stops.map((stop) => {
    const n = parseInt(stop.color.replace("#", ""), 16);
    return { r: (n >> 16) & 0xff, g: (n >> 8) & 0xff, b: n & 0xff };
  });
  const lut: Rgb[] = [];
  for (let i = 0; i < size; i++) {
    const t = size === 1 ? 0 : i / (size - 1);
    let hi = stops.findIndex((stop) => stop.at >= t);
    if (hi < 0) hi = stops.length - 1;
    const lo = Math.max(0, hi === 0 ? 0 : hi - 1);
    const span = stops[hi].at - stops[lo].at;
    const f = span > 0 ? (t - stops[lo].at) / span : 0;
    lut.push({
      r: Math.round(colors[lo].r + (colors[hi].r - colors[lo].r) * f),
      g: Math.round(colors[lo].g + (colors[hi].g - colors[lo].g) * f),
      b: Math.round(colors[lo].b + (colors[hi].b - colors[lo].b) * f),
    });
  }
  return lut;
}

/**
 * NASA bins as r, g, b, byte. The byte is AOD / 0.9, so 255 is the open
 * top (0.9 and above), including the dark brown that is not on the ramp.
 */
const NASA = new Uint8Array([
  255, 247, 188, 0, 254, 246, 186, 1, 254, 245, 184, 3, 254, 244, 182, 4, 254,
  243, 180, 6, 254, 242, 178, 7, 254, 241, 176, 9, 254, 240, 174, 10, 254, 240,
  173, 11, 254, 239, 171, 13, 254, 238, 169, 14, 254, 237, 167, 16, 254, 236,
  165, 17, 254, 235, 163, 18, 254, 234, 161, 20, 254, 233, 159, 21, 254, 233,
  158, 23, 254, 232, 156, 24, 254, 231, 154, 25, 254, 230, 152, 27, 254, 229,
  150, 28, 254, 228, 148, 30, 254, 227, 146, 31, 254, 227, 145, 33, 254, 225,
  142, 34, 254, 224, 139, 35, 254, 222, 136, 37, 254, 221, 133, 38, 254, 220,
  130, 40, 254, 218, 127, 41, 254, 217, 124, 43, 254, 216, 122, 44, 254, 214,
  119, 45, 254, 213, 116, 47, 254, 212, 113, 48, 254, 210, 110, 50, 254, 209,
  107, 51, 254, 208, 104, 52, 254, 206, 101, 54, 254, 205, 99, 55, 254, 204, 96,
  57, 254, 202, 93, 58, 254, 201, 90, 59, 254, 200, 87, 61, 254, 198, 84, 62,
  254, 197, 81, 64, 254, 196, 79, 65, 254, 194, 77, 67, 254, 193, 76, 68, 254,
  192, 75, 69, 254, 190, 74, 71, 254, 189, 73, 72, 254, 188, 72, 74, 254, 187,
  71, 75, 254, 185, 70, 77, 254, 184, 68, 78, 254, 183, 67, 79, 254, 182, 66,
  81, 254, 180, 65, 82, 254, 179, 64, 84, 254, 178, 63, 85, 254, 177, 62, 86,
  254, 175, 61, 88, 254, 174, 60, 89, 254, 173, 58, 91, 254, 171, 57, 92, 254,
  170, 56, 94, 254, 169, 55, 95, 254, 168, 54, 96, 254, 166, 53, 98, 254, 165,
  52, 99, 254, 164, 51, 101, 254, 163, 49, 102, 254, 161, 48, 103, 254, 160, 47,
  105, 254, 159, 46, 106, 254, 158, 45, 108, 254, 156, 44, 109, 254, 155, 43,
  111, 254, 154, 42, 112, 254, 153, 41, 113, 253, 151, 40, 115, 252, 150, 39,
  116, 252, 149, 39, 118, 251, 148, 38, 119, 251, 146, 37, 120, 250, 145, 37,
  122, 250, 144, 36, 123, 249, 143, 35, 125, 249, 141, 35, 126, 248, 140, 34,
  128, 248, 139, 34, 129, 247, 138, 33, 130, 246, 136, 32, 132, 246, 135, 32,
  133, 245, 134, 31, 135, 245, 133, 30, 136, 244, 131, 30, 137, 244, 130, 29,
  139, 243, 129, 28, 140, 243, 128, 28, 142, 242, 126, 27, 143, 242, 125, 27,
  145, 241, 124, 26, 146, 240, 123, 25, 147, 240, 121, 25, 149, 239, 120, 24,
  150, 239, 119, 23, 152, 238, 118, 23, 153, 238, 116, 22, 154, 237, 115, 21,
  156, 237, 114, 21, 157, 236, 113, 20, 159, 236, 112, 20, 160, 235, 110, 19,
  162, 234, 109, 18, 163, 233, 108, 18, 164, 232, 107, 17, 166, 231, 106, 17,
  167, 230, 105, 16, 169, 229, 104, 16, 170, 228, 103, 15, 171, 227, 102, 15,
  173, 226, 101, 14, 174, 225, 100, 14, 176, 224, 98, 13, 177, 223, 97, 12, 179,
  222, 96, 12, 180, 221, 95, 11, 181, 220, 94, 11, 183, 219, 93, 10, 184, 218,
  92, 10, 186, 217, 91, 9, 187, 216, 90, 9, 188, 215, 89, 8, 190, 214, 88, 8,
  191, 213, 86, 7, 193, 212, 85, 6, 194, 211, 84, 6, 195, 210, 83, 5, 197, 209,
  82, 5, 198, 208, 81, 4, 200, 207, 80, 4, 201, 206, 79, 3, 203, 205, 78, 3,
  204, 204, 77, 2, 205, 204, 76, 2, 207, 202, 75, 2, 208, 200, 74, 2, 210, 199,
  73, 2, 211, 197, 73, 2, 212, 196, 72, 2, 214, 194, 71, 2, 215, 193, 70, 2,
  217, 191, 70, 2, 218, 190, 69, 2, 220, 188, 68, 2, 221, 187, 68, 2, 222, 185,
  67, 2, 224, 183, 66, 2, 225, 182, 65, 2, 227, 180, 65, 2, 228, 179, 64, 2,
  230, 177, 63, 3, 231, 176, 62, 3, 232, 174, 62, 3, 234, 173, 61, 3, 235, 171,
  60, 3, 237, 170, 60, 3, 238, 168, 59, 3, 239, 166, 58, 3, 241, 165, 57, 3,
  242, 163, 57, 3, 244, 162, 56, 3, 245, 160, 55, 3, 247, 159, 54, 3, 248, 157,
  54, 3, 249, 156, 53, 3, 251, 154, 52, 3, 252, 153, 52, 4, 254, 102, 37, 6,
  255,
]);

let displayLut: Rgb[] | null = null;
const decided = new Map<number, number>();

function lut(): Rgb[] {
  if (!displayLut) {
    const spec = LEGENDS.aerosol as GradientLegendSpec;
    displayLut = sampleStops(spec.stops);
  }
  return displayLut;
}

function pack(r: number, g: number, b: number): number {
  return (r << 16) | (g << 8) | b;
}

/** Decoded byte, or -1 when the pixel is not haze. */
function decode(r: number, g: number, b: number): number {
  const key = pack(r, g, b);
  const cached = decided.get(key);
  if (cached !== undefined) return cached;
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < NASA.length; i += 4) {
    const d = Math.hypot(r - NASA[i], g - NASA[i + 1], b - NASA[i + 2]);
    if (d < bestDist) {
      bestDist = d;
      best = NASA[i + 3];
      if (d === 0) break;
    }
  }
  const value = bestDist > AEROSOL_MATCH_DISTANCE ? -1 : best;
  decided.set(key, value);
  return value;
}

function blurAxis(
  src: Uint8Array,
  valid: Uint8Array,
  width: number,
  height: number,
  radius: number,
  horizontal: boolean
): Uint8Array {
  const dst = new Uint8Array(src.length);
  const outer = horizontal ? height : width;
  const inner = horizontal ? width : height;
  for (let o = 0; o < outer; o++) {
    let sum = 0;
    let count = 0;
    const index = (i: number): number =>
      horizontal ? o * width + i : i * width + o;
    for (let i = 0; i <= radius && i < inner; i++) {
      const at = index(i);
      if (valid[at]) {
        sum += src[at];
        count += 1;
      }
    }
    for (let i = 0; i < inner; i++) {
      const at = index(i);
      dst[at] = valid[at] && count > 0 ? Math.round(sum / count) : src[at];
      const add = i + radius + 1;
      const rem = i - radius;
      if (add < inner) {
        const j = index(add);
        if (valid[j]) {
          sum += src[j];
          count += 1;
        }
      }
      if (rem >= 0) {
        const j = index(rem);
        if (valid[j]) {
          sum -= src[j];
          count -= 1;
        }
      }
    }
  }
  return dst;
}

function boxBlur(
  src: Uint8Array,
  valid: Uint8Array,
  width: number,
  height: number,
  radius: number
): Uint8Array {
  if (radius < 1) return src;
  const horizontal = blurAxis(src, valid, width, height, radius, true);
  return blurAxis(horizontal, valid, width, height, radius, false);
}

function pixelRadius(degrees: number, degreesPerPixel: number): number {
  if (!(degreesPerPixel > 0)) return 1;
  return Math.max(1, Math.round(degrees / degreesPerPixel));
}

function hazeEaseAlpha(aod: number): number {
  const span = HAZE_CAP_AOD - HAZE_CLEAR_AOD;
  const t = Math.min(1, (aod - HAZE_CLEAR_AOD) / span);
  return Math.round(255 * Math.pow(t, HAZE_GAMMA));
}

/**
 * How opaque the haze is, 0 to 255. Clear air, including a quiet continent,
 * is 0 so the photo shows. A light haze stays faint. A summer dust stream
 * is easy to see, and a thick column is dense. A thicker column is still
 * denser, up to the open top.
 */
export function aerosolHazeAlpha(byte: number): number {
  const clamped = Math.min(255, Math.max(0, byte));
  const aod = (clamped / 255) * HAZE_CAP_AOD;
  if (aod <= HAZE_CLEAR_AOD) return 0;
  if (aod >= HAZE_CAP_AOD) return 255;
  if (aod <= HAZE_STREAM_AOD) return hazeEaseAlpha(aod);
  const start = hazeEaseAlpha(HAZE_STREAM_AOD);
  if (aod <= HAZE_PLUME_AOD) {
    const t = (aod - HAZE_STREAM_AOD) / (HAZE_PLUME_AOD - HAZE_STREAM_AOD);
    return Math.round(
      start + (HAZE_PLUME_ALPHA - start) * Math.pow(t, HAZE_PLUME_GAMMA)
    );
  }
  const t = (aod - HAZE_PLUME_AOD) / (HAZE_CAP_AOD - HAZE_PLUME_AOD);
  return Math.round(
    HAZE_PLUME_ALPHA + (255 - HAZE_PLUME_ALPHA) * Math.pow(t, HAZE_TOP_GAMMA)
  );
}

/**
 * Opacity for a wildfire story, 0 to 255. Air at or under 0.30 is clear.
 * A monthly smoke body (about 0.42) is already easy to see. Thicker smoke
 * is denser, up to the same open top as the dust curve.
 */
export function aerosolSmokeAlpha(byte: number): number {
  const clamped = Math.min(255, Math.max(0, byte));
  const aod = (clamped / 255) * HAZE_CAP_AOD;
  if (aod <= SMOKE_CLEAR_AOD) return 0;
  if (aod >= HAZE_CAP_AOD) return 255;
  if (aod <= SMOKE_KNEE_AOD) {
    const t = (aod - SMOKE_CLEAR_AOD) / (SMOKE_KNEE_AOD - SMOKE_CLEAR_AOD);
    return Math.round(255 * SMOKE_KNEE_ALPHA * Math.pow(t, SMOKE_KNEE_GAMMA));
  }
  const t = (aod - SMOKE_KNEE_AOD) / (HAZE_CAP_AOD - SMOKE_KNEE_AOD);
  return Math.round(
    255 *
      (SMOKE_KNEE_ALPHA +
        (1 - SMOKE_KNEE_ALPHA) * Math.pow(t, SMOKE_CLIMB_GAMMA))
  );
}

function hazeAlpha(byte: number, scale: AerosolPaintScale): number {
  return scale === "smoke" ? aerosolSmokeAlpha(byte) : aerosolHazeAlpha(byte);
}

/**
 * Repaint haze pixels in place. Anything off the NASA ramp is left alone.
 * Clear air is transparent unless `opaque` is set (the picture card, which
 * has no photo behind it). `degreesPerPixel` is the ground size of one pixel.
 * A full-longitude plate carree can omit it.
 */
export function paintAerosolRgba(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  degreesPerPixel = 360 / Math.max(1, width),
  opaque = false,
  scale: AerosolPaintScale = "dust"
): void {
  if (width < 1 || height < 1) return;
  const count = width * height;
  const field = new Uint8Array(count);
  const valid = new Uint8Array(count);
  for (let p = 0; p < count; p++) {
    const i = p * 4;
    if (rgba[i + 3] < 16) continue;
    const value = decode(rgba[i], rgba[i + 1], rgba[i + 2]);
    if (value < 0) continue;
    field[p] = value;
    valid[p] = 1;
  }
  const fine = boxBlur(
    field,
    valid,
    width,
    height,
    pixelRadius(FINE_DEGREES, degreesPerPixel)
  );
  const feather = boxBlur(
    field,
    valid,
    width,
    height,
    pixelRadius(FEATHER_DEGREES, degreesPerPixel)
  );
  const wide = boxBlur(
    field,
    valid,
    width,
    height,
    pixelRadius(WIDE_DEGREES, degreesPerPixel)
  );
  const colors = lut();
  const last = colors.length - 1;
  for (let p = 0; p < count; p++) {
    if (!valid[p]) continue;
    const local = fine[p];
    let mixed = feather[p];
    if (local >= CORE) mixed = wide[p];
    else if (local >= SHOULDER) {
      const k = (local - SHOULDER) / (CORE - SHOULDER);
      mixed = Math.round(feather[p] * (1 - k) + wide[p] * k);
    }
    const color = colors[Math.min(last, mixed)];
    const i = p * 4;
    rgba[i] = color.r;
    rgba[i + 1] = color.g;
    rgba[i + 2] = color.b;
    rgba[i + 3] = opaque ? 255 : hazeAlpha(mixed, scale);
  }
}

interface Paintable {
  image: unknown;
  needsUpdate: boolean;
}

function paintableImage(
  image: unknown
):
  | (CanvasImageSource & { width: number; height: number; close?: () => void })
  | null {
  if (!image || typeof image !== "object") return null;
  if (!("width" in image) || !("height" in image)) return null;
  const { width, height } = image as { width: unknown; height: unknown };
  if (typeof width !== "number" || typeof height !== "number") return null;
  if (width < 1 || height < 1) return null;
  return image as CanvasImageSource & {
    width: number;
    height: number;
    close?: () => void;
  };
}

/** Replace a globe or tile texture. No-op without a canvas. */
export function paintAerosolTexture(
  texture: Paintable,
  degreesPerPixel?: number,
  scale: AerosolPaintScale = aerosolDisplayScale()
): void {
  const image = paintableImage(texture.image);
  if (!image || typeof OffscreenCanvas === "undefined") return;
  const canvas = new OffscreenCanvas(image.width, image.height);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;
  ctx.drawImage(image, 0, 0);
  const snap = ctx.getImageData(0, 0, image.width, image.height);
  paintAerosolRgba(
    snap.data,
    image.width,
    image.height,
    degreesPerPixel ?? 360 / image.width,
    false,
    scale
  );
  ctx.putImageData(snap, 0, 0);
  texture.image = canvas.transferToImageBitmap();
  texture.needsUpdate = true;
  image.close?.();
}

/**
 * Equator degrees per pixel of a Web Mercator tile at `zoom`.
 * The tile image's own width is the pixel count, so a 512 tile at zoom 1
 * is the same ground size as a 256 tile at zoom 0.
 */
export function mercatorDegreesPerPixel(zoom: number, width: number): number {
  const tiles = 2 ** Math.max(0, Math.floor(zoom));
  return 360 / (Math.max(1, width) * tiles);
}

/** Repaint a fetched tile or the picture card. The original blob is returned if the canvas is missing. */
export async function paintAerosolBlob(
  blob: Blob,
  degreesPerPixel?: number,
  opaque = false,
  scale: AerosolPaintScale = aerosolDisplayScale()
): Promise<Blob> {
  if (typeof createImageBitmap !== "function") return blob;
  if (typeof OffscreenCanvas === "undefined") return blob;
  const bitmap = await createImageBitmap(blob);
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    bitmap.close();
    return blob;
  }
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const snap = ctx.getImageData(0, 0, canvas.width, canvas.height);
  paintAerosolRgba(
    snap.data,
    canvas.width,
    canvas.height,
    degreesPerPixel ?? 360 / canvas.width,
    opaque,
    scale
  );
  ctx.putImageData(snap, 0, 0);
  return canvas.convertToBlob({ type: "image/png" });
}
