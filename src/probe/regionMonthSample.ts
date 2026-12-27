import {
  invertColormap,
  weightedMeanValid,
  weightedValidFraction,
  type Rgb,
} from "../lib/probe";
import { isSweNoDataColor } from "../lib/sweNoData";

/** One source pixel and the area weight it stands for. */
export interface RegionSamplePixel {
  x: number;
  y: number;
  weight: number;
}

/**
 * Turn one decoded region picture into the same mean the chart already uses.
 * The worker and the main thread both call this, so a month cannot change
 * just because it was read off the globe thread.
 */
export function sampleRegionMonth(input: {
  data: Uint8ClampedArray;
  width: number;
  pixels: readonly RegionSamplePixel[];
  lut: readonly Rgb[];
  snowWater: boolean;
}): { value: number | null; validFraction: number } {
  const inversions: (number | null)[] = [];
  const weights: number[] = [];
  for (const pixel of input.pixels) {
    const offset = (pixel.y * input.width + pixel.x) * 4;
    const rgb = {
      r: input.data[offset] ?? 0,
      g: input.data[offset + 1] ?? 0,
      b: input.data[offset + 2] ?? 0,
    };
    const alpha = input.data[offset + 3] ?? 0;
    const sweMissing =
      input.snowWater && (alpha === 0 || isSweNoDataColor(rgb));
    inversions.push(
      sweMissing ? null : invertColormap(rgb, input.lut as Rgb[])
    );
    weights.push(pixel.weight);
  }
  return {
    value: weightedMeanValid(inversions, weights),
    validFraction: weightedValidFraction(inversions, weights),
  };
}
