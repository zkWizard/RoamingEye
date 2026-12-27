import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  maskOpenOceanWater,
  mercatorTileBounds,
  waterKeepAt,
} from "./waterCoastMask";
import {
  decodeWaterKeepMask,
  packWaterKeepBits,
  writeWaterKeepMaskFile,
  type WaterKeepMask,
} from "./waterKeepMaskCodec";
import {
  decodeWaterKeepMask as decodeMaskFile,
  packWaterKeepBits as packMaskBits,
  readWaterKeepMaskFile,
  unpackWaterKeepMask,
  writeWaterKeepMaskFile as writeMaskFile,
} from "../../scripts/waterKeepMaskCodec";
import { gzipSync, gunzipSync } from "node:zlib";

function maskFromKeep(
  width: number,
  height: number,
  keep: number[]
): WaterKeepMask {
  return {
    width,
    height,
    bits: packWaterKeepBits(width, height, Uint8Array.from(keep)),
  };
}

describe("water keep mask", () => {
  it("keeps the land half and drops the open ocean half", () => {
    const keep = maskFromKeep(4, 2, [0, 0, 1, 1, 0, 0, 1, 1]);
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
      maskFromKeep(4, 2, [0, 0, 1, 1, 0, 0, 1, 1])
    );
    expect(rgba[3]).toBe(0);
    expect(rgba[7]).toBe(0);
    expect(rgba[11]).toBe(255);
    expect(rgba[15]).toBe(255);
  });

  it("reads a flipped texture from the south edge", () => {
    // North half keeps water. South half is open ocean.
    const keep = maskFromKeep(2, 2, [1, 1, 0, 0]);
    const northUp = new Uint8ClampedArray([
      0, 0, 255, 255, 0, 0, 255, 255, 0, 0, 255, 255, 0, 0, 255, 255,
    ]);
    maskOpenOceanWater(
      northUp,
      2,
      2,
      { south: -90, north: 90, west: -180, east: 180 },
      keep
    );
    expect(northUp[3]).toBe(255);
    expect(northUp[7]).toBe(255);
    expect(northUp[11]).toBe(0);
    expect(northUp[15]).toBe(0);

    const southUp = new Uint8ClampedArray([
      0, 0, 255, 255, 0, 0, 255, 255, 0, 0, 255, 255, 0, 0, 255, 255,
    ]);
    maskOpenOceanWater(
      southUp,
      2,
      2,
      { south: -90, north: 90, west: -180, east: 180 },
      keep,
      { southUp: true }
    );
    expect(southUp[3]).toBe(0);
    expect(southUp[7]).toBe(0);
    expect(southUp[11]).toBe(255);
    expect(southUp[15]).toBe(255);
  });

  it("maps a mercator tile row through the projection", () => {
    const bounds = mercatorTileBounds(1, 0, 0);
    expect(bounds).not.toBeNull();
    if (!bounds) return;
    // Keep water at 30 N and north. On this tile the lower row is about
    // 41 N in Mercator and about 21 N if latitude is spaced evenly.
    const rows = 180;
    const keepBytes = new Uint8Array(rows);
    for (let y = 0; y < rows; y++) {
      const lat = 90 - (y + 0.5);
      keepBytes[y] = lat >= 30 ? 1 : 0;
    }
    const keep = maskFromKeep(1, rows, [...keepBytes]);
    const mercator = new Uint8ClampedArray([0, 0, 255, 255, 0, 0, 255, 255]);
    maskOpenOceanWater(mercator, 1, 2, bounds, keep, {
      projection: "mercator",
    });
    const linear = new Uint8ClampedArray([0, 0, 255, 255, 0, 0, 255, 255]);
    maskOpenOceanWater(linear, 1, 2, bounds, keep);
    expect(mercator[7]).toBe(255);
    expect(linear[7]).toBe(0);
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

  it("keeps lakes, bays, deltas, and the Caspian, and drops the open Pacific", async () => {
    const file = new Uint8Array(
      readFileSync(
        new URL("../../public/data/water-keep-mask.bin", import.meta.url)
      )
    );
    const keep = await decodeWaterKeepMask(file);
    expect(keep).not.toBeNull();
    if (!keep) return;
    expect(waterKeepAt(keep, -114.46, 36.14)).toBe(true);
    expect(waterKeepAt(keep, -76.2, 38.0)).toBe(true);
    expect(waterKeepAt(keep, -122.4, 47.6)).toBe(true);
    expect(waterKeepAt(keep, -89.3, 29.2)).toBe(true);
    expect(waterKeepAt(keep, 50.5, 42)).toBe(true);
    expect(waterKeepAt(keep, -140, 20)).toBe(false);
    expect(waterKeepAt(keep, -130, 36)).toBe(false);

    const parsed = readWaterKeepMaskFile(file);
    expect(parsed).not.toBeNull();
    if (!parsed) return;
    const bits = gunzipSync(parsed.payload);
    const fromScript = unpackWaterKeepMask(parsed.width, parsed.height, bits);
    expect(fromScript.width).toBe(keep.width);
    expect(fromScript.height).toBe(keep.height);
    expect(waterKeepAt(fromScript, 50.5, 42)).toBe(true);
  });

  it("round-trips a tiny mask through the shared file layout", async () => {
    const packed = packMaskBits(2, 2, Uint8Array.from([1, 0, 0, 1]));
    const file = writeMaskFile(2, 2, gzipSync(packed));
    const decoded = await decodeMaskFile(file);
    expect(decoded).not.toBeNull();
    if (!decoded) return;
    expect(waterKeepAt(decoded, -90, 45)).toBe(true);
    expect(waterKeepAt(decoded, 90, 45)).toBe(false);
    const again = writeWaterKeepMaskFile(2, 2, gzipSync(packed));
    expect(Array.from(again)).toEqual(Array.from(file));
  });
});
