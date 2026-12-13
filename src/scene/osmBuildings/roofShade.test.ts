import { describe, expect, it } from "vitest";
import { buildTileGeometry, writeRoofAttribute } from "./buildingExtrude";
import {
  imageryTileUrl,
  isWaterPixel,
  paintRoofShades,
  sampleRoofTint,
  tilePixel,
  type Rgb,
  type RgbaImage,
} from "./roofShade";

function image(
  width: number,
  height: number,
  fill: (x: number, y: number) => [number, number, number]
): RgbaImage {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [r, g, b] = fill(x, y);
      const i = (y * width + x) * 4;
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = 255;
    }
  }
  return { width, height, data };
}

const ring = [
  { lat: 48.856, lon: 2.352 },
  { lat: 48.8564, lon: 2.352 },
  { lat: 48.8564, lon: 2.3526 },
  { lat: 48.856, lon: 2.3526 },
];

describe("roof shade", () => {
  it("builds an Esri tile url with y before x", () => {
    expect(imageryTileUrl(14, 8299, 5636)).toBe(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/14/5636/8299"
    );
  });

  it("maps the tile centre to the middle pixel", () => {
    const pixel = tilePixel(0, 0, 0, 0, 0, 256);
    expect(pixel.x).toBeCloseTo(128, 0);
    expect(pixel.y).toBeCloseTo(128, 0);
  });

  it("keeps blue water out of a roof", () => {
    expect(isWaterPixel(0.2, 0.35, 0.62)).toBe(true);
    expect(isWaterPixel(0.45, 0.43, 0.4)).toBe(false);
    const water = image(256, 256, () => [40, 90, 160]);
    const sample = sampleRoofTint(water, ring, 8299, 5636, 14);
    expect(sample).toEqual({ r: 0, g: 0, b: 0.031 });
  });

  it("averages a grey roof and keeps one dark pixel from taking over", () => {
    const size = 256;
    const at = tilePixel(48.8562, 2.3523, 8299, 5636, 14, size);
    const dx = Math.round(at.x);
    const dy = Math.round(at.y);
    const grey = image(size, size, (x, y) =>
      x === dx && y === dy ? [0, 0, 0] : [120, 118, 112]
    );
    const sample = sampleRoofTint(grey, ring, 8299, 5636, 14);
    expect(sample).not.toBeNull();
    expect(sample!.r).toBeGreaterThan(0.4);
    expect(sample!.r).toBeLessThan(0.55);
    expect(Math.abs(sample!.r - sample!.g)).toBeLessThan(0.05);
  });

  it("does not paint a dark tree line onto the wall", () => {
    const trees = image(256, 256, () => [18, 32, 16]);
    expect(sampleRoofTint(trees, ring, 8299, 5636, 14)).toBeNull();
  });

  it("leaves a dark hole on the plain roof colour", () => {
    const hole = image(256, 256, () => [2, 2, 2]);
    expect(sampleRoofTint(hole, ring, 8299, 5636, 14)).toBeNull();
  });

  it("stores the sample on the footprint and zeros a missing one", () => {
    const grey = image(256, 256, () => [140, 130, 110]);
    const parts: { ring: typeof ring; roof: Rgb | null }[] = [
      { ring, roof: null },
    ];
    paintRoofShades(parts, grey, 8299, 5636, 14);
    expect(parts[0].roof?.r).toBeGreaterThan(0.4);

    const geometry = buildTileGeometry(
      [
        {
          ring,
          extrudeM: 18,
          baseRawM: 30,
          color: { r: 0.6, g: 0.5, b: 0.4 },
          kind: 0,
          seedUnit: 0.2,
          roof: parts[0].roof,
        },
        {
          ring,
          extrudeM: 12,
          baseRawM: 30,
          color: { r: 0.6, g: 0.5, b: 0.4 },
          kind: 1,
          seedUnit: 0.4,
        },
      ],
      48.856,
      2.352
    );
    expect(geometry).not.toBeNull();
    const roof = geometry!.getAttribute("aRoof");
    expect(roof.getX(0)).toBeCloseTo(parts[0].roof!.r, 5);
    expect(roof.getX(roof.count - 1)).toBe(0);

    const late = { r: 0.2, g: 0.3, b: 0.4 };
    writeRoofAttribute(geometry!, [{ roof: null }, { roof: late }]);
    expect(roof.getX(roof.count - 1)).toBeCloseTo(0.2, 5);
    expect(roof.getX(0)).toBeCloseTo(parts[0].roof!.r, 5);
  });
});
