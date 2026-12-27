import type { Bounds } from "./imagery";
import {
  loadWaterKeepMask,
  maskOpenOceanWater,
  WATER_WORLD_BOUNDS,
  type MaskWaterOptions,
} from "./waterCoastMask";

export { WATER_WORLD_BOUNDS };

/**
 * OPERA surface water paints dry land as opaque white and cloud as opaque
 * grey. Those two classes cover the satellite photo in wide orbital strips.
 * Dry land, cloud, and no-data are keyed out so the photo shows through.
 * Open water, partial water, and snow or ice stay on the map.
 *
 * After that key, a 1:50 million shore mask drops open-ocean swaths that
 * sit far from land. Bays, deltas, lakes, and a 20 km shore buffer stay.
 * A texture with no bounds is keyed only, so a regional patch cannot pick
 * up world bounds by accident.
 *
 * The live PNG uses the official GIBS colours exactly:
 * not water 255,255,255; cloud 175,175,175; open water 0,0,255;
 * partial water 180,213,244; snow and ice 0,255,255.
 */

/** Official GIBS "Not Water" white. */
export const WATER_NOT_WATER = { r: 255, g: 255, b: 255 } as const;
/** Official GIBS "Cloud" grey. */
export const WATER_CLOUD = { r: 175, g: 175, b: 175 } as const;
/** Official GIBS open water. */
export const WATER_OPEN = { r: 0, g: 0, b: 255 } as const;
/** Official GIBS partial surface water. */
export const WATER_PARTIAL = { r: 180, g: 213, b: 244 } as const;
/** Official GIBS snow and ice. */
export const WATER_SNOW = { r: 0, g: 255, b: 255 } as const;

const KEEP = [WATER_OPEN, WATER_PARTIAL, WATER_SNOW] as const;
/** Allow a little conversion drift without keeping cloud or dry land. */
const KEEP_TOLERANCE = 12;

function nearRgb(
  r: number,
  g: number,
  b: number,
  target: { r: number; g: number; b: number }
): boolean {
  return (
    Math.abs(r - target.r) <= KEEP_TOLERANCE &&
    Math.abs(g - target.g) <= KEEP_TOLERANCE &&
    Math.abs(b - target.b) <= KEEP_TOLERANCE
  );
}

function keepWaterClass(r: number, g: number, b: number): boolean {
  return KEEP.some((target) => nearRgb(r, g, b, target));
}

/**
 * Keep open water, partial water, and snow or ice. Dry land, cloud, fill,
 * and no-data become clear so the satellite photo can show.
 */
export function paintWaterRgba(rgba: Uint8ClampedArray): void {
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] < 16) continue;
    if (keepWaterClass(rgba[i], rgba[i + 1], rgba[i + 2])) continue;
    rgba[i + 3] = 0;
  }
}

interface Paintable {
  image: unknown;
  needsUpdate: boolean;
  /** loadAbortableTexture sets this false after a decode-time flip. */
  flipY?: boolean;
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

async function finishWaterPaint(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  bounds: Bounds | undefined,
  options: MaskWaterOptions = {}
): Promise<void> {
  paintWaterRgba(rgba);
  if (!bounds) return;
  const mask = await loadWaterKeepMask();
  maskOpenOceanWater(rgba, width, height, bounds, mask, options);
}

/**
 * Key a globe or tile texture. Textures from loadAbortableTexture are
 * decoded with a vertical flip, so row 0 is the south edge. Masking runs
 * only when bounds are given.
 */
export async function paintWaterTexture(
  texture: Paintable,
  bounds?: Bounds,
  options: MaskWaterOptions = {}
): Promise<void> {
  const image = paintableImage(texture.image);
  if (!image || typeof OffscreenCanvas === "undefined") return;
  const canvas = new OffscreenCanvas(image.width, image.height);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;
  ctx.drawImage(image, 0, 0);
  const snap = ctx.getImageData(0, 0, image.width, image.height);
  const southUp = options.southUp ?? texture.flipY === false;
  await finishWaterPaint(snap.data, image.width, image.height, bounds, {
    ...options,
    southUp,
  });
  ctx.putImageData(snap, 0, 0);
  texture.image = canvas.transferToImageBitmap();
  texture.needsUpdate = true;
  image.close?.();
}

/** Key a fetched tile. The original blob is returned if the canvas is missing. */
export async function paintWaterBlob(
  blob: Blob,
  bounds?: Bounds,
  options: MaskWaterOptions = {}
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
  // Blob decode stays north-up. Card thumbnails and terrain tiles use this.
  await finishWaterPaint(snap.data, canvas.width, canvas.height, bounds, {
    ...options,
    southUp: options.southUp === true,
  });
  ctx.putImageData(snap, 0, 0);
  return canvas.convertToBlob({ type: "image/png" });
}
