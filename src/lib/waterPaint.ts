/**
 * OPERA surface water paints dry land as opaque white and cloud as opaque
 * grey. Those two classes cover the satellite photo in wide orbital strips.
 * Dry land is keyed out so the photo shows through. Cloud stays visible as
 * a light veil, not a solid block.
 *
 * The live PNG uses the official GIBS colours exactly:
 * not water 255,255,255; cloud 175,175,175; open water 0,0,255;
 * partial water 180,213,244; snow and ice 0,255,255.
 */

/** Official GIBS "Not Water" white. */
export const WATER_NOT_WATER = { r: 255, g: 255, b: 255 } as const;
/** Official GIBS "Cloud" grey. */
export const WATER_CLOUD = { r: 175, g: 175, b: 175 } as const;
/** Cloud stays on the map, but the land underneath still reads. */
export const WATER_CLOUD_ALPHA = 108;

function sameRgb(
  r: number,
  g: number,
  b: number,
  target: { r: number; g: number; b: number }
): boolean {
  return r === target.r && g === target.g && b === target.b;
}

/**
 * Key dry land out and soften cloud. Water, partial water, and snow or ice
 * stay fully opaque. Transparent no-data is left alone.
 */
export function paintWaterRgba(rgba: Uint8ClampedArray): void {
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] < 16) continue;
    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    if (sameRgb(r, g, b, WATER_NOT_WATER)) {
      rgba[i + 3] = 0;
      continue;
    }
    if (sameRgb(r, g, b, WATER_CLOUD)) {
      rgba[i + 3] = WATER_CLOUD_ALPHA;
    }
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

/** Key a globe or tile texture. No-op without a canvas. */
export function paintWaterTexture(texture: Paintable): void {
  const image = paintableImage(texture.image);
  if (!image || typeof OffscreenCanvas === "undefined") return;
  const canvas = new OffscreenCanvas(image.width, image.height);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;
  ctx.drawImage(image, 0, 0);
  const snap = ctx.getImageData(0, 0, image.width, image.height);
  paintWaterRgba(snap.data);
  ctx.putImageData(snap, 0, 0);
  texture.image = canvas.transferToImageBitmap();
  texture.needsUpdate = true;
  image.close?.();
}

/** Key a fetched tile. The original blob is returned if the canvas is missing. */
export async function paintWaterBlob(blob: Blob): Promise<Blob> {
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
  paintWaterRgba(snap.data);
  ctx.putImageData(snap, 0, 0);
  return canvas.convertToBlob({ type: "image/png" });
}
