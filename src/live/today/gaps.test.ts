import { describe, expect, it } from "vitest";
import {
  isTrueColorNoData,
  onGlobePixelSize,
  punchTrueColorGaps,
  TRUE_COLOR_NODATA_MAX,
} from "./gaps";

describe("true-colour no-data", () => {
  it("treats the JPEG black mask as empty and keeps dark water", () => {
    expect(isTrueColorNoData(0, 0, 0)).toBe(true);
    expect(isTrueColorNoData(7, 8, TRUE_COLOR_NODATA_MAX)).toBe(true);
    // A dark open-water pixel from the 1 Dec 2026 mid-latitude tile.
    expect(isTrueColorNoData(15, 19, 36)).toBe(false);
    expect(isTrueColorNoData(220, 210, 200)).toBe(false);
  });

  it("clears no-data to transparent and counts only the on-globe part", () => {
    const width = 4;
    const pixels = new Uint8ClampedArray([
      // row 0, on the globe: black, fringe, water, cloud
      0, 0, 0, 255, 8, 9, 10, 255, 15, 19, 36, 255, 240, 240, 240, 255,
      // row 1, past the pole: padding that must not count as a gap
      0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0, 255,
    ]);
    const gaps = punchTrueColorGaps(pixels, width, 4, 1);
    expect(gaps).toBe(2);
    expect(Array.from(pixels)).toEqual([
      0, 0, 0, 0, 8, 9, 10, 0, 15, 19, 36, 255, 240, 240, 240, 255, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    ]);
  });

  it("ignores black padding past the east edge of the map", () => {
    const pixels = new Uint8ClampedArray([
      200, 200, 200, 255, 0, 0, 0, 255, 0, 0, 0, 255,
    ]);
    expect(punchTrueColorGaps(pixels, 3, 1, 1)).toBe(0);
    expect(pixels[3]).toBe(255);
    expect(pixels[7]).toBe(0);
    expect(pixels[11]).toBe(0);
  });
});

describe("on-globe pixel size", () => {
  it("keeps a tile that sits inside the map", () => {
    // Level 2, row 0, col 2: 18°N to 90°N, 36°W to 36°E.
    expect(onGlobePixelSize({ level: 2, row: 0, col: 2 }, 512, 512)).toEqual({
      cols: 512,
      rows: 512,
    });
  });

  it("drops the padding south of the pole", () => {
    // Level 2, row 2: 54°S to 90°S on the globe, then padding to 126°S.
    expect(onGlobePixelSize({ level: 2, row: 2, col: 2 }, 512, 512)).toEqual({
      cols: 512,
      rows: 256,
    });
  });

  it("drops the padding east of 180°", () => {
    // Level 0, col 1: 108°E to 180°E on the globe, then padding to 396°E.
    // The row runs 90°N to 90°S inside a 288° tile.
    expect(onGlobePixelSize({ level: 0, row: 0, col: 1 }, 512, 512)).toEqual({
      cols: 128,
      rows: 320,
    });
  });
});
