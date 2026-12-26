import { describe, expect, it } from "vitest";
import {
  captureLooksBlank,
  flipRgbaRows,
  litSampleCount,
  pixelIsLit,
} from "./postcardCapture";

function fill(
  count: number,
  rgb: readonly [number, number, number]
): Uint8ClampedArray {
  const pixels = new Uint8ClampedArray(count * 4);
  for (let i = 0; i < count; i += 1) {
    pixels[i * 4] = rgb[0];
    pixels[i * 4 + 1] = rgb[1];
    pixels[i * 4 + 2] = rgb[2];
    pixels[i * 4 + 3] = 255;
  }
  return pixels;
}

describe("postcard capture", () => {
  it("treats empty space as unlit and a globe pixel as lit", () => {
    expect(pixelIsLit(5, 7, 13)).toBe(false);
    expect(pixelIsLit(40, 80, 30)).toBe(true);
  });

  it("calls a dark buffer blank and a painted buffer a picture", () => {
    expect(captureLooksBlank(fill(64, [5, 7, 13]))).toBe(true);
    expect(litSampleCount(fill(64, [40, 90, 50]), 1)).toBe(64);
    expect(captureLooksBlank(fill(64, [40, 90, 50]))).toBe(false);
  });

  it("turns WebGL rows over so the top of the globe stays at the top", () => {
    const pixels = new Uint8ClampedArray([
      1, 0, 0, 255, 2, 0, 0, 255, 3, 0, 0, 255, 4, 0, 0, 255,
    ]);
    const flipped = flipRgbaRows(pixels, 2, 2);
    expect([...flipped.slice(0, 4)]).toEqual([3, 0, 0, 255]);
    expect([...flipped.slice(8, 12)]).toEqual([1, 0, 0, 255]);
  });
});
