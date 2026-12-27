import type { Texture } from "three";
import { softenOpaqueRgb } from "./gridSmooth";

/**
 * Snow water is a 25 km grid. Nearest filtering keeps empty cells empty.
 * A small blur of the painted cells rounds the square edges. Transparent
 * pixels stay out of the average, so the blur does not invent snow where
 * the retrieval found none. The legend still reads the source colours
 * through the probe, which samples the NASA image, not this display copy.
 */

const CELL_DEGREES = 0.225;
const MAX_RADIUS = 4;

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
  cellPixels: number
): void {
  const image = paintableImage(texture.image);
  if (!image || typeof OffscreenCanvas === "undefined") return;
  const canvas = new OffscreenCanvas(image.width, image.height);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;
  ctx.drawImage(image, 0, 0);
  const snap = ctx.getImageData(0, 0, image.width, image.height);
  snap.data.set(
    softenOpaqueRgb(
      snap.data,
      image.width,
      image.height,
      snowWaterBlurRadius(cellPixels)
    )
  );
  ctx.putImageData(snap, 0, 0);
  texture.image = canvas.transferToImageBitmap();
  texture.needsUpdate = true;
  image.close?.();
}
