import { describe, expect, it } from "vitest";
import {
  COMPARE_CLOSE_DISTANCE,
  compareCloseBounds,
  compareCloseCovers,
  compareCloseSpanDeg,
  compareCloseUrl,
  compareCloseWanted,
} from "./compareClose";
import { LAYERS } from "./timeline";

describe("compareCloseWanted", () => {
  it("asks for a close picture at Lake Mead and not from orbit", () => {
    expect(compareCloseWanted(1.32)).toBe(true);
    expect(compareCloseWanted(3.2)).toBe(false);
    expect(compareCloseWanted(1)).toBe(false);
    expect(COMPARE_CLOSE_DISTANCE).toBeGreaterThan(1.32);
  });
});

describe("compareCloseBounds", () => {
  it("covers Lake Mead in geodetic latitude", () => {
    const bounds = compareCloseBounds(35.97, -114.4, 1.32);
    expect(bounds.south).toBeLessThan(36.15);
    expect(bounds.north).toBeGreaterThan(36.15);
    expect(bounds.west).toBeLessThan(-114.4);
    expect(bounds.east).toBeGreaterThan(-114.4);
    expect(bounds.north - bounds.south).toBeCloseTo(
      compareCloseSpanDeg(1.32),
      5
    );
  });

  it("keeps a box that crosses the date line inside one legal request", () => {
    const bounds = compareCloseBounds(0, 179.4, 1.4);
    expect(bounds.west).toBeGreaterThanOrEqual(-180);
    expect(bounds.east).toBeLessThanOrEqual(180);
    expect(bounds.east).toBeGreaterThan(bounds.west);
  });
});

describe("compareCloseUrl", () => {
  it("waits for the camera to settle before a close picture is useful", () => {
    expect(compareCloseSpanDeg(1.32)).toBeLessThan(compareCloseSpanDeg(1.7));
  });

  it("asks for a local land cover picture, not the whole globe", () => {
    const bounds = compareCloseBounds(35.97, -114.4, 1.32);
    const url = compareCloseUrl(
      LAYERS.landcover,
      { year: 2024, month: 1 },
      bounds
    );
    expect(url).toContain("WIDTH=1024");
    expect(url).toContain("TIME=2024-01-01");
    expect(url).not.toContain("BBOX=-90%2C-180%2C90%2C180");
    expect(url).toContain("MODIS_Combined_L3_IGBP_Land_Cover_Type_Annual");
  });
});

describe("compareCloseCovers", () => {
  it("keeps the loaded picture while the aim stays inside it", () => {
    const bounds = compareCloseBounds(35.97, -114.4, 1.32);
    expect(compareCloseCovers(bounds, 35.97, -114.4, 1.32)).toBe(true);
    expect(compareCloseCovers(bounds, 20, -114.4, 1.32)).toBe(false);
  });
});
