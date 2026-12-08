import { LEGENDS, type LegendStop } from "./legend";
import { RAIN_GIBS_STOPS } from "./rainInversion";

/**
 * How close a pixel must be to the NASA rain ramp before it is repainted.
 *
 * PNG tiles match exactly. JPEG previews shift a channel by about 8.
 * 24 absorbs that and still leaves black (empty ocean in a JPEG) outside
 * the ramp: the darkest published red is 57 units from black.
 */
export const RAIN_MATCH_DISTANCE = 24;

interface Rgb {
  r: number;
  g: number;
  b: number;
}

function hexToRgb(hex: string): Rgb {
  const n = parseInt(hex.replace("#", ""), 16);
  return { r: (n >> 16) & 0xff, g: (n >> 8) & 0xff, b: n & 0xff };
}

/** Same sampling as probe.buildColormapLut, kept here so this chunk stays small. */
function sampleStops(stops: readonly LegendStop[], size = 256): Rgb[] {
  const colors = stops.map((stop) => hexToRgb(stop.color));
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
 * Source colours used only to recognise a NASA rain pixel, including the
 * dark reds the legend bar leaves off. The last stop is #390000 (about 52
 * mm/hr). Black is 57 units away, outside RAIN_MATCH_DISTANCE.
 */
function sourceStops(): LegendStop[] {
  const stops = RAIN_GIBS_STOPS.map((stop) => ({ ...stop }));
  // The published ramp bends through salmon here. A straight line from
  // orange to red misses (255, 66, 51) by about 30, so that rain stays green.
  stops.splice(5, 0, { color: "#ff4233", at: 0.6285 });
  stops[stops.length - 1] = { color: "#390000", at: 1 };
  return stops;
}

let sourceLut: Rgb[] | null = null;
let displayLut: Rgb[] | null = null;
/** Packed source RGB to packed display RGB, or -1 when the colour is not rain. */
const decided = new Map<number, number>();

function luts(): { source: Rgb[]; display: Rgb[] } {
  if (!sourceLut || !displayLut) {
    sourceLut = sampleStops(sourceStops());
    const spec = LEGENDS.precip;
    if (spec.kind === "classes") {
      throw new Error("RoamingEye: rain legend is a colour bar");
    }
    displayLut = sampleStops(spec.stops);
  }
  return { source: sourceLut, display: displayLut };
}

function pack(r: number, g: number, b: number): number {
  return (r << 16) | (g << 8) | b;
}

function displayFor(r: number, g: number, b: number): number {
  const key = pack(r, g, b);
  const cached = decided.get(key);
  if (cached !== undefined) return cached;
  const { source, display } = luts();
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < source.length; i++) {
    const d = Math.hypot(r - source[i].r, g - source[i].g, b - source[i].b);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  const painted =
    bestDist > RAIN_MATCH_DISTANCE
      ? -1
      : pack(display[best].r, display[best].g, display[best].b);
  decided.set(key, painted);
  return painted;
}

/**
 * Repaint NASA rain pixels in place. Snow, empty black, and anything else
 * off the rain ramp are left as they are. Alpha is kept.
 */
export function recolorRainRgba(rgba: Uint8ClampedArray): void {
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] < 16) continue;
    const painted = displayFor(rgba[i], rgba[i + 1], rgba[i + 2]);
    if (painted < 0) continue;
    rgba[i] = (painted >> 16) & 0xff;
    rgba[i + 1] = (painted >> 8) & 0xff;
    rgba[i + 2] = painted & 0xff;
  }
}

interface Paintable {
  /** three.js types this as unknown. A bitmap or canvas is what we can read. */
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

/** Replace a texture's rain pixels. No-op without a canvas. */
export function recolorRainTexture(texture: Paintable): void {
  const image = paintableImage(texture.image);
  if (!image || typeof OffscreenCanvas === "undefined") return;
  const canvas = new OffscreenCanvas(image.width, image.height);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;
  ctx.drawImage(image, 0, 0);
  const snap = ctx.getImageData(0, 0, image.width, image.height);
  recolorRainRgba(snap.data);
  ctx.putImageData(snap, 0, 0);
  texture.image = canvas.transferToImageBitmap();
  texture.needsUpdate = true;
  image.close?.();
}

/**
 * Repaint a fetched tile. The original blob is returned if the canvas is missing.
 * `fillEmpty` paints clear pixels black, for the view card, whose fallback
 * picture is opaque and would show through a transparent hole.
 */
export async function recolorRainBlob(
  blob: Blob,
  fillEmpty = false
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
  recolorRainRgba(snap.data);
  if (fillEmpty) {
    const px = snap.data;
    for (let i = 0; i < px.length; i += 4) {
      if (px[i + 3] >= 16) continue;
      px[i] = 0;
      px[i + 1] = 0;
      px[i + 2] = 0;
      px[i + 3] = 255;
    }
  }
  ctx.putImageData(snap, 0, 0);
  return canvas.convertToBlob({ type: "image/png" });
}
