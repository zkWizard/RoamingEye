import { describe, expect, it } from "vitest";
import { displayRgb, SCIENCE_NIGHT_FLOOR } from "../lib/realLight";
import {
  DEFAULT_LIGHT,
  formatLightQuery,
  parseLightQuery,
  clockForLayer,
} from "./realLightBoot";

describe("real light share query", () => {
  it("omits the default and names a change", () => {
    expect(formatLightQuery(DEFAULT_LIGHT)).toBe("");
    expect(formatLightQuery({ real: true, science: false })).toBe("");
    expect(formatLightQuery({ real: true, science: true })).toBe(
      "light=science"
    );
    expect(formatLightQuery({ real: false, science: false })).toBe("light=off");
  });

  it("reads only the two choices a link is allowed to carry", () => {
    expect(parseLightQuery("#layer=ndvi&light=off")).toEqual({
      real: false,
      science: false,
    });
    expect(parseLightQuery("light=flat")).toEqual({
      real: true,
      science: false,
    });
    expect(parseLightQuery("light=science")).toEqual({
      real: true,
      science: true,
    });
    expect(parseLightQuery("#light=on")).toBeNull();
    expect(parseLightQuery("#layer=ndvi")).toBeNull();
  });
});

describe("Greenery on the night side", () => {
  // The legend's NDVI green (#126e01). The science night floor multiplies
  // it by 0.045, and that lands near black on the space background.
  const forest = { r: 18 / 255, g: 110 / 255, b: 1 / 255 };

  it("keeps the default colormap green when the sun is down", () => {
    expect(DEFAULT_LIGHT).toEqual({ real: true, science: false });
    const shown = displayRgb(
      forest,
      DEFAULT_LIGHT.science ? "shaded" : "flat",
      { nDotL: -1, nightFloor: SCIENCE_NIGHT_FLOOR, coolNight: true }
    );
    const crushed = displayRgb(forest, "shaded", {
      nDotL: -1,
      nightFloor: SCIENCE_NIGHT_FLOOR,
      coolNight: true,
    });
    expect(crushed.g).toBeLessThan(0.05);
    expect(shown.g).toBeGreaterThan(0.25);
    expect(shown.g).toBeGreaterThan(shown.r + 0.2);
    expect(shown.g).toBeGreaterThan(shown.b + 0.2);
  });
});

describe("clockForLayer", () => {
  const now = new Date("2026-11-22T05:48:00Z");
  const month = { year: 2026, month: 7 };

  it("uses the month only while a monthly layer is drawn", () => {
    expect(
      clockForLayer({
        now,
        month,
        staticLayer: false,
        annual: false,
        scienceDrawn: true,
      }).monthlyLayerVisible
    ).toBe(true);
    expect(
      clockForLayer({
        now,
        month,
        staticLayer: true,
        annual: false,
        scienceDrawn: true,
      }).monthlyLayerVisible
    ).toBe(false);
    expect(
      clockForLayer({
        now,
        month,
        staticLayer: false,
        annual: true,
        scienceDrawn: true,
      }).monthlyLayerVisible
    ).toBe(false);
  });
});
