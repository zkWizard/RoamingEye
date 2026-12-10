import { describe, expect, it } from "vitest";
import {
  fillTrueColorFromPrior,
  prepareTrueColorTile,
  PRIOR_FILL_MIN_HOLES,
} from "./seams";

function solid(
  width: number,
  height: number,
  rgb: [number, number, number]
): Uint8ClampedArray {
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i] = rgb[0];
    pixels[i + 1] = rgb[1];
    pixels[i + 2] = rgb[2];
    pixels[i + 3] = 255;
  }
  return pixels;
}

describe("previous day fills empty ground", () => {
  it("copies the older picture into black and leaves real pixels", () => {
    const today = solid(4, 2, [0, 0, 0]);
    today.set([180, 170, 160, 255], 0);
    const prior = solid(4, 2, [20, 80, 40]);
    const filled = fillTrueColorFromPrior(today, prior, 4, 4, 2);
    expect(filled).toBe(7);
    expect(Array.from(today.slice(0, 4))).toEqual([180, 170, 160, 255]);
    expect(Array.from(today.slice(4, 8))).toEqual([20, 80, 40, 255]);
  });

  it("does not fill the black padding past the map edge", () => {
    const today = solid(4, 1, [0, 0, 0]);
    const prior = solid(4, 1, [20, 80, 40]);
    const filled = fillTrueColorFromPrior(today, prior, 4, 2, 1);
    expect(filled).toBe(2);
    expect(today[8]).toBe(0);
    expect(today[12]).toBe(0);
  });

  it("asks for the previous day only when the hole is big enough to see", () => {
    expect(PRIOR_FILL_MIN_HOLES).toBeGreaterThan(100);
  });
});

describe("today's picture edges", () => {
  it("keeps a flat picture flat", () => {
    const pixels = solid(64, 64, [120, 130, 140]);
    const before = pixels.slice();
    const gaps = prepareTrueColorTile(pixels, 64, 64, 64, 64);
    expect(gaps).toBe(0);
    expect(Array.from(pixels)).toEqual(Array.from(before));
  });

  it("keeps dark water and closes a one pixel speck", () => {
    const pixels = solid(32, 32, [40, 90, 70]);
    const water = 5 * 32 + 5;
    pixels.set([15, 19, 36, 255], water * 4);
    const speck = 16 * 32 + 16;
    pixels.set([0, 0, 0, 255], speck * 4);
    const gaps = prepareTrueColorTile(pixels, 32, 32, 32, 32);
    expect(gaps).toBe(0);
    expect(pixels[water * 4]).toBe(15);
    expect(pixels[speck * 4 + 3]).toBe(255);
    expect(pixels[speck * 4]).toBeGreaterThan(20);
  });

  it("fades a missed pass into the base instead of a hard cut", () => {
    const width = 48;
    const height = 48;
    const pixels = solid(width, height, [200, 190, 180]);
    for (let y = 0; y < 24; y += 1) {
      for (let x = 0; x < width; x += 1) {
        pixels.set([0, 0, 0, 255], (y * width + x) * 4);
      }
    }
    const gaps = prepareTrueColorTile(pixels, width, height, width, height);
    expect(gaps).toBeGreaterThan(24 * width * 0.5);
    expect(pixels[(2 * width + 10) * 4 + 3]).toBe(0);
    const edge = pixels[(24 * width + 10) * 4 + 3];
    const inland = pixels[((height - 1) * width + 10) * 4 + 3];
    expect(edge).toBeGreaterThan(0);
    expect(edge).toBeLessThan(255);
    expect(inland).toBe(255);
  });
});
