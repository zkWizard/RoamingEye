import { beforeEach, describe, expect, it } from "vitest";
import {
  blendPolarNight,
  polarCutNorth,
  polarCutSouth,
  polarDuskWeight,
  POLAR_NIGHT,
  resetPolarCuts,
} from "./polar";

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

function luma(r: number, g: number, b: number): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function fillRows(
  pixels: Uint8ClampedArray,
  width: number,
  y0: number,
  y1: number,
  rgb: [number, number, number, number]
): void {
  for (let y = y0; y < y1; y += 1) {
    for (let x = 0; x < width; x += 1) {
      pixels.set(rgb, (y * width + x) * 4);
    }
  }
}

describe("winter polar night", () => {
  beforeEach(() => {
    resetPolarCuts();
  });

  it("paints the cap a dark blue and leaves a cloud for the dusk shader", () => {
    const width = 64;
    const height = 64;
    const pixels = solid(width, height, [40, 70, 110]);
    fillRows(pixels, width, 0, 28, [0, 0, 0, 40]);
    const cloud = 28 * width + 8;
    pixels.set([230, 232, 228, 20], cloud * 4);
    const farCloud = 50 * width + 12;
    pixels.set([236, 236, 236, 255], farCloud * 4);
    const land = 28 * width + 24;
    pixels.set([150, 110, 70, 20], land * 4);
    const grey = 28 * width + 40;
    pixels.set([140, 142, 138, 20], grey * 4);
    const painted = blendPolarNight(
      pixels,
      width,
      height,
      width,
      height,
      90,
      18
    );
    expect(painted).toBeGreaterThan(28 * width * 0.8);
    expect(Array.from(pixels.slice(0, 4))).toEqual([
      POLAR_NIGHT.r,
      POLAR_NIGHT.g,
      POLAR_NIGHT.b,
      255,
    ]);
    expect(POLAR_NIGHT.b).toBeLessThan(50);
    expect(POLAR_NIGHT.g - POLAR_NIGHT.r).toBeLessThan(20);
    const cloudLuma = luma(
      pixels[cloud * 4] ?? 0,
      pixels[cloud * 4 + 1] ?? 0,
      pixels[cloud * 4 + 2] ?? 0
    );
    expect(cloudLuma).toBeGreaterThan(200);
    expect(pixels[cloud * 4 + 3]).toBe(255);
    expect(polarCutNorth.value).toBeLessThan(62);
    expect(polarCutNorth.value).toBeGreaterThan(55);
    const farLuma = luma(
      pixels[farCloud * 4] ?? 0,
      pixels[farCloud * 4 + 1] ?? 0,
      pixels[farCloud * 4 + 2] ?? 0
    );
    expect(farLuma).toBeGreaterThan(200);
    expect(pixels[land * 4] ?? 0).toBeGreaterThan(pixels[land * 4 + 2] ?? 0);
    expect((pixels[grey * 4 + 2] ?? 0) - (pixels[grey * 4] ?? 0)).toBeLessThan(
      12
    );
    expect(pixels[grey * 4] ?? 0).toBeGreaterThan(100);
    const far = 60 * width + 8;
    expect(pixels[far * 4]).toBe(40);
    expect(pixels[far * 4 + 2]).toBe(110);
  });

  it("records the dusk line and leaves the deep cap flat", () => {
    const width = 48;
    const height = 48;
    const pixels = solid(width, height, [40, 70, 110]);
    fillRows(pixels, width, 0, 20, [0, 0, 0, 0]);
    blendPolarNight(pixels, width, height, width, height, 90, 18);
    const edge = 20 * width + 6;
    expect(pixels[edge * 4]).toBe(40);
    expect(pixels[edge * 4 + 2]).toBe(110);
    expect(pixels[edge * 4 + 3]).toBe(255);
    const cut = polarCutNorth.value;
    expect(polarDuskWeight(cut, 230, 232, 228)).toBeGreaterThan(0.9);
    expect(polarDuskWeight(cut - 8, 230, 232, 228)).toBe(0);
    expect(polarDuskWeight((cut + (cut - 8)) / 2, 150, 110, 70)).toBeLessThan(
      0.2
    );
    const deep = 2 * width + 6;
    expect(Array.from(pixels.slice(deep * 4, deep * 4 + 4))).toEqual([
      POLAR_NIGHT.r,
      POLAR_NIGHT.g,
      POLAR_NIGHT.b,
      255,
    ]);
  });

  it("leaves a missed pass in the tropics transparent", () => {
    const width = 32;
    const height = 32;
    const pixels = solid(width, height, [30, 80, 50]);
    fillRows(pixels, width, 12, 20, [0, 0, 0, 255]);
    const before = pixels.slice();
    const painted = blendPolarNight(
      pixels,
      width,
      height,
      width,
      height,
      20,
      -20
    );
    expect(painted).toBe(0);
    expect(Array.from(pixels)).toEqual(Array.from(before));
  });

  it("paints the southern winter cap and ignores padding past the map", () => {
    const width = 32;
    const height = 32;
    const pixels = solid(width, height, [40, 70, 110]);
    fillRows(pixels, width, 24, 32, [0, 0, 0, 0]);
    const painted = blendPolarNight(pixels, width, height, 16, 32, -20, -90);
    expect(painted).toBeGreaterThan(0);
    expect(polarCutSouth.value).toBeLessThan(-40);
    expect(polarCutSouth.value).toBeGreaterThan(-90);
    const cap = 30 * 32 + 4;
    expect(pixels[cap * 4 + 3]).toBe(255);
    expect(pixels[cap * 4 + 2] ?? 0).toBeLessThan(60);
    const padding = 30 * 32 + 24;
    expect(pixels[padding * 4]).toBe(0);
    expect(pixels[padding * 4 + 3]).toBe(0);
  });
});
