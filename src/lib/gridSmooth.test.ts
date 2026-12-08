import { describe, expect, it } from "vitest";
import { COARSE_GRID_BLUR_RADIUS, softenOpaqueRgb } from "./gridSmooth";

function pixel(
  rgba: Uint8ClampedArray,
  x: number,
  y: number,
  width: number
): number[] {
  const i = (y * width + x) * 4;
  return [rgba[i], rgba[i + 1], rgba[i + 2], rgba[i + 3]];
}

describe("softenOpaqueRgb", () => {
  it("turns a hard step into a ramp and leaves the far side alone", () => {
    const width = 9;
    const rgba = new Uint8ClampedArray(width * 4);
    for (let x = 0; x < width; x++) {
      const i = x * 4;
      rgba[i] = x < 4 ? 0 : 255;
      rgba[i + 3] = 255;
    }
    const out = softenOpaqueRgb(rgba, width, 1, COARSE_GRID_BLUR_RADIUS);
    expect(pixel(out, 0, 0, width)[0]).toBe(0);
    expect(pixel(out, 8, 0, width)[0]).toBe(255);
    const left = pixel(out, 3, 0, width)[0];
    const right = pixel(out, 4, 0, width)[0];
    expect(left).toBeGreaterThan(0);
    expect(left).toBeLessThan(right);
    expect(right).toBeLessThan(255);
  });

  it("does not pull empty pixels into a coastline", () => {
    const rgba = new Uint8ClampedArray([
      255, 255, 255, 255, 0, 0, 0, 0, 255, 255, 255, 255,
    ]);
    const out = softenOpaqueRgb(rgba, 3, 1, 1);
    expect(pixel(out, 0, 0, 3)).toEqual([255, 255, 255, 255]);
    expect(pixel(out, 1, 0, 3)).toEqual([0, 0, 0, 0]);
    expect(pixel(out, 2, 0, 3)).toEqual([255, 255, 255, 255]);
  });

  it("leaves a flat field unchanged", () => {
    const rgba = new Uint8ClampedArray(4 * 4);
    rgba.fill(40);
    for (let i = 3; i < rgba.length; i += 4) rgba[i] = 255;
    const out = softenOpaqueRgb(rgba, 2, 2, 3);
    expect(out).toEqual(rgba);
  });
});
