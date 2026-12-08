import { describe, it, expect } from "vitest";
import { LEGENDS, type GradientLegendSpec } from "./legend";
import { buildColormapLut, invertColormap, scaleValue } from "./probe";
import { PROBE_SCALES } from "./probe";
import { MEASURED_INVERSION } from "./validation";

/**
 * The rain legend has to describe the ramp GIBS renders the tiles with,
 * because the probe recovers a rain rate by inverting a sampled colour
 * through it. GPM_Precipitation_Rate paints rain from green (light) to red
 * (heavy) on a logarithmic mm/hr scale. Snow is a second palette and is
 * not on this bar.
 *
 * These are offline checks over colours taken from that rain-rate legend
 * on 2026-12-08. The live re-measurement is the weekly inversion contract.
 */

/**
 * Rain Rate colours from GPM_Precipitation_Rate, each with its bin's
 * geometric mid in mm/hr. Sampled on 2026-12-08.
 */
const GIBS_RAMP: {
  rgb: { r: number; g: number; b: number };
  mmPerHour: number;
}[] = [
  { rgb: { r: 0, g: 118, b: 78 }, mmPerHour: 0.103 },
  { rgb: { r: 0, g: 159, b: 15 }, mmPerHour: 0.244 },
  { rgb: { r: 104, g: 203, b: 0 }, mmPerHour: 0.613 },
  { rgb: { r: 245, g: 224, b: 0 }, mmPerHour: 1.454 },
  { rgb: { r: 255, g: 101, b: 34 }, mmPerHour: 3.651 },
  { rgb: { r: 250, g: 0, b: 0 }, mmPerHour: 8.66 },
  { rgb: { r: 150, g: 0, b: 0 }, mmPerHour: 21.752 },
  { rgb: { r: 94, g: 0, b: 0 }, mmPerHour: 36.5 },
];

const scale = PROBE_SCALES.precip;
const spec = LEGENDS.precip as GradientLegendSpec;

/** Run a rendered colour through the production inversion, as the probe does. */
function invertToMmPerHour(rgb: {
  r: number;
  g: number;
  b: number;
}): number | null {
  const pos = invertColormap(rgb, buildColormapLut(spec.stops));
  return pos === null ? null : scaleValue(pos, scale);
}

describe("precipitation legend ↔ the GIBS ramp it inverts", () => {
  it("recovers every sampled ramp colour to within 15 percent", () => {
    for (const { rgb, mmPerHour } of GIBS_RAMP) {
      const got = invertToMmPerHour(rgb);
      expect(got, `${mmPerHour} mm/hr was rejected as no-data`).not.toBeNull();
      expect(
        Math.abs(got! - mmPerHour) / mmPerHour,
        `${mmPerHour} mm/hr inverted to ${got?.toFixed(3)}`
      ).toBeLessThan(0.15);
    }
  });

  it("does not read a mid-range yellow as almost no rain", () => {
    const yellow = { r: 245, g: 224, b: 0 }; // about 1.45 mm/hr
    const got = invertToMmPerHour(yellow);
    expect(got).not.toBeNull();
    expect(got!).toBeGreaterThan(1);
  });

  it("rejects no sampled ramp colour as no-data", () => {
    const rejected = GIBS_RAMP.filter(
      ({ rgb }) => invertToMmPerHour(rgb) === null
    );
    expect(rejected).toEqual([]);
    expect(MEASURED_INVERSION.precip.nulls).toBe(0);
  });

  it("keeps the stops ordered and spanning the full 0..1 bar", () => {
    const positions = spec.stops.map((s) => s.at);
    expect(positions[0]).toBe(0);
    expect(positions[positions.length - 1]).toBe(1);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });

  it("says green is light rain and red is heavy rain", () => {
    expect(spec.interpretationNote).toBeTruthy();
    expect(spec.interpretationNote!.toLowerCase()).toContain("red");
    expect(spec.reading?.toLowerCase()).toContain("green is light rain");
    expect(spec.stops[0].color).toBe("#00764e");
    expect(spec.stops[spec.stops.length - 1].color).toBe("#5e0000");
  });
});
