import { describe, expect, it } from "vitest";
import { calmTrueColor, GLARE_MIN_PIXELS } from "./glint";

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

describe("sun glint blend", () => {
  it("mixes a pale streak into yesterday's open water", () => {
    const today = solid(4, 2, [130, 132, 140]);
    const prior = solid(4, 2, [20, 40, 70]);
    const { filled } = calmTrueColor(today, prior, 4, 2, 4, 2);
    expect(filled).toBe(8);
    expect(today[0]).toBeGreaterThan(20);
    expect(today[0]).toBeLessThan(50);
    expect(today[2]).toBeGreaterThan(today[0]);
    expect(luma(today[0], today[1] ?? 0, today[2] ?? 0)).toBeLessThan(70);
  });

  it("leaves a bright cloud and coloured land alone", () => {
    const today = solid(4, 2, [230, 230, 230]);
    today.set([180, 100, 60, 255], 4);
    const prior = solid(4, 2, [20, 40, 70]);
    const before = today.slice();
    const { filled } = calmTrueColor(today, prior, 4, 2, 4, 2);
    expect(filled).toBe(0);
    expect(Array.from(today)).toEqual(Array.from(before));
  });

  it("does not paint the black padding past the map edge", () => {
    const today = solid(4, 1, [130, 132, 140]);
    const prior = solid(4, 1, [20, 40, 70]);
    calmTrueColor(today, prior, 4, 1, 2, 1);
    expect(today[0]).toBeLessThan(50);
    expect(today[8]).toBe(130);
    expect(today[12]).toBe(130);
  });

  it("keeps empty ground empty when yesterday has no picture there", () => {
    const today = solid(4, 2, [0, 0, 0]);
    const prior = solid(4, 2, [20, 40, 70]);
    const { filled } = calmTrueColor(today, prior, 4, 2, 4, 2);
    expect(filled).toBe(0);
    expect(today[0]).toBe(0);
  });

  it("fills a pale streak even when yesterday's water is hazy", () => {
    const today = solid(4, 2, [150, 152, 158]);
    const prior = solid(4, 2, [70, 78, 92]);
    const { filled } = calmTrueColor(today, prior, 4, 2, 4, 2);
    expect(filled).toBe(8);
    expect(luma(today[0], today[1] ?? 0, today[2] ?? 0)).toBeLessThan(100);
  });

  it("asks for a caption only after the glare is big enough to see", () => {
    expect(GLARE_MIN_PIXELS).toBeGreaterThan(100);
  });
});

describe("pass brightness and grey wash", () => {
  it("darkens a pale pass the same way at the tile edge", () => {
    const width = 80;
    const height = 24;
    const today = solid(width, height, [30, 40, 50]);
    const prior = solid(width, height, [20, 40, 70]);
    for (let y = 0; y < height; y += 1) {
      for (let x = 40; x < width; x += 1) {
        today.set([140, 142, 150, 255], (y * width + x) * 4);
      }
    }
    calmTrueColor(today, prior, width, height, width, height);
    const dark = luma(today[0] ?? 0, today[1] ?? 0, today[2] ?? 0);
    const inland = luma(today[200] ?? 0, today[201] ?? 0, today[202] ?? 0);
    const edgeIndex = (width - 1) * 4;
    const edge = luma(
      today[edgeIndex] ?? 0,
      today[edgeIndex + 1] ?? 0,
      today[edgeIndex + 2] ?? 0
    );
    expect(dark).toBeGreaterThan(30);
    expect(dark).toBeLessThan(55);
    expect(inland).toBeLessThan(90);
    expect(Math.abs(edge - inland)).toBeLessThan(2);
  });

  it("darkens a blue-grey veil and leaves dark water", () => {
    const veil = solid(4, 2, [99, 100, 105]);
    calmTrueColor(veil, null, 4, 2, 4, 2);
    expect(luma(veil[0] ?? 0, veil[1] ?? 0, veil[2] ?? 0)).toBeLessThan(70);
    const water = solid(4, 2, [30, 40, 50]);
    const before = water.slice();
    calmTrueColor(water, null, 4, 2, 4, 2);
    expect(Array.from(water)).toEqual(Array.from(before));
  });

  it("pulls a grey wash down and leaves snow white", () => {
    const grey = solid(8, 8, [160, 168, 172]);
    const before = luma(160, 168, 172);
    calmTrueColor(grey, null, 8, 8, 8, 8);
    const after = luma(grey[0] ?? 0, grey[1] ?? 0, grey[2] ?? 0);
    expect(after).toBeLessThan(before - 15);
    expect(after).toBeGreaterThan(90);

    const snow = solid(8, 8, [240, 240, 240]);
    calmTrueColor(snow, null, 8, 8, 8, 8);
    expect(snow[0]).toBe(240);
  });

  it("paints grey-blue water when yesterday has no picture", () => {
    const today = solid(4, 2, [64, 68, 77]);
    calmTrueColor(today, null, 4, 2, 4, 2);
    expect(luma(today[0] ?? 0, today[1] ?? 0, today[2] ?? 0)).toBeLessThan(40);
    expect((today[2] ?? 0) - (today[0] ?? 0)).toBeGreaterThan(12);
  });

  it("paints grey-blue water when yesterday was only a bright haze", () => {
    const today = solid(4, 2, [64, 68, 77]);
    const prior = solid(4, 2, [120, 124, 140]);
    calmTrueColor(today, prior, 4, 2, 4, 2);
    expect(luma(today[0] ?? 0, today[1] ?? 0, today[2] ?? 0)).toBeLessThan(40);
    expect((today[2] ?? 0) - (today[0] ?? 0)).toBeGreaterThan(12);
  });

  it("does not turn flat grey land blue", () => {
    const land = solid(4, 2, [138, 137, 142]);
    const prior = solid(4, 2, [140, 138, 144]);
    calmTrueColor(land, prior, 4, 2, 4, 2);
    expect((land[2] ?? 0) - (land[0] ?? 0)).toBeLessThan(12);
    expect(land[0] ?? 0).toBeGreaterThan(80);
  });

  it("paints flat grey water a deep navy and leaves cloud and land", () => {
    const murk = solid(4, 2, [90, 92, 100]);
    const prior = solid(4, 2, [70, 74, 86]);
    calmTrueColor(murk, prior, 4, 2, 4, 2);
    const tone = luma(murk[0] ?? 0, murk[1] ?? 0, murk[2] ?? 0);
    expect(tone).toBeLessThan(40);
    expect((murk[2] ?? 0) - (murk[0] ?? 0)).toBeGreaterThan(15);
    expect(murk[1] ?? 0).toBeGreaterThan(murk[0] ?? 0);

    const cloud = solid(4, 2, [220, 222, 226]);
    const land = solid(4, 2, [150, 110, 70]);
    land.set([40, 90, 35, 255], 4);
    const cloudBefore = cloud.slice();
    const landBefore = land.slice();
    calmTrueColor(cloud, prior, 4, 2, 4, 2);
    calmTrueColor(land, prior, 4, 2, 4, 2);
    expect(Array.from(cloud)).toEqual(Array.from(cloudBefore));
    expect(Array.from(land)).toEqual(Array.from(landBefore));
  });

  it("paints a grey streak the same colour at the tile edge", () => {
    const width = 48;
    const today = solid(width, 8, [110, 112, 120]);
    const prior = solid(width, 8, [64, 68, 78]);
    calmTrueColor(today, prior, width, 8, width, 8);
    const mid = luma(today[16] ?? 0, today[17] ?? 0, today[18] ?? 0);
    const edgeIndex = (width - 1) * 4;
    const edge = luma(
      today[edgeIndex] ?? 0,
      today[edgeIndex + 1] ?? 0,
      today[edgeIndex + 2] ?? 0
    );
    expect(mid).toBeLessThan(40);
    expect((today[2] ?? 0) - (today[0] ?? 0)).toBeGreaterThan(12);
    expect(Math.abs(edge - mid)).toBeLessThan(2);
  });

  it("leaves water that is already deep blue", () => {
    const water = solid(4, 2, [18, 34, 62]);
    const prior = solid(4, 2, [20, 40, 70]);
    const before = water.slice();
    calmTrueColor(water, prior, 4, 2, 4, 2);
    expect(Array.from(water)).toEqual(Array.from(before));
  });

  it("leaves a flat picture flat", () => {
    const pixels = solid(32, 16, [30, 40, 50]);
    const before = pixels.slice();
    const { filled } = calmTrueColor(pixels, null, 32, 16, 32, 16);
    expect(filled).toBe(0);
    expect(Array.from(pixels)).toEqual(Array.from(before));
  });
});
