import { describe, expect, it } from "vitest";
import {
  SEA_FEATHER_PX,
  featherSeaEdge,
  isOpenSeaPixel,
  northBitmapRow,
  type SeaTileEdge,
} from "./seaTileFeather";

const SEA: [number, number, number] = [20, 70, 100];
const SEA_DARK: [number, number, number] = [8, 40, 70];
const LAND: [number, number, number] = [40, 90, 30];

function tile(
  width: number,
  height: number,
  fill: (x: number, y: number) => [number, number, number]
): Uint8ClampedArray {
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const rgb = fill(x, y);
      const o = (y * width + x) * 4;
      pixels[o] = rgb[0];
      pixels[o + 1] = rgb[1];
      pixels[o + 2] = rgb[2];
      pixels[o + 3] = 255;
    }
  }
  return pixels;
}

function at(
  pixels: Uint8ClampedArray,
  width: number,
  x: number,
  y: number
): [number, number, number] {
  const o = (y * width + x) * 4;
  return [pixels[o] ?? 0, pixels[o + 1] ?? 0, pixels[o + 2] ?? 0];
}

function edge(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  side: "west" | "east"
): SeaTileEdge {
  return {
    pixels,
    width,
    height,
    edge: side === "west" ? 0 : width - 1,
    step: side === "west" ? 1 : -1,
    axis: "x",
  };
}

describe("isOpenSeaPixel", () => {
  it("accepts Esri ocean and rejects land", () => {
    expect(isOpenSeaPixel(20, 70, 100)).toBe(true);
    expect(isOpenSeaPixel(9, 66, 85)).toBe(true);
    expect(isOpenSeaPixel(40, 90, 30)).toBe(false);
    expect(isOpenSeaPixel(220, 220, 230)).toBe(false);
    expect(isOpenSeaPixel(20, 70, 100, 0)).toBe(false);
  });
});

describe("featherSeaEdge", () => {
  const width = 160;
  const height = 8;
  it("pulls the shared sea column closer and leaves the interior", () => {
    const west = tile(width, height, () => SEA_DARK);
    const east = tile(width, height, () => SEA);
    const westOut = new Uint8ClampedArray(west);
    const eastOut = new Uint8ClampedArray(east);
    featherSeaEdge(
      west,
      westOut,
      edge(east, width, height, "west"),
      width - 1,
      -1,
      "x",
      width,
      height
    );
    featherSeaEdge(
      east,
      eastOut,
      edge(west, width, height, "east"),
      0,
      1,
      "x",
      width,
      height
    );
    const y = 3;
    expect(at(westOut, width, width - 1 - SEA_FEATHER_PX, y)).toEqual(SEA_DARK);
    expect(at(eastOut, width, SEA_FEATHER_PX, y)).toEqual(SEA);
    const raw = Math.abs(SEA[2] - SEA_DARK[2]);
    const joined = Math.abs(
      (at(westOut, width, width - 1, y)[2] ?? 0) -
        (at(eastOut, width, 0, y)[2] ?? 0)
    );
    expect(joined).toBeLessThan(raw);
    expect(joined).toBeGreaterThan(0);
    let steepest = 0;
    for (let k = 0; k < SEA_FEATHER_PX; k += 1) {
      const here = at(westOut, width, width - 1 - k, y)[2] ?? 0;
      const next = at(westOut, width, width - 2 - k, y)[2] ?? 0;
      steepest = Math.max(steepest, Math.abs(here - next));
    }
    expect(steepest).toBeLessThan(raw / 4);
  });

  it("pulls a bright band beside a matched edge back to the body colour", () => {
    const bright: [number, number, number] = [40, 110, 150];
    const west = tile(width, height, (x) => {
      const fromEdge = width - 1 - x;
      return fromEdge >= 2 && fromEdge <= 10 ? bright : SEA;
    });
    const east = tile(width, height, () => SEA);
    const westOut = new Uint8ClampedArray(west);
    featherSeaEdge(
      west,
      westOut,
      edge(east, width, height, "west"),
      width - 1,
      -1,
      "x",
      width,
      height
    );
    const y = 3;
    expect(at(westOut, width, width - 1, y)).toEqual(SEA);
    const band = at(westOut, width, width - 1 - 4, y)[2] ?? 0;
    expect(band).toBeLessThan(bright[2]);
    expect(band).toBeGreaterThan(bright[2] - 6);
  });

  it("does not paint a matched edge with the colour inland of the join", () => {
    const bright: [number, number, number] = [40, 110, 150];
    const west = tile(width, height, (x) => {
      const fromEdge = width - 1 - x;
      return fromEdge >= 8 ? bright : SEA;
    });
    const east = tile(width, height, () => SEA);
    const westOut = new Uint8ClampedArray(west);
    featherSeaEdge(
      west,
      westOut,
      edge(east, width, height, "west"),
      width - 1,
      -1,
      "x",
      width,
      height
    );
    const y = 3;
    expect(at(westOut, width, width - 1, y)).toEqual(SEA);
    const inland = at(westOut, width, width - 1 - 8, y)[2] ?? 0;
    expect(inland).toBeLessThan(bright[2]);
    expect(inland).toBeGreaterThan(bright[2] - 6);
  });

  it("leaves a land row on the join untouched", () => {
    const west = tile(width, height, (_x, y) => (y === 2 ? LAND : SEA_DARK));
    const east = tile(width, height, (_x, y) => (y === 2 ? LAND : SEA));
    const westOut = new Uint8ClampedArray(west);
    featherSeaEdge(
      west,
      westOut,
      edge(east, width, height, "west"),
      width - 1,
      -1,
      "x",
      width,
      height
    );
    expect(at(westOut, width, width - 1, 2)).toEqual(LAND);
    expect(at(westOut, width, width - 1, 0)).not.toEqual(SEA_DARK);
  });

  it("skips a sea edge that already matches", () => {
    const west = tile(width, height, () => SEA);
    const east = tile(width, height, () => SEA);
    const westOut = new Uint8ClampedArray(west);
    featherSeaEdge(
      west,
      westOut,
      edge(east, width, height, "west"),
      width - 1,
      -1,
      "x",
      width,
      height
    );
    expect(at(westOut, width, width - 1, 1)).toEqual(SEA);
  });

  it("feathers a horizontal sea join the same way", () => {
    const tall = 160;
    const south = tile(width, tall, () => SEA_DARK);
    const north = tile(width, tall, () => SEA);
    const southOut = new Uint8ClampedArray(south);
    const northOut = new Uint8ClampedArray(north);
    featherSeaEdge(
      south,
      southOut,
      {
        pixels: north,
        width,
        height: tall,
        edge: tall - 1,
        step: -1,
        axis: "y",
      },
      0,
      1,
      "y",
      width,
      tall
    );
    featherSeaEdge(
      north,
      northOut,
      {
        pixels: south,
        width,
        height: tall,
        edge: 0,
        step: 1,
        axis: "y",
      },
      northBitmapRow(tall),
      -1,
      "y",
      width,
      tall
    );
    const x = 12;
    const raw = Math.abs(SEA[2] - SEA_DARK[2]);
    const joined = Math.abs(
      (at(southOut, width, x, 0)[2] ?? 0) -
        (at(northOut, width, x, tall - 1)[2] ?? 0)
    );
    expect(joined).toBeLessThan(raw);
    expect(at(southOut, width, x, SEA_FEATHER_PX)).toEqual(SEA_DARK);
  });
});
