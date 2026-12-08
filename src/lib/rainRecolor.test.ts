import { describe, expect, it } from "vitest";
import { LEGENDS, type GradientLegendSpec } from "./legend";
import { snapshotColormapEntries } from "./gibsColormapSnapshot";
import { RAIN_GIBS_STOPS } from "./rainInversion";
import { RAIN_MATCH_DISTANCE, recolorRainRgba } from "./rainRecolor";
import { NO_DATA_DISTANCE } from "./probe";
import { LAYERS } from "./timeline";

const spec = LEGENDS.precip as GradientLegendSpec;

function hex(color: string): { r: number; g: number; b: number } {
  const n = parseInt(color.replace("#", ""), 16);
  return { r: (n >> 16) & 0xff, g: (n >> 8) & 0xff, b: n & 0xff };
}

function fromBlack(color: string): number {
  const { r, g, b } = hex(color);
  return Math.hypot(r, g, b);
}

function paint(r: number, g: number, b: number, a = 255): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray([r, g, b, a]);
  recolorRainRgba(rgba);
  return rgba;
}

describe("rain display colours", () => {
  it("reads as blue, then purple, then white, and stays clear of black", () => {
    const stops = spec.stops.map((stop) => hex(stop.color));
    for (const stop of spec.stops) {
      expect(fromBlack(stop.color)).toBeGreaterThan(NO_DATA_DISTANCE + 30);
    }
    const light = stops[0];
    expect(light.b).toBeGreaterThan(light.g);
    expect(light.b).toBeGreaterThan(light.r);
    expect(light.g > light.r && light.g > light.b).toBe(false);
    const heavy = stops[stops.length - 1];
    expect(heavy.r).toBeGreaterThan(230);
    expect(heavy.g).toBeGreaterThan(230);
    expect(heavy.b).toBeGreaterThan(230);
    for (const stop of stops) {
      expect(stop.g > stop.r && stop.g > stop.b).toBe(false);
    }
  });

  it("keeps the NASA ramp for inversion, including the red that clears black", () => {
    expect(RAIN_GIBS_STOPS[0].color).toBe("#00764e");
    expect(RAIN_GIBS_STOPS[RAIN_GIBS_STOPS.length - 1].color).toBe("#5e0000");
    expect(fromBlack("#5e0000")).toBeGreaterThan(NO_DATA_DISTANCE);
    expect(fromBlack("#390000")).toBeLessThan(NO_DATA_DISTANCE);
  });

  it("says the short about text in two or three sentences", () => {
    const sentences = LAYERS.precip.description
      .split(/(?<=\.)\s+/)
      .filter((part) => part.length > 0);
    expect(sentences.length).toBeGreaterThanOrEqual(2);
    expect(sentences.length).toBeLessThanOrEqual(3);
    expect(LAYERS.precip.description).not.toMatch(/\u2014/);
    expect(spec.reading).not.toMatch(/green is light rain/i);
    expect(spec.reading?.toLowerCase()).toContain("blue is light rain");
    expect(spec.interpretationNote?.toLowerCase()).toContain("white");
  });
});

describe("rain pixel repaint", () => {
  it("turns every published rain colour into the display ramp", () => {
    for (const entry of snapshotColormapEntries("precip")) {
      const painted = paint(entry.rgb.r, entry.rgb.g, entry.rgb.b);
      const dist = Math.hypot(painted[0], painted[1], painted[2]);
      expect(dist).toBeGreaterThan(NO_DATA_DISTANCE + 30);
      const unchanged =
        painted[0] === entry.rgb.r &&
        painted[1] === entry.rgb.g &&
        painted[2] === entry.rgb.b;
      expect(unchanged).toBe(false);
    }
  });

  it("turns the light-rain green into a blue, and the darkest red into white", () => {
    const light = paint(0, 118, 78);
    expect(light[2]).toBeGreaterThan(light[1]);
    expect(light[2]).toBeGreaterThan(light[0]);
    const heavy = paint(57, 0, 0);
    expect(heavy[0]).toBeGreaterThan(230);
    expect(heavy[1]).toBeGreaterThan(230);
    expect(heavy[2]).toBeGreaterThan(230);
  });

  it("leaves black, snow blue, and transparent pixels alone", () => {
    expect([...paint(0, 0, 0)]).toEqual([0, 0, 0, 255]);
    expect([...paint(12, 12, 12)]).toEqual([12, 12, 12, 255]);
    expect([...paint(200, 220, 240)]).toEqual([200, 220, 240, 255]);
    expect([...paint(0, 118, 78, 0)]).toEqual([0, 118, 78, 0]);
  });

  it("still recognises a JPEG-noisy light rain pixel", () => {
    const noisy = paint(8, 110, 86);
    expect(noisy[2]).toBeGreaterThan(noisy[1]);
    expect(RAIN_MATCH_DISTANCE).toBeLessThan(NO_DATA_DISTANCE);
  });
});
