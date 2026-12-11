import { describe, expect, it } from "vitest";
import {
  NIGHT_UNSAMPLED,
  blockShade,
  buildingNightDim,
  lowCapFromWall,
  lowCapGlsl,
  photoTint,
  roofFromWall,
  roofLiftGlsl,
  shadedWall,
  toneLuma,
  wallShadeGlsl,
} from "./buildingTone";

describe("building tone", () => {
  it("keeps a roof a touch lighter and warmer than the wall", () => {
    const wall = { r: 0.55, g: 0.52, b: 0.46 };
    const roof = roofFromWall(wall);
    expect(toneLuma(roof)).toBeGreaterThan(toneLuma(wall));
    expect(toneLuma(roof)).toBeLessThan(toneLuma(wall) * 1.12);
    expect(roof.r / roof.b).toBeGreaterThan(wall.r / wall.b);
    expect(roof.r).toBeGreaterThan(wall.r);
    expect(roof.g).toBeGreaterThan(wall.g);
    expect(roof.r - roof.b).toBeGreaterThan(wall.r - wall.b);
    expect(roofLiftGlsl()).toBe("1.05, 1.03, 1.00");
  });

  it("keeps a low roof warmer than the wall and about as bright", () => {
    const wall = { r: 0.55, g: 0.52, b: 0.46 };
    const cap = lowCapFromWall(wall);
    expect(toneLuma(cap)).toBeGreaterThan(toneLuma(wall) * 0.9);
    expect(toneLuma(cap)).toBeLessThan(toneLuma(wall) * 1.15);
    expect(cap.r - cap.b).toBeGreaterThan(wall.r - wall.b);
    expect(cap.r).toBeGreaterThan(wall.r);
    expect(lowCapGlsl()).toBe("1.08, 1.03, 0.96");
  });

  it("separates neighbours without dropping the row below the picture", () => {
    const mid = blockShade(0.5, 0.5);
    expect(mid).toBeGreaterThan(0.95);
    expect(mid).toBeLessThan(1.05);
    expect(blockShade(0, 0.5)).toBeLessThan(0.9);
    expect(blockShade(1, 0.5)).toBeGreaterThan(1.1);
    let sum = 0;
    let darkest = 1;
    for (let a = 0; a <= 10; a++) {
      for (let s = 0; s <= 10; s++) {
        const shade = blockShade(a / 10, s / 10);
        sum += shade;
        darkest = Math.min(darkest, shade);
      }
    }
    const mean = sum / 121;
    expect(mean).toBeGreaterThan(0.9);
    expect(mean).toBeLessThan(1.1);
    expect(darkest).toBeGreaterThan(0.7);
  });

  it("keeps a shaded wall darker than a lit one, and clear of white and black", () => {
    const facade = { r: 0.67, g: 0.48, b: 0.42 };
    const sample = { r: 0.55, g: 0.54, b: 0.5 };
    const lit = shadedWall(facade, sample, 1);
    const shade = shadedWall(facade, sample, 0);
    expect(toneLuma(lit)).toBeGreaterThan(toneLuma(shade) + 0.12);
    expect(toneLuma(lit)).toBeLessThan(0.92);
    expect(toneLuma(shade)).toBeGreaterThan(0.22);
    const lifted = photoTint(sample);
    expect(lifted.r).toBeLessThan(0.8);
    expect(wallShadeGlsl()).toContain("PHOTO_TAKE = 0.64");
    expect(wallShadeGlsl()).toContain("OVERVIEW_LO = 8.00");
    expect(wallShadeGlsl()).toContain("FACE_LO = 0.48");
    expect(wallShadeGlsl()).toContain("SUN_KEEP_LO = 0.42");
  });

  it("does not dim a sampled block after dark", () => {
    expect(buildingNightDim(1, 1)).toBe(1);
    expect(buildingNightDim(0, 1)).toBe(1);
    expect(buildingNightDim(1, 0)).toBeCloseTo(NIGHT_UNSAMPLED);
    expect(buildingNightDim(0.5, 0)).toBeCloseTo(
      1 + (NIGHT_UNSAMPLED - 1) * 0.5
    );
    expect(buildingNightDim(Number.NaN, 1)).toBe(1);
  });
});
