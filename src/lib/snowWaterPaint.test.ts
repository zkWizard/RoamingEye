import { describe, expect, it } from "vitest";
import {
  snowWaterBlurRadius,
  snowWaterGlobeCellPixels,
  snowWaterTileCellPixels,
  softenSnowRgba,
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
    const soft = softenSnowRgba(rgba, width, height, 1);
    expect(soft[3]).toBe(255);
    expect(soft[7]).toBeGreaterThan(0);
    expect(soft[7]).toBeLessThan(255);
    expect(soft[11]).toBe(0);
    expect(soft[15]).toBe(0);
    expect(soft[0]).toBeGreaterThan(40);
    expect(soft[0]).toBeLessThan(80);
  });

  it("keeps tile borders opaque so neighbouring tiles meet", () => {
    const width = 3;
    const height = 3;
    const rgba = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < rgba.length; i += 4) {
      rgba[i] = 80;
      rgba[i + 2] = 160;
      rgba[i + 3] = 255;
    }
    // Punch a hole in the centre so interior edges would fade.
    rgba[4 * 4 + 3] = 0;
    const soft = softenSnowRgba(rgba, width, height, 1, true);
    expect(soft[3]).toBe(255);
    expect(soft[(width - 1) * 4 + 3]).toBe(255);
    expect(soft[(height - 1) * width * 4 + 3]).toBe(255);
    expect(soft[4 * 4 + 3]).toBe(0);
  });
});
