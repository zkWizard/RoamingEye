import { describe, expect, it } from "vitest";
import {
  COMPARE_CLOSE_DISTANCE,
  COMPARE_CLOSE_MIN_DISTANCE,
  compareCloseBounds,
  compareCloseCovers,
  compareCloseSpanDeg,
  compareCloseUrl,
  compareCloseWanted,
} from "./compareClose";
import { LAYERS } from "./timeline";

describe("compareCloseWanted", () => {
  it("asks for a close picture at the Lake Mead camera and not from orbit", () => {
    expect(COMPARE_CLOSE_MIN_DISTANCE).toBeLessThan(1.028);
    expect(compareCloseWanted(1.028)).toBe(true);
    expect(compareCloseWanted(1.32)).toBe(true);
    expect(compareCloseWanted(3.2)).toBe(false);
    expect(compareCloseWanted(1)).toBe(false);
    expect(COMPARE_CLOSE_DISTANCE).toBeGreaterThan(1.32);
  });
});

describe("compareCloseBounds", () => {
  it("covers Lake Mead in geodetic latitude", () => {
    const bounds = compareCloseBounds(35.97, -114.4, 1.028, 45, 1.6);
    expect(bounds.south).toBeLessThan(36.15);
    expect(bounds.north).toBeGreaterThan(36.15);
    expect(bounds.west).toBeLessThan(-114.4);
    expect(bounds.east).toBeGreaterThan(-114.4);
    expect(bounds.north - bounds.south).toBeCloseTo(
      compareCloseSpanDeg(1.028, 45, 1.6),
      5
    );
  });

  it("sizes the box to the visible view instead of a 2.4 degree floor", () => {
    const close = compareCloseSpanDeg(1.03, 45, 1);
    const farther = compareCloseSpanDeg(1.32, 45, 1);
    expect(close).toBeLessThan(2.4);
    expect(close).toBeGreaterThan(0.35);
    expect(close).toBeLessThan(farther);
    expect(compareCloseSpanDeg(1.03, 45, 1.6)).toBeGreaterThan(close);
  });

  it("keeps a box that crosses the date line inside one legal request", () => {
    const bounds = compareCloseBounds(0, 179.4, 1.4);
    expect(bounds.west).toBeGreaterThanOrEqual(-180);
    expect(bounds.east).toBeLessThanOrEqual(180);
    expect(bounds.east).toBeGreaterThan(bounds.west);
  });
});

describe("compareCloseUrl", () => {
  it("asks for a local land cover picture with clear empty pixels", () => {
    const bounds = compareCloseBounds(35.97, -114.4, 1.028);
    const url = compareCloseUrl(
      LAYERS.landcover,
      { year: 2024, month: 1 },
      bounds
    );
    expect(url).toContain("WIDTH=1024");
    expect(url).toContain("TIME=2024-01-01");
    expect(url).toContain("TRANSPARENT=TRUE");
    expect(url).not.toContain("BBOX=-90%2C-180%2C90%2C180");
    expect(url).toContain("MODIS_Combined_L3_IGBP_Land_Cover_Type_Annual");
  });
});

describe("compareCloseCovers", () => {
  it("keeps the loaded picture while the visible view stays inside it", () => {
    const bounds = compareCloseBounds(35.97, -114.4, 1.028, 45, 1);
    expect(compareCloseCovers(bounds, 35.97, -114.4, 1.028, 45, 1)).toBe(true);
    expect(compareCloseCovers(bounds, 20, -114.4, 1.028, 45, 1)).toBe(false);
  });

  it("reloads once the visible view would leave the box", () => {
    const bounds = compareCloseBounds(35.97, -114.4, 1.028, 45, 1);
    const span = bounds.north - bounds.south;
    // An aim still inside the old 18 percent pad can already show coarse
    // globe pixels at the edge of the view.
    const drifted = 35.97 + span * 0.2;
    expect(compareCloseCovers(bounds, drifted, -114.4, 1.028, 45, 1)).toBe(
      false
    );
  });
});
