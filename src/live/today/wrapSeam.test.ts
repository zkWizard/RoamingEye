import { describe, expect, it } from "vitest";
import {
  WRAP_FEATHER_PX,
  WRAP_FRINGE_PX,
  applyDatelineBlend,
  blendDatelineStrips,
  copySeamColumns,
  datelineFeatherPx,
  datelineSide,
  oppositeDatelineColumn,
  sealOverhangPadding,
  wrapFeatherFor,
} from "./wrapSeam";

function strip(
  rows: number,
  feather: number,
  fill: (i: number, y: number) => [number, number, number, number]
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(feather * rows * 4);
  for (let y = 0; y < rows; y += 1) {
    for (let i = 0; i < feather; i += 1) {
      out.set(fill(i, y), (y * feather + i) * 4);
    }
  }
  return out;
}

function pixel(
  pixels: Uint8ClampedArray,
  width: number,
  x: number,
  y: number
): number[] {
  const i = (y * width + x) * 4;
  return [pixels[i]!, pixels[i + 1]!, pixels[i + 2]!, pixels[i + 3]!];
}

describe("dateline side", () => {
  it("names the two tiles that meet at 180 degrees", () => {
    expect(datelineSide({ level: 2, row: 0, col: 0 })).toBe("west");
    expect(datelineSide({ level: 2, row: 0, col: 4 })).toBe("east");
    expect(datelineSide({ level: 2, row: 1, col: 2 })).toBeNull();
    expect(oppositeDatelineColumn({ level: 2, row: 0, col: 0 })).toBe(4);
    expect(oppositeDatelineColumn({ level: 2, row: 0, col: 4 })).toBe(0);
    expect(wrapFeatherFor(512)).toBe(WRAP_FEATHER_PX);
    expect(wrapFeatherFor(8)).toBe(2);
    // A fine tile eases across the same angle with more columns.
    expect(datelineFeatherPx(4, 512)).toBeGreaterThan(120);
    expect(datelineFeatherPx(4, 512)).toBeLessThanOrEqual(256);
    expect(datelineFeatherPx(0, 512)).toBeLessThanOrEqual(16);
  });
});

describe("antimeridian blend", () => {
  const feather = 6;
  const rows = 2;

  it("replaces the dark cut with the inland colour and matches both sides", () => {
    const west = strip(rows, feather, (i) =>
      i < WRAP_FRINGE_PX ? [18, 16, 14, 255] : [200, 210, 220, 255]
    );
    const east = strip(rows, feather, (i) =>
      i < WRAP_FRINGE_PX ? [24, 22, 20, 255] : [160, 170, 180, 255]
    );
    const blended = blendDatelineStrips(west, east, rows, feather);
    expect(Array.from(blended.west.slice(0, 4))).toEqual(
      Array.from(blended.east.slice(0, 4))
    );
    expect(blended.west[0]).toBe(180);
    expect(blended.west[1]).toBe(190);
    expect(blended.west[2]).toBe(200);
    // The inner end of the feather stays the original pixel.
    const inner = (feather - 1) * 4;
    expect(blended.west[inner]).toBe(200);
    expect(blended.east[inner]).toBe(160);
    expect(blended.west[0]).toBeGreaterThan(18);
  });

  it("leaves a row alone when both sides are still empty", () => {
    const west = strip(1, feather, () => [0, 0, 0, 0]);
    const east = strip(1, feather, () => [0, 0, 0, 0]);
    const blended = blendDatelineStrips(west, east, 1, feather);
    expect(Array.from(blended.west)).toEqual(Array.from(west));
    expect(Array.from(blended.east)).toEqual(Array.from(east));
  });

  it("eases a brightness step without painting a white stripe", () => {
    const wide = 32;
    const west = strip(1, wide, (i) =>
      i < WRAP_FRINGE_PX ? [12, 12, 12, 255] : [210, 214, 218, 255]
    );
    const east = strip(1, wide, (i) => {
      if (i < WRAP_FRINGE_PX) return [8, 8, 8, 255];
      if (i === 3) return [250, 250, 250, 255];
      return [150, 156, 162, 255];
    });
    const blended = blendDatelineStrips(west, east, 1, wide);
    expect(Array.from(blended.west.slice(0, 4))).toEqual(
      Array.from(blended.east.slice(0, 4))
    );
    // Just inland of the cut, each side moves toward the other and stays
    // well short of white. A hot pixel must not wash the row.
    const near = 4 * 4;
    expect(blended.west[near]).toBeGreaterThan(170);
    expect(blended.west[near]).toBeLessThan(220);
    expect(blended.east[near]).toBeGreaterThan(150);
    expect(blended.east[near]).toBeLessThan(210);
    const inner = (wide - 1) * 4;
    expect(blended.west[inner]).toBe(210);
    expect(blended.east[inner]).toBe(150);
  });

  it("fills an empty date-line edge from the painted side", () => {
    const west = strip(1, feather, () => [0, 0, 0, 0]);
    const east = strip(1, feather, (i) =>
      i < WRAP_FRINGE_PX ? [4, 4, 4, 255] : [180, 190, 200, 255]
    );
    const blended = blendDatelineStrips(west, east, 1, feather);
    // The hole takes the inland colour, and both meridians match.
    expect(Array.from(blended.west.slice(0, 4))).toEqual([180, 190, 200, 255]);
    expect(Array.from(blended.east.slice(0, 4))).toEqual(
      Array.from(blended.west.slice(0, 4))
    );
    // Inland of the painted side stays that side's own pixel.
    const inner = (feather - 1) * 4;
    expect(blended.east[inner]).toBe(180);
    expect(blended.west[inner]).toBe(180);
  });

  it("writes only the feather and keeps the winter fill inland", () => {
    const width = 24;
    const height = 4;
    const cols = 20;
    const rows = 4;
    const pixels = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < pixels.length; i += 4) {
      pixels[i] = 40;
      pixels[i + 1] = 70;
      pixels[i + 2] = 110;
      pixels[i + 3] = 255;
    }
    // Ice filled into the cap, including the dateline column.
    pixels.set([230, 232, 228, 255], 0);
    const own = copySeamColumns(pixels, width, height, "west", cols, rows, 4);
    const other = strip(rows, 4, () => [220, 224, 226, 255]);
    applyDatelineBlend(
      pixels,
      width,
      height,
      "west",
      cols,
      rows,
      own,
      other,
      4
    );
    expect(pixel(pixels, width, 0, 0).slice(0, 3)).not.toEqual([40, 70, 110]);
    expect(pixel(pixels, width, 0, 0)).toEqual(pixelFromOtherMeet());
    // Inland of the feather the filled ice colour is unchanged.
    expect(pixel(pixels, width, 8, 1)).toEqual([40, 70, 110, 255]);
  });
});

function pixelFromOtherMeet(): number[] {
  // Index 2 of the west strip is the solid fill (40, 70, 110) because only
  // column 0 was overwritten before the copy. The east reference is the
  // inland strip colour. The seam is their average.
  return [130, 147, 168, 255];
}

describe("overhang seal", () => {
  it("copies the antimeridian colour into the empty padding", () => {
    const width = 6;
    const height = 2;
    const pixels = new Uint8ClampedArray([
      10, 20, 30, 255, 200, 210, 220, 255, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 12, 14, 16, 255, 180, 170, 160, 255, 0, 0, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0,
    ]);
    sealOverhangPadding(pixels, width, height, 2, 2);
    expect(pixel(pixels, width, 1, 0)).toEqual([200, 210, 220, 255]);
    expect(pixel(pixels, width, 2, 0)).toEqual([200, 210, 220, 255]);
    expect(pixel(pixels, width, 3, 0)).toEqual([200, 210, 220, 255]);
    // Farther padding stays empty. The on-globe pixel is unchanged.
    expect(pixel(pixels, width, 4, 0)).toEqual([0, 0, 0, 0]);
    expect(pixel(pixels, width, 0, 0)).toEqual([10, 20, 30, 255]);
  });
});
