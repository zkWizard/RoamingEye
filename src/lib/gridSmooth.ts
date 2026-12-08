import type { Texture } from "three";

/**
 * How far to blend a coarse science tile, in source texels.
 *
 * GIBS repeats each cell of a half-degree field, so the edge of a dark
 * plume is a staircase even after the zoom is capped at the source grid.
 * Three texels is about one and a half cells: enough to round that stair,
 * not enough to move the plume.
 */
export const COARSE_GRID_BLUR_RADIUS = 3;

const EMPTY_ALPHA = 16;

/**
 * Box-blur the color of opaque pixels. Transparent pixels keep their
 * alpha, and they are left out of the average so a coastline does not
 * pick up a dark fringe from the empty ocean.
 */
export function softenOpaqueRgb(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  radius = COARSE_GRID_BLUR_RADIUS
): Uint8ClampedArray {
  const dst = new Uint8ClampedArray(rgba);
  const r = Math.max(0, radius | 0);
  if (r === 0 || width < 1 || height < 1) return dst;
  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - r);
    const y1 = Math.min(height - 1, y + r);
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (rgba[i + 3] < EMPTY_ALPHA) continue;
      const x0 = Math.max(0, x - r);
      const x1 = Math.min(width - 1, x + r);
      let rs = 0;
      let gs = 0;
      let bs = 0;
      let n = 0;
      for (let yy = y0; yy <= y1; yy++) {
        const row = yy * width * 4;
        for (let xx = x0; xx <= x1; xx++) {
          const j = row + xx * 4;
          if (rgba[j + 3] < EMPTY_ALPHA) continue;
          rs += rgba[j];
          gs += rgba[j + 1];
          bs += rgba[j + 2];
          n += 1;
        }
      }
      if (n === 0) continue;
      dst[i] = Math.round(rs / n);
      dst[i + 1] = Math.round(gs / n);
      dst[i + 2] = Math.round(bs / n);
    }
  }
  return dst;
}

/** Replace a tile texture with a softened copy. No-op without a canvas. */
export function softenCoarseTexture(texture: Texture): void {
  const image = texture.image as
    | (CanvasImageSource & {
        width?: number;
        height?: number;
        close?: () => void;
      })
    | null;
  if (!image || typeof OffscreenCanvas === "undefined") return;
  const width = image.width ?? 0;
  const height = image.height ?? 0;
  if (width < 1 || height < 1) return;
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;
  ctx.drawImage(image, 0, 0);
  const snap = ctx.getImageData(0, 0, width, height);
  snap.data.set(softenOpaqueRgb(snap.data, width, height));
  ctx.putImageData(snap, 0, 0);
  const bitmap = canvas.transferToImageBitmap();
  texture.image = bitmap;
  texture.needsUpdate = true;
  image.close?.();
}
