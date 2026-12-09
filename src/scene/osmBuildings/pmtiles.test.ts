import { describe, expect, it } from "vitest";
import {
  decodeDirectory,
  findEntry,
  maybeDecompress,
  readHeader,
  zxyToTileId,
} from "./pmtiles";

describe("zxyToTileId", () => {
  it("matches the PMTiles v3 examples", () => {
    expect(zxyToTileId(0, 0, 0)).toBe(0);
    expect(zxyToTileId(1, 0, 0)).toBe(1);
    expect(zxyToTileId(1, 0, 1)).toBe(2);
    expect(zxyToTileId(1, 1, 1)).toBe(3);
    expect(zxyToTileId(1, 1, 0)).toBe(4);
    expect(zxyToTileId(12, 3423, 1763)).toBe(19078479);
  });
});

function writeVarint(value: number): number[] {
  const out: number[] = [];
  let n = value;
  while (n > 127) {
    out.push((n & 0x7f) | 0x80);
    n = Math.floor(n / 128);
  }
  out.push(n);
  return out;
}

describe("decodeDirectory", () => {
  it("reads delta ids and a contiguous offset", () => {
    const bytes = [
      ...writeVarint(2),
      ...writeVarint(5),
      ...writeVarint(4),
      ...writeVarint(1),
      ...writeVarint(0),
      ...writeVarint(10),
      ...writeVarint(4),
      ...writeVarint(1),
      ...writeVarint(0),
    ];
    expect(decodeDirectory(Uint8Array.from(bytes))).toEqual([
      { tileId: 5, runLength: 1, length: 10, offset: 0 },
      { tileId: 9, runLength: 0, length: 4, offset: 10 },
    ]);
  });

  it("finds the run that covers a tile", () => {
    const entries = decodeDirectory(
      Uint8Array.from([
        ...writeVarint(1),
        ...writeVarint(5),
        ...writeVarint(3),
        ...writeVarint(8),
        ...writeVarint(1),
      ])
    );
    expect(findEntry(entries, 6)?.tileId).toBe(5);
    expect(findEntry(entries, 8)).toBeNull();
    expect(findEntry(entries, 4)).toBeNull();
  });
});

describe("readHeader", () => {
  it("rejects a buffer that is not an archive", () => {
    expect(() => readHeader(new Uint8Array(16))).toThrow(/Short/);
  });
});

describe("maybeDecompress", () => {
  it("returns plain bytes when the archive says they are uncompressed", async () => {
    const bytes = Uint8Array.from([1, 2, 3, 4]);
    const out = await maybeDecompress(bytes, 1);
    expect(Array.from(out)).toEqual([1, 2, 3, 4]);
  });
});
