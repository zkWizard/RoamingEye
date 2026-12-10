import { describe, expect, it } from "vitest";
import {
  EDGE_GONE,
  EDGE_SOLID,
  buildingEdgeAlpha,
  buildingEdgeRange,
  fragmentSolid,
  loadedHalfMetres,
  tileSpanMetres,
} from "./buildingEdge";

describe("building edge fade", () => {
  it("is solid beside the aim and gone at the flat side of the square", () => {
    const paris = buildingEdgeRange(48.86, 14, 1);
    expect(paris.half).toBeGreaterThan(2200);
    expect(paris.half).toBeLessThan(2700);
    expect(paris.end).toBeLessThan(paris.half);
    expect(buildingEdgeAlpha(0, paris.half)).toBe(1);
    expect(buildingEdgeAlpha(paris.start, paris.half)).toBe(1);
    expect(buildingEdgeAlpha(paris.half, paris.half)).toBe(0);
    expect(
      buildingEdgeAlpha((paris.start + paris.end) / 2, paris.half)
    ).toBeGreaterThan(0.2);
    expect(
      buildingEdgeAlpha((paris.start + paris.end) / 2, paris.half)
    ).toBeLessThan(0.8);
  });

  it("keeps the centre tile inside the solid disc", () => {
    const half = loadedHalfMetres(48.86, 14, 1);
    const tile = tileSpanMetres(48.86, 14);
    const centreCorner = (tile / 2) * Math.SQRT2;
    expect(centreCorner).toBeLessThan(half * EDGE_SOLID);
    expect(EDGE_GONE).toBeLessThan(1);
    expect(EDGE_SOLID).toBeGreaterThan(0.5);
  });

  it("draws the core solid and dissolves only the fringe", () => {
    expect(fragmentSolid(1, 0.1)).toBe(true);
    expect(fragmentSolid(0.995, 0.01)).toBe(true);
    expect(fragmentSolid(0, 0)).toBe(false);
    expect(fragmentSolid(0.4, 0.2)).toBe(true);
    expect(fragmentSolid(0.4, 0.9)).toBe(false);
    expect(fragmentSolid(Number.NaN, 0.2)).toBe(false);
  });

  it("gives a lower latitude a wider square", () => {
    const paris = buildingEdgeRange(48.86, 14, 1);
    const tokyo = buildingEdgeRange(35.68, 14, 1);
    expect(tokyo.half).toBeGreaterThan(paris.half);
  });
});
