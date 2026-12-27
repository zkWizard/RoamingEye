import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import {
  maskOpenOceanWater,
  mercatorTileBounds,
  waterKeepAt,
  type WaterKeepMask,
} from "./waterCoastMask";

const require = createRequire(import.meta.url);
const { PNG } = require("pngjs") as {
  PNG: {
    sync: {
      read: (buf: Buffer) => { width: number; height: number; data: Buffer };
    };
  };
};

function mask(): WaterKeepMask {
  // 4 by 2. Left half is open ocean, right half may keep water.
  return {
    width: 4,
    height: 2,
    keep: Uint8Array.from([0, 0, 255, 255, 0, 0, 255, 255]),
  };
}

describe("water keep mask", () => {
  it("keeps the land half and drops the open ocean half", () => {
    const keep = mask();
    expect(waterKeepAt(keep, -90, 10)).toBe(false);
    expect(waterKeepAt(keep, 90, 10)).toBe(true);
  });

  it("clears open-ocean water and leaves coastal water painted", () => {
    const rgba = new Uint8ClampedArray([
      0, 0, 255, 255, 0, 0, 255, 255, 0, 0, 255, 255, 0, 0, 255, 255,
    ]);
    maskOpenOceanWater(
      rgba,
      4,
      1,
      { south: 0, north: 10, west: -180, east: 180 },
      mask()
    );
    expect(rgba[3]).toBe(0);
    expect(rgba[7]).toBe(0);
    expect(rgba[11]).toBe(255);
    expect(rgba[15]).toBe(255);
  });

  it("leaves the picture alone when the mask is missing", () => {
    const rgba = new Uint8ClampedArray([0, 0, 255, 255]);
    maskOpenOceanWater(
      rgba,
      1,
      1,
      { south: 0, north: 1, west: 0, east: 1 },
      null
    );
    expect(rgba[3]).toBe(255);
  });

  it("reads a web mercator tile back to latitude bounds", () => {
    const bounds = mercatorTileBounds(1, 0, 0);
    expect(bounds?.west).toBe(-180);
    expect(bounds?.east).toBe(0);
    expect(bounds?.north).toBeGreaterThan(80);
    expect(bounds?.south).toBeCloseTo(0, 5);
  });

  it("keeps lakes, bays, and deltas, and drops the open Pacific", () => {
    const png = PNG.sync.read(
      readFileSync(
        new URL("../../public/data/water-keep-mask.png", import.meta.url)
      )
    );
    const keep: WaterKeepMask = {
      width: png.width,
      height: png.height,
      keep: Uint8Array.from({ length: png.width * png.height }, (_, i) => {
        return png.data[i * 4] ?? 0;
      }),
    };
    expect(waterKeepAt(keep, -114.46, 36.14)).toBe(true);
    expect(waterKeepAt(keep, -76.2, 38.0)).toBe(true);
    expect(waterKeepAt(keep, -122.4, 47.6)).toBe(true);
    expect(waterKeepAt(keep, -89.3, 29.2)).toBe(true);
    expect(waterKeepAt(keep, -140, 20)).toBe(false);
    expect(waterKeepAt(keep, -130, 36)).toBe(false);
  });
});
