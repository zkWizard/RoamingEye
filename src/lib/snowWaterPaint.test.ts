import { describe, expect, it } from "vitest";
import { softenOpaqueRgb } from "./gridSmooth";
import {
  snowWaterBlurRadius,
  snowWaterGlobeCellPixels,
  snowWaterTileCellPixels,
} from "./snowWaterPaint";

describe("snow water display soften", () => {
  it("uses a small radius on the globe and a wider one on a close tile", () => {
    expect(snowWaterBlurRadius(snowWaterGlobeCellPixels(2048))).toBe(1);
    expect(snowWaterTileCellPixels(9)).toBeGreaterThan(10);
    expect(snowWaterBlurRadius(snowWaterTileCellPixels(9))).toBe(4);
  });

  it("softens painted cells and leaves empty pixels empty", () => {
    const width = 5;
    const height = 1;
    const rgba = new Uint8ClampedArray(width * height * 4);
    // Two neighbouring snow cells, then empty ocean.
    rgba.set([80, 0, 160, 255], 0);
    rgba.set([40, 0, 200, 255], 4);
    rgba.set([0, 0, 0, 0], 8);
    rgba.set([0, 0, 0, 0], 12);
    rgba.set([0, 0, 0, 0], 16);
    const soft = softenOpaqueRgb(rgba, width, height, 1);
    expect(soft[3]).toBe(255);
    expect(soft[7]).toBe(255);
    expect(soft[11]).toBe(0);
    expect(soft[0]).toBeGreaterThan(40);
    expect(soft[0]).toBeLessThan(80);
  });
});
