import { describe, expect, it } from "vitest";
import {
  baseRawMetres,
  ensureCounterClockwise,
  extrudeMetres,
  rawGroundMetres,
  ringCrossSum,
} from "./buildingPlacement";

describe("rawGroundMetres", () => {
  it("undoes the height scale the terrain sampler already applied", () => {
    expect(rawGroundMetres(30, 1.5)).toBeCloseTo(20, 5);
    expect(rawGroundMetres(12, 1)).toBe(12);
  });

  it("waits when the elevation tile has not loaded", () => {
    expect(rawGroundMetres(null, 1.5)).toBeNull();
    expect(rawGroundMetres(undefined, 1.5)).toBeNull();
    expect(rawGroundMetres(10, 0)).toBeNull();
  });
});

describe("baseRawMetres", () => {
  it("adds the part min height on the unscaled ground", () => {
    expect(baseRawMetres(18, 6)).toBe(24);
    expect(baseRawMetres(18, 0)).toBe(18);
  });
});

describe("extrudeMetres", () => {
  it("uses the thickness between the roof and the min height", () => {
    expect(extrudeMetres(90, 75)).toBe(15);
    expect(extrudeMetres(12, 0)).toBe(12);
    expect(extrudeMetres(4, 4)).toBe(0);
  });
});

describe("ensureCounterClockwise", () => {
  it("reverses a clockwise ring and leaves a counter-clockwise one", () => {
    const cw = [
      { east: 0, north: 0 },
      { east: 0, north: 10 },
      { east: 10, north: 0 },
    ];
    expect(ringCrossSum(cw)).toBeLessThan(0);
    const flipped = ensureCounterClockwise(cw);
    expect(ringCrossSum(flipped)).toBeGreaterThan(0);
    const again = ensureCounterClockwise(flipped);
    expect(again).toBe(flipped);
  });
});
