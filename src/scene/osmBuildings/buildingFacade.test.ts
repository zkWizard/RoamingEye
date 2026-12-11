import { describe, expect, it } from "vitest";
import { buildTileGeometry } from "./buildingExtrude";
import {
  BAY_METRES,
  FLOOR_HEIGHT_M,
  LIT_WINDOW_CHANCE,
  facadeGlslConstants,
  facadeKind,
  facadeSeedUnit,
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
    expect(glsl).toContain("CORNICE_PX = 3.50");
    expect(glsl).toContain("ROW_PX = 6.50");
    expect(glsl).toContain("PANE_PX = 10.50");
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
