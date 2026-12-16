import { describe, expect, it } from "vitest";
import {
  ROOF_DETAIL_STEPS,
  roofBoxFromClip,
  roofChildTiles,
  roofMapUv,
} from "./roofProject";

describe("roof picture projection", () => {
  it("covers a building tile with the next zoom, north-west first", () => {
    expect(ROOF_DETAIL_STEPS).toBe(1);
    const tiles = roofChildTiles(14, 8299, 5636);
    expect(tiles).toEqual([
      { z: 15, x: 16598, y: 11272 },
      { z: 15, x: 16599, y: 11272 },
      { z: 15, x: 16598, y: 11273 },
      { z: 15, x: 16599, y: 11273 },
    ]);
  });

  it("maps the tile corners onto the picture", () => {
    const box = roofBoxFromClip({
      minE: -1000,
      maxE: 1000,
      minN: -800,
      maxN: 800,
    });
    expect(roofMapUv(-1000, -800, box)).toEqual({ u: 0, v: 0 });
    expect(roofMapUv(1000, 800, box)).toEqual({ u: 1, v: 1 });
    expect(roofMapUv(0, 0, box)).toEqual({ u: 0.5, v: 0.5 });
    const west = roofMapUv(-1000, 0, box);
    expect(west.u).toBe(0);
    expect(west.v).toBeCloseTo(0.5);
  });

  it("keeps a zero span from dividing", () => {
    expect(roofMapUv(10, 10, { minE: 0, minN: 0, spanE: 0, spanN: 0 })).toEqual(
      {
        u: 0,
        v: 0,
      }
    );
  });
});
