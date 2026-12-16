import { describe, expect, it } from "vitest";
import {
  CANYON_GROUND,
  CROWN_SHADE,
  HAZE_END,
  HAZE_START,
  HAZE_TAKE,
  WATER_ROOF,
  canyonShade,
  cityLightGlsl,
  horizonHaze,
  horizonTint,
  isWaterRoof,
  roofFinish,
  roofTerrace,
  sunDay,
  sunGrade,
  towerAmount,
  towerCrownShade,
  towerShaftGrade,
} from "./buildingLight";
import { buildingEdgeRange } from "./buildingEdge";

function luma(color: { r: number; g: number; b: number }): number {
  return color.r * 0.3 + color.g * 0.5 + color.b * 0.2;
}

describe("directional sun", () => {
  it("keeps a sunlit face brighter and warmer than a shaded face", () => {
    expect(sunDay(1)).toBeGreaterThan(0.85);
    expect(sunDay(0)).toBeLessThan(0.28);
    expect(sunDay(-1)).toBe(0);
    expect(sunDay(Number.NaN)).toBeGreaterThan(0.1);
    const sun = sunGrade(1);
    const shade = sunGrade(0);
    expect(sun.r).toBeGreaterThan(sun.b);
    expect(shade.b).toBeGreaterThan(shade.r);
    expect(luma(sun)).toBeGreaterThan(luma(shade));
    expect(luma(sun)).toBeLessThan(1.12);
    expect(luma(shade)).toBeGreaterThan(0.82);
    const mid = sunGrade(0.5);
    expect(mid.r).toBeGreaterThan(shade.r);
    expect(mid.r).toBeLessThan(sun.r);
  });
});

describe("street canyon", () => {
  it("darkens the foot of a wall and opens a few storeys up", () => {
    const ground = canyonShade(0);
    const mid = canyonShade(8);
    const high = canyonShade(24);
    expect(ground).toBeCloseTo(CANYON_GROUND, 5);
    expect(ground).toBeGreaterThan(0.75);
    expect(ground).toBeLessThan(0.9);
    expect(mid).toBeGreaterThan(ground + 0.05);
    expect(high).toBe(1);
    expect(canyonShade(Number.NaN)).toBeCloseTo(CANYON_GROUND, 5);
  });
});

describe("tower crown", () => {
  it("leaves a row alone and cools a tall shaft", () => {
    expect(towerAmount(18)).toBe(0);
    expect(towerAmount(140)).toBe(1);
    expect(towerAmount(70)).toBeGreaterThan(0.2);
    expect(towerAmount(70)).toBeLessThan(0.8);
    const row = towerShaftGrade(12);
    expect(row).toEqual({ r: 1, g: 1, b: 1 });
    const shaft = towerShaftGrade(160);
    expect(shaft.b).toBeGreaterThan(shaft.r);
    expect(shaft.r).toBeLessThan(1);
    expect(shaft.b).toBeGreaterThan(1);
  });

  it("darkens only the top band of a tower", () => {
    expect(towerCrownShade(20, 18)).toBe(1);
    expect(towerCrownShade(120, 40)).toBe(1);
    const crown = towerCrownShade(120, 116);
    expect(crown).toBeLessThan(0.8);
    expect(crown).toBeGreaterThan(CROWN_SHADE - 0.02);
    const mid = towerCrownShade(120, 90);
    expect(mid).toBeGreaterThan(crown);
    expect(towerCrownShade(Number.NaN, 10)).toBe(1);
  });
});

describe("roof terraces", () => {
  it("splits low hips into slate and clay, and towers into a dark cap", () => {
    const finishes = new Set<string>();
    for (let seed = 0; seed < 40; seed++) {
      finishes.add(roofFinish(12, seed / 40, 0));
    }
    expect(finishes.has("slate")).toBe(true);
    expect(finishes.has("clay")).toBe(true);
    expect(roofFinish(160, 0.2, 1)).toBe("mechanical");
    expect(roofFinish(30, 0.2, 1)).toBe("gravel");
    expect(roofFinish(30, 0.6, 1)).toBe("membrane");
    expect(roofFinish(30, 0.9, 1)).toBe("planted");
  });

  it("keeps clay warmer than a membrane and a planted roof greener", () => {
    const clay = roofTerrace(10, 0.8, 0);
    const membrane = roofTerrace(30, 0.6, 1);
    const planted = roofTerrace(30, 0.92, 1);
    const mechanical = roofTerrace(140, 0.2, 1);
    expect(clay.r - clay.b).toBeGreaterThan(membrane.r - membrane.b);
    expect(luma(clay)).toBeGreaterThan(luma(membrane));
    expect(planted.g).toBeGreaterThan(planted.r);
    expect(planted.g).toBeGreaterThan(planted.b);
    expect(luma(mechanical)).toBeLessThan(luma(membrane));
    expect(luma(clay)).toBeLessThan(1.2);
    expect(luma(mechanical)).toBeGreaterThan(0.55);
  });
});

describe("horizon haze", () => {
  it("stays clear near the aim and full before the footprints stop", () => {
    const paris = buildingEdgeRange(48.86, 14, 1);
    expect(horizonHaze(0, paris.half)).toBe(0);
    expect(horizonHaze(paris.half * 0.3, paris.half)).toBe(0);
    expect(horizonHaze(paris.half, paris.half)).toBe(0);
    const mid = horizonHaze(
      (paris.half * (HAZE_START + HAZE_END)) / 2,
      paris.half
    );
    expect(mid).toBeGreaterThan(0.35);
    expect(mid).toBeLessThan(0.7);
    expect(horizonHaze(paris.half * HAZE_END, paris.half)).toBe(1);
    expect(horizonHaze(10, 0)).toBe(0);
    expect(horizonHaze(Number.NaN, paris.half)).toBe(0);
  });

  it("moves a distant block toward a softer tone without washing it out", () => {
    const wall = { r: 0.62, g: 0.58, b: 0.5 };
    const near = horizonTint(wall, 0);
    expect(near).toEqual(wall);
    const far = horizonTint(wall, 1);
    expect(luma(far)).toBeGreaterThan(luma(wall) * 0.7);
    expect(luma(far)).toBeLessThan(luma(wall) * 1.15);
    expect(far.b / far.r).toBeGreaterThan(wall.b / wall.r);
    const half = horizonTint(wall, 0.5);
    expect(Math.abs(luma(half) - luma(wall))).toBeLessThan(
      Math.abs(luma(far) - luma(wall))
    );
    expect(HAZE_TAKE).toBeGreaterThan(0.55);
    expect(HAZE_TAKE).toBeLessThan(0.85);
  });
});

describe("water roofs", () => {
  it("marks a water sample and leaves a stone roof", () => {
    expect(isWaterRoof(WATER_ROOF)).toBe(true);
    expect(isWaterRoof(null)).toBe(false);
    expect(isWaterRoof({ r: 0, g: 0, b: 0 })).toBe(false);
    expect(isWaterRoof({ r: 0.5, g: 0.48, b: 0.44 })).toBe(false);
    expect(isWaterRoof({ r: 0.16, g: 0.28, b: 0.55 })).toBe(false);
    const glsl = cityLightGlsl();
    expect(glsl).toContain("SUN_WRAP = 0.72");
    expect(glsl).toContain("CANYON_GROUND = 0.84");
    expect(glsl).toContain("TOWER_LO = 52.00");
    expect(glsl).toContain("CROWN_SHADE = 0.70");
    expect(glsl).toContain("ROOF_CLAY = vec3(1.16, 0.98, 0.82)");
    expect(glsl).toContain("ROOF_MECHANICAL = vec3(0.70, 0.70, 0.68)");
    expect(glsl).toContain("HAZE_TAKE = 0.60");
    expect(glsl).toContain("WATER_B = 0.03");
    expect(glsl).toContain("HAZE_EDGE0 = 1.00");
  });
});
