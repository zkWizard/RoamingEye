import { describe, expect, it } from "vitest";
import {
  FIRE_ALPHA_MAX,
  FIRE_ALPHA_MIN,
  FIRE_FRP_QUIET_MW,
  FIRE_FRP_STRONG_MW,
  FIRE_POINT_FRAGMENT,
  FIRE_POINT_VERTEX,
  FIRE_SIZE_MAX_PX,
  FIRE_SIZE_MIN_PX,
  FIRE_UNKNOWN_HEAT,
  FIRE_ZOOM_EXP,
  FIRE_ZOOM_MAX,
  fireDrawOrder,
  fireIntensity,
  firePointOpacity,
  firePointPixels,
  fireRimStart,
  fireScreenFit,
  fireZoom,
} from "./style";

describe("fireIntensity", () => {
  it("maps the day's heat range onto 0..1", () => {
    expect(fireIntensity(FIRE_FRP_QUIET_MW)).toBe(0);
    expect(fireIntensity(0.09)).toBe(0);
    expect(fireIntensity(FIRE_FRP_STRONG_MW)).toBe(1);
    expect(fireIntensity(365)).toBe(1);
    const median = fireIntensity(1.67);
    const busy = fireIntensity(7.3);
    expect(median).toBeGreaterThan(0.2);
    expect(median).toBeLessThan(0.4);
    expect(busy).toBeGreaterThan(median);
    expect(busy).toBeLessThan(0.8);
    expect(fireIntensity(12)).toBeGreaterThan(busy);
  });

  it("keeps a missing reading visible without promoting it", () => {
    expect(fireIntensity(null)).toBe(FIRE_UNKNOWN_HEAT);
    expect(fireIntensity(Number.NaN)).toBe(FIRE_UNKNOWN_HEAT);
    expect(fireIntensity(Number.POSITIVE_INFINITY)).toBe(FIRE_UNKNOWN_HEAT);
  });
});

describe("fire point size", () => {
  const globe = 2.2;
  const region = 0.5;

  it("stays a pinpoint on the whole globe and grows into a tappable dot", () => {
    const quiet = firePointPixels(0, globe, 900);
    const strong = firePointPixels(1, globe, 900);
    expect(quiet).toBeGreaterThan(1.2);
    expect(quiet).toBeLessThan(2.4);
    expect(strong).toBeGreaterThan(quiet);
    expect(strong).toBeLessThan(4);
    expect(strong).toBeLessThanOrEqual(FIRE_SIZE_MAX_PX + 0.05);

    const closeStrong = firePointPixels(1, region, 900);
    expect(closeStrong).toBeGreaterThan(10);
    expect(closeStrong).toBeLessThan(16);
    expect(closeStrong).toBeGreaterThan(strong * 3);

    const nearest = firePointPixels(1, 0.05, 900);
    expect(nearest).toBeGreaterThanOrEqual(closeStrong - 0.01);
    expect(nearest).toBeLessThanOrEqual(
      FIRE_SIZE_MAX_PX * FIRE_ZOOM_MAX + 0.01
    );
  });

  it("draws a strong fire larger than a weak one at the same zoom", () => {
    expect(firePointPixels(fireIntensity(25), region)).toBeGreaterThan(
      firePointPixels(fireIntensity(1), region)
    );
  });

  it("shrinks points on a phone-sized view", () => {
    expect(fireScreenFit(390)).toBeLessThan(fireScreenFit(900));
    expect(firePointPixels(1, globe, 390)).toBeLessThan(
      firePointPixels(1, globe, 900)
    );
    expect(fireZoom(0)).toBeCloseTo(1, 5);
    expect(fireZoom(region)).toBeGreaterThan(fireZoom(globe));
  });
});

describe("fire point opacity", () => {
  it("keeps weak detections faint and strong ones solid", () => {
    const weak = firePointOpacity(0, 0.3);
    const strong = firePointOpacity(1, 0.3);
    expect(weak).toBeCloseTo(FIRE_ALPHA_MIN, 5);
    expect(strong).toBeCloseTo(FIRE_ALPHA_MAX, 5);
    expect(strong).toBeGreaterThan(weak);
  });

  it("uses a thinner rim when the camera is far", () => {
    expect(fireRimStart(2.2)).toBeGreaterThan(fireRimStart(0.3));
    expect(fireRimStart(2.2)).toBeGreaterThan(0.7);
    expect(fireRimStart(0.3)).toBeLessThan(0.5);
  });

  it("fades the whole-globe view more than a regional one", () => {
    expect(firePointOpacity(1, 2.2)).toBeLessThan(firePointOpacity(1, 0.54));
  });
});

describe("fireDrawOrder", () => {
  it("paints the hottest detection last", () => {
    const heats = new Float32Array([0.2, 0.9, 0.2, 0.5]);
    expect(Array.from(fireDrawOrder(heats))).toEqual([0, 2, 3, 1]);
  });
});

describe("fire shaders", () => {
  it("uses the same size and fade numbers as the helpers", () => {
    expect(FIRE_POINT_VERTEX).toContain(String(FIRE_SIZE_MIN_PX));
    expect(FIRE_POINT_VERTEX).toContain(String(FIRE_SIZE_MAX_PX));
    expect(FIRE_POINT_FRAGMENT).toContain(String(FIRE_ALPHA_MIN));
    expect(FIRE_POINT_FRAGMENT).toContain(String(FIRE_ALPHA_MAX));
    expect(FIRE_POINT_VERTEX).toContain(String(FIRE_ZOOM_EXP));
    expect(FIRE_POINT_FRAGMENT).toContain("0.86, 0.24, 0.05");
    expect(FIRE_POINT_FRAGMENT).toContain("1.0, 0.94, 0.58");
  });
});
