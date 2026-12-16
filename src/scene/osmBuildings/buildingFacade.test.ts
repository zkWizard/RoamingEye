import { describe, expect, it } from "vitest";
import { buildTileGeometry } from "./buildingExtrude";
import {
  BAY_METRES,
  FLOOR_HEIGHT_M,
  GLASS_RGB,
  LIT_WINDOW_CHANCE,
  baseOcclusion,
  buildingToneShift,
  facadeDetailAmount,
  facadeGlslConstants,
  facadeKind,
  facadeSeedUnit,
  facadeWallRgb,
  glassColor,
  plinthAmount,
  roofVariation,
  windowAliasFade,
  windowOpening,
} from "./buildingFacade";

describe("facade materials", () => {
  it("uses a 3.5 m floor and wider bays on glass", () => {
    expect(FLOOR_HEIGHT_M).toBe(3.5);
    expect(BAY_METRES[0]).toBeLessThan(BAY_METRES[1]);
    expect(BAY_METRES[1]).toBeLessThan(BAY_METRES[2]);
    expect(LIT_WINDOW_CHANCE[0]).toBeLessThan(LIT_WINDOW_CHANCE[2]);
    expect(LIT_WINDOW_CHANCE[2]).toBeLessThan(0.35);
    const glsl = facadeGlslConstants();
    expect(glsl).toContain("FLOOR_H = 3.50");
    expect(glsl).toContain("LIT_GLASS = 0.28");
    expect(glsl).toContain("BAY_FADE_PX = 2.80");
    expect(glsl).toContain("BAY_FULL_PX = 4.40");
    expect(glsl).toContain("PLINTH_M = 3.20");
    expect(glsl).toContain("AO_GROUND = 0.66");
    expect(glsl).toContain("TONE_LO = 0.86");
    expect(glsl).toContain("TONE_HI = 1.12");
    expect(glsl).toContain("ROOF_GRAIN = 0.12");
    expect(glsl).toContain("ALIAS_LO = 0.20");
    expect(glsl).toContain(`GLASS_B2 = ${GLASS_RGB[2].b.toFixed(2)}`);
  });

  it("keeps brick warmer than glass, with concrete between them", () => {
    const sum = { r: [0, 0, 0], g: [0, 0, 0], b: [0, 0, 0], n: [0, 0, 0] };
    for (let seed = 0; seed < 240; seed++) {
      for (const height of [10, 40, 160]) {
        const kind = facadeKind(height, seed);
        const color = facadeWallRgb(height, seed, null);
        sum.r[kind] += color.r;
        sum.g[kind] += color.g;
        sum.b[kind] += color.b;
        sum.n[kind] += 1;
      }
    }
    const mean = (kind: number) => ({
      r: sum.r[kind] / sum.n[kind],
      b: sum.b[kind] / sum.n[kind],
    });
    const brick = mean(0);
    const concrete = mean(1);
    const glass = mean(2);
    expect(brick.r - brick.b).toBeGreaterThan(glass.r - glass.b + 0.15);
    expect(concrete.r - concrete.b).toBeGreaterThan(glass.r - glass.b);
    expect(concrete.r - concrete.b).toBeLessThan(brick.r - brick.b);
    expect(glass.b).toBeGreaterThan(glass.r);
  });

  it("gives low blocks more brick and towers more glass", () => {
    let shortBrick = 0;
    let shortGlass = 0;
    let tallBrick = 0;
    let tallGlass = 0;
    for (let seed = 0; seed < 400; seed++) {
      if (facadeKind(8, seed) === 0) shortBrick++;
      if (facadeKind(8, seed) === 2) shortGlass++;
      if (facadeKind(200, seed) === 0) tallBrick++;
      if (facadeKind(200, seed) === 2) tallGlass++;
    }
    expect(shortBrick).toBeGreaterThan(shortGlass);
    expect(tallGlass).toBeGreaterThan(tallBrick);
    expect(shortBrick).toBeGreaterThan(tallBrick);
  });

  it("keeps the same building on the same material", () => {
    expect(facadeKind(55, 19)).toBe(facadeKind(55, 19));
    expect(facadeSeedUnit(19)).toBe(facadeSeedUnit(19));
    expect(facadeSeedUnit(19)).toBeGreaterThanOrEqual(0);
    expect(facadeSeedUnit(19)).toBeLessThan(1);
  });
});

describe("up-close facade", () => {
  it("draws window bays only once a storey and a bay are several pixels", () => {
    expect(facadeDetailAmount(2, 2)).toBe(0);
    expect(facadeDetailAmount(12, 9)).toBe(1);
    const mid = facadeDetailAmount(3.6, 2.9);
    expect(mid).toBeGreaterThan(0.15);
    expect(mid).toBeLessThan(0.85);
  });

  it("keeps glass in the bay and stone on the pier, the plinth, and the cornice", () => {
    expect(windowOpening(0.5, 0.55, 10, 24, 0)).toBe(1);
    expect(windowOpening(0.08, 0.55, 10, 24, 0)).toBe(0);
    expect(windowOpening(0.5, 0.1, 10, 24, 0)).toBe(0);
    expect(windowOpening(0.5, 0.55, 1.2, 24, 0)).toBe(0);
    expect(windowOpening(0.5, 0.55, 23.2, 24, 0)).toBe(0);
    expect(windowOpening(0.12, 0.5, 12, 40, 2)).toBe(1);
    expect(windowOpening(0.05, 0.5, 12, 40, 2)).toBe(0);
  });

  it("darkens the ground floor only when that band is wide enough to see", () => {
    expect(plinthAmount(0.4, 10)).toBeGreaterThan(0.9);
    expect(plinthAmount(8, 10)).toBe(0);
    expect(plinthAmount(0.4, 2)).toBe(0);
    expect(plinthAmount(3.2, 10)).toBeGreaterThan(0.2);
    expect(plinthAmount(3.2, 10)).toBeLessThan(0.8);
  });

  it("anchors the wall at the street and lifts the shade within a few storeys", () => {
    const ground = baseOcclusion(0);
    const mid = baseOcclusion(7);
    const high = baseOcclusion(20);
    expect(ground).toBeLessThan(0.7);
    expect(ground).toBeGreaterThan(0.55);
    expect(mid).toBeGreaterThan(ground + 0.12);
    expect(high).toBeGreaterThan(0.98);
    expect(high).toBeLessThanOrEqual(1);
  });

  it("gives neighbours a different stone without leaving the picture", () => {
    const a = buildingToneShift(0.15);
    const b = buildingToneShift(0.82);
    const luma = (c: { r: number; g: number; b: number }) =>
      c.r * 0.3 + c.g * 0.5 + c.b * 0.2;
    expect(Math.abs(luma(a) - luma(b))).toBeGreaterThan(0.08);
    let sum = 0;
    let warmest = 0;
    let coolest = 10;
    for (let i = 0; i <= 16; i++) {
      const tone = buildingToneShift(i / 16);
      sum += luma(tone);
      warmest = Math.max(warmest, tone.r / tone.b);
      coolest = Math.min(coolest, tone.r / tone.b);
      expect(tone.r).toBeGreaterThan(0.7);
      expect(tone.r).toBeLessThan(1.28);
      expect(tone.g).toBeGreaterThan(0.7);
      expect(tone.b).toBeGreaterThan(0.7);
      expect(tone.b).toBeLessThan(1.28);
    }
    expect(warmest - coolest).toBeGreaterThan(0.08);
    expect(sum / 17).toBeGreaterThan(0.9);
    expect(sum / 17).toBeLessThan(1.08);
  });

  it("breaks a flat roof a little, and drops the grain when the camera is far", () => {
    expect(roofVariation(0.5, 0.5, 1)).toBeCloseTo(1, 5);
    const mottled = roofVariation(0, 0.5, 1);
    const far = roofVariation(0, 0.5, 0);
    expect(far).toBeCloseTo(1, 5);
    expect(mottled).toBeLessThan(0.96);
    expect(mottled).toBeGreaterThan(0.85);
    const swept = roofVariation(0.5, 1, 0);
    expect(swept).toBeGreaterThan(1.05);
    expect(swept).toBeLessThan(1.2);
  });

  it("paints glass darker and cooler than stone, with sheen and per-window variation", () => {
    const wall = 0.58;
    const shade = glassColor(0, 0.4, 0, 0.5);
    const luma = shade.r * 0.3 + shade.g * 0.5 + shade.b * 0.2;
    expect(luma).toBeLessThan(wall * 0.55);
    const glass = glassColor(2, 0.4, 0, 0.5);
    expect(glass.b / glass.r).toBeGreaterThan(shade.b / shade.r);
    const sheen = glassColor(1, 0.7, 1, 0.5);
    const bare = glassColor(1, 0.7, 0, 0.5);
    expect(sheen.b).toBeGreaterThan(bare.b + 0.08);
    const dim = glassColor(1, 0.7, 0, 0);
    const bright = glassColor(1, 0.7, 0, 1);
    expect(bright.g).toBeGreaterThan(dim.g);
    const night = glassColor(1, 0, 0, 0.5);
    const day = glassColor(1, 1, 0, 0.5);
    expect(day.g).toBeGreaterThan(night.g * 1.4);
  });

  it("fades a window cell that is only a couple of pixels across", () => {
    expect(windowAliasFade(2)).toBe(0);
    expect(windowAliasFade(12)).toBe(1);
    const mid = windowAliasFade(3.4);
    expect(mid).toBeGreaterThan(0.05);
    expect(mid).toBeLessThan(0.95);
  });
});

describe("facade attributes", () => {
  it("stores wall height, seed, and material on every vertex", () => {
    const geometry = buildTileGeometry(
      [
        {
          ring: [
            { lat: 40.75, lon: -73.99 },
            { lat: 40.7502, lon: -73.99 },
            { lat: 40.7502, lon: -73.9898 },
            { lat: 40.75, lon: -73.9898 },
          ],
          extrudeM: 35,
          baseRawM: 12,
          color: { r: 0.5, g: 0.5, b: 0.5 },
          kind: 2,
          seedUnit: 0.25,
        },
      ],
      40.75,
      -73.99
    );
    expect(geometry).not.toBeNull();
    const facade = geometry!.getAttribute("aFacade");
    expect(facade.count).toBeGreaterThan(0);
    for (let i = 0; i < facade.count; i++) {
      expect(facade.getX(i)).toBeCloseTo(35);
      expect(facade.getY(i)).toBeCloseTo(0.25);
      expect(facade.getZ(i)).toBe(2);
    }
  });
});
