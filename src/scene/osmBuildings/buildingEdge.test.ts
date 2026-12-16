import { describe, expect, it } from "vitest";
import {
  EDGE_GONE,
  EDGE_SOLID,
  buildingEdgeAlpha,
  buildingEdgeRange,
  footprintKept,
  loadedHalfMetres,
  tileSpanMetres,
} from "./buildingEdge";

describe("building edge fade", () => {
  it("is solid beside the aim and thins only past the loaded square", () => {
    const paris = buildingEdgeRange(48.86, 14, 1);
    expect(paris.half).toBeGreaterThan(2200);
    expect(paris.half).toBeLessThan(2700);
    expect(paris.start).toBeGreaterThan(paris.half * 0.9);
    expect(paris.end).toBeGreaterThan(paris.half);
    expect(buildingEdgeAlpha(0, paris.half)).toBe(1);
    expect(buildingEdgeAlpha(paris.half, paris.half)).toBe(1);
    expect(buildingEdgeAlpha(paris.end, paris.half)).toBe(0);
    expect(
      buildingEdgeAlpha((paris.start + paris.end) / 2, paris.half)
    ).toBeGreaterThan(0.2);
    expect(
      buildingEdgeAlpha((paris.start + paris.end) / 2, paris.half)
    ).toBeLessThan(0.8);
  });

  it("keeps every loaded tile, including the corner tile", () => {
    const half = loadedHalfMetres(48.86, 14, 2);
    const tile = tileSpanMetres(48.86, 14);
    const centreCorner = (tile / 2) * Math.SQRT2;
    const cornerTile = 2 * tile * Math.SQRT2;
    expect(centreCorner).toBeLessThan(half * EDGE_SOLID);
    expect(cornerTile).toBeLessThan(half * EDGE_SOLID);
    expect(EDGE_SOLID).toBeGreaterThan(1);
    expect(EDGE_GONE).toBeGreaterThan(EDGE_SOLID);
    expect(buildingEdgeAlpha(cornerTile, half)).toBe(1);
    expect(buildingEdgeAlpha(half * Math.SQRT2, half)).toBeLessThan(0.2);
  });

  it("keeps the neighbourhood solid and fades only the outer rim", () => {
    const wide = buildingEdgeRange(48.86, 14, 2);
    const old = buildingEdgeRange(48.86, 14, 1);
    const tile = tileSpanMetres(48.86, 14);
    const centre = (tile / 2) * Math.SQRT2;
    expect(wide.half).toBeGreaterThan(old.half * 1.5);
    expect(wide.end - wide.start).toBeGreaterThan(wide.half * 0.2);
    expect(buildingEdgeAlpha(centre, wide.half)).toBe(1);
    expect(buildingEdgeAlpha(wide.half, wide.half)).toBe(1);
    expect(buildingEdgeAlpha(wide.half * 0.5, wide.half)).toBe(1);
  });

  it("drops whole footprints on the rim and keeps the core solid", () => {
    expect(footprintKept(1, 0.9)).toBe(true);
    expect(footprintKept(0.995, 0.99)).toBe(true);
    expect(footprintKept(0, 0.1)).toBe(false);
    expect(footprintKept(0.01, 0)).toBe(false);
    expect(footprintKept(0.4, 0.2)).toBe(true);
    expect(footprintKept(0.4, 0.9)).toBe(false);
    expect(footprintKept(Number.NaN, 0.2)).toBe(false);
  });

  it("gives a lower latitude a wider square", () => {
    const paris = buildingEdgeRange(48.86, 14, 1);
    const tokyo = buildingEdgeRange(35.68, 14, 1);
    expect(tokyo.half).toBeGreaterThan(paris.half);
  });
});
