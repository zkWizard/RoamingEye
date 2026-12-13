import { describe, expect, it } from "vitest";
import {
  buildingHiddenIn3d,
  impliedBlockHeight,
  limitSlenderHeight,
  parseBuildingHeight,
  presentDeckSpan,
  presentHeight,
  parseBuildingMinHeight,
  placeLabelName,
  standingMetres,
  standingTop,
  unmeasuredClassStands,
} from "./buildingHeight";

describe("parseBuildingHeight", () => {
  it("prefers render_height from OpenMapTiles", () => {
    expect(parseBuildingHeight({ render_height: 48 })).toBe(48);
  });

  it("falls back through height and levels", () => {
    expect(parseBuildingHeight({ height: 22 })).toBe(22);
    expect(parseBuildingHeight({ "building:levels": 10 })).toBeCloseTo(32, 0);
    expect(parseBuildingHeight(null)).toBe(12);
  });

  it("clamps extreme values", () => {
    expect(parseBuildingHeight({ render_height: 900 })).toBe(420);
    expect(parseBuildingHeight({ render_height: 0.5 })).toBe(2);
  });
});

describe("buildingHiddenIn3d", () => {
  it("leaves a courtyard outline flat", () => {
    expect(buildingHiddenIn3d({ hide_3d: true, render_height: 11 })).toBe(true);
    expect(buildingHiddenIn3d({ hide_3d: "true" })).toBe(true);
    expect(buildingHiddenIn3d({ hide_3d: 1 })).toBe(true);
  });

  it("still extrudes an ordinary block", () => {
    expect(buildingHiddenIn3d({ render_height: 40 })).toBe(false);
    expect(buildingHiddenIn3d({ hide_3d: false })).toBe(false);
    expect(buildingHiddenIn3d(null)).toBe(false);
  });
});

describe("parseBuildingMinHeight", () => {
  it("reads render_min_height when present", () => {
    expect(parseBuildingMinHeight({ render_min_height: 4 })).toBe(4);
  });
});

describe("impliedBlockHeight", () => {
  it("gives a street block a Haussmann height and leaves a garden flat", () => {
    const row = impliedBlockHeight(400, 2);
    expect(row).not.toBeNull();
    expect(row!).toBeGreaterThan(15);
    expect(row!).toBeLessThan(22);
    const house = impliedBlockHeight(100, 1);
    expect(house!).toBeGreaterThan(8);
    expect(house!).toBeLessThan(15);
    expect(impliedBlockHeight(40, 1)).toBeNull();
    expect(impliedBlockHeight(20000, 1)).toBeNull();
    expect(impliedBlockHeight(Number.NaN, 1)).toBeNull();
  });

  it("shifts neighbours without turning a row into a skyline", () => {
    const heights = [0, 1, 2, 3, 4, 5].map((seed) =>
      impliedBlockHeight(420, seed)
    );
    const unique = new Set(heights);
    expect(unique.size).toBeGreaterThan(1);
    for (const height of heights) {
      expect(height!).toBeGreaterThan(15);
      expect(height!).toBeLessThan(22);
    }
  });

  it("gives a short row enough wall and leaves a tower alone", () => {
    const row = presentHeight(20);
    expect(row).toBeGreaterThan(32);
    expect(row).toBeLessThan(46);
    expect(presentHeight(160)).toBe(160);
    expect(presentHeight(0)).toBe(0);
    expect(presentHeight(100)).toBe(100);
  });

  it("keeps a measured tower and skips an unmeasured roof class", () => {
    expect(standingMetres(160, true, 5000, 1)).toBe(160);
    const row = standingMetres(19, true, 400, 1);
    expect(row).toBeGreaterThan(30);
    expect(row).toBeLessThan(48);
    expect(standingMetres(12, false, 400, 1)).toBeGreaterThan(28);
    expect(standingMetres(12, false, 20, 1)).toBe(0);
    expect(unmeasuredClassStands("roof")).toBe(false);
    expect(unmeasuredClassStands("apartments")).toBe(true);
    expect(unmeasuredClassStands(null)).toBe(true);
  });

  it("keeps a raised part on the band the data named", () => {
    expect(standingTop(38, true, 20, 1, 37)).toBe(38);
    expect(standingTop(30, true, 17, 1, 12)).toBe(30);
    const row = standingTop(20, true, 400, 1, 0);
    expect(row).toBeGreaterThan(32);
    expect(row).toBeLessThan(46);
    expect(standingTop(160, true, 5000, 1, 0)).toBe(160);
  });

  it("does not boost a part that is already taller than a row", () => {
    expect(standingTop(40, true, 161, 1, 0)).toBe(40);
    expect(standingTop(50, true, 1663, 1, 0)).toBe(50);
    expect(standingTop(28, true, 800, 1, 0)).toBe(28);
    expect(standingTop(160, true, 800, 1, 0)).toBe(160);
    const row = standingTop(20, true, 400, 1, 0);
    expect(row).toBeGreaterThan(32);
    expect(row).toBeLessThan(46);
  });

  it("caps a narrow needle and leaves a wide tower", () => {
    const needle = limitSlenderHeight(80, 7);
    expect(needle).toBeGreaterThanOrEqual(16);
    expect(needle).toBeLessThanOrEqual(21);
    expect(limitSlenderHeight(66.4, 7.5)).toBeLessThanOrEqual(21);
    expect(limitSlenderHeight(3, 2.4)).toBe(3);
    expect(limitSlenderHeight(200, 40)).toBe(200);
    expect(limitSlenderHeight(160, 18)).toBe(160);
    expect(limitSlenderHeight(0, 4)).toBe(0);
  });

  it("thins a raised slab into a deck and leaves a tall shaft", () => {
    expect(presentDeckSpan(12, 6)).toBe(3.4);
    expect(presentDeckSpan(12, 2)).toBe(12);
    expect(presentDeckSpan(40, 8)).toBe(40);
    expect(presentDeckSpan(3, 10)).toBe(3);
    expect(presentDeckSpan(0, 8)).toBe(0);
  });
});

describe("placeLabelName", () => {
  it("picks an English name when available", () => {
    expect(placeLabelName({ name: "Paris", "name:en": "Paris" })).toBe("Paris");
    expect(placeLabelName({ "name:fr": "Lyon", name_en: "Lyon" })).toBe("Lyon");
    expect(placeLabelName({ rank: 1 })).toBeNull();
  });
});
