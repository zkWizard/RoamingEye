import type { Texture } from "three";
import { softenOpaqueRgb } from "./gridSmooth";

/**
 * Snow water is a 25 km grid. Nearest filtering keeps empty cells empty.
 * A small blur of the painted cells rounds the square edges. Edge pixels
 * lose a little alpha so the stair softens, and empty pixels stay empty,
 * so the display does not invent snow. Tile borders keep their alpha, so
 * neighbouring tiles meet without a seam. The legend still reads the
 * source colours through the probe, which samples the NASA image, not
 * this display copy.
 */

const CELL_DEGREES = 0.225;
const MAX_RADIUS = 4;
const EMPTY_ALPHA = 16;

/** How far to soften one 25 km cell, in image pixels. */
export function snowWaterBlurRadius(cellPixels: number): number {
  if (!(cellPixels > 0) || !Number.isFinite(cellPixels)) return 1;
  // About a third of a cell: enough to take the hard stair off a close
  // tile, not enough to smear one cell into the next.
  return Math.max(1, Math.min(MAX_RADIUS, Math.round(cellPixels / 3)));
}

/** Cell size on a full equirectangular globe image. */
export function snowWaterGlobeCellPixels(width: number): number {
  return (width / 360) * CELL_DEGREES;
}

/** Cell size on a geographic WMTS tile. */
export function snowWaterTileCellPixels(
  tileSpanDegrees: number,
  tileSize = 512
): number {
  if (!(tileSpanDegrees > 0) || !(tileSize > 0)) return 1;
  return (CELL_DEGREES / tileSpanDegrees) * tileSize;
}

/**
 * Soften snow colour, then fade painted pixels that sit on an empty edge.
 * Empty pixels stay empty. Tile borders keep their alpha so tiles match.
 */
export function softenSnowRgba(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  radius: number,
  tile = false
): Uint8ClampedArray {
  const soft = softenOpaqueRgb(rgba, width, height, radius);
  const r = Math.max(0, radius | 0);
  if (r === 0 || width < 1 || height < 1) return soft;
  const out = new Uint8ClampedArray(soft);
  const stride = width + 1;
  const emptySum = new Uint32Array(stride * (height + 1));
  for (let y = 0; y < height; y++) {
    let row = 0;
    for (let x = 0; x < width; x++) {
      if ((rgba[(y * width + x) * 4 + 3] ?? 0) < EMPTY_ALPHA) row += 1;
      emptySum[(y + 1) * stride + (x + 1)] =
        emptySum[y * stride + (x + 1)] + row;
    }
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if ((rgba[i + 3] ?? 0) < EMPTY_ALPHA) {
        out[i + 3] = 0;
        continue;
      }
      if (tile && (x === 0 || y === 0 || x === width - 1 || y === height - 1)) {
        continue;
      }
      const y0 = Math.max(0, y - r);
      const y1 = Math.min(height - 1, y + r);
      const x0 = Math.max(0, x - r);
      const x1 = Math.min(width - 1, x + r);
      const seen = (x1 - x0 + 1) * (y1 - y0 + 1);
      const empty =
        emptySum[(y1 + 1) * stride + (x1 + 1)] -
        emptySum[y0 * stride + (x1 + 1)] -
        emptySum[(y1 + 1) * stride + x0] +
        emptySum[y0 * stride + x0];
      if (empty === 0 || seen === 0) continue;
      const fade = Math.max(0.45, 1 - empty / seen);
      out[i + 3] = Math.round((rgba[i + 3] ?? 255) * fade);
    }
  }
  return out;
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

/** Soften a globe or tile texture. No-op without a canvas. */
export function softenSnowWaterTexture(
  texture: Paintable | Texture,
  cellPixels: number,
  tile = false
): void {
  const image = paintableImage(texture.image);
  if (!image || typeof OffscreenCanvas === "undefined") return;
  const canvas = new OffscreenCanvas(image.width, image.height);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;
  ctx.drawImage(image, 0, 0);
  const snap = ctx.getImageData(0, 0, image.width, image.height);
  snap.data.set(
    softenSnowRgba(
      snap.data,
      image.width,
      image.height,
      snowWaterBlurRadius(cellPixels),
      tile
    )
  );
  ctx.putImageData(snap, 0, 0);
  texture.image = canvas.transferToImageBitmap();
  texture.needsUpdate = true;
  image.close?.();
}
