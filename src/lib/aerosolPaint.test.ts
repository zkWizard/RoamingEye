import { describe, expect, it } from "vitest";
import { aerosolHazeAlpha, paintAerosolRgba } from "./aerosolPaint";
import { LEGENDS, type GradientLegendSpec, type LegendStop } from "./legend";
import { AEROSOL_PROBE_STOPS, inversionStops } from "./rainInversion";

const stops = (LEGENDS.aerosol as GradientLegendSpec).stops;

function hex(color: string): { r: number; g: number; b: number } {
  const n = parseInt(color.replace("#", ""), 16);
  return { r: (n >> 16) & 0xff, g: (n >> 8) & 0xff, b: n & 0xff };
}

/** Same sampling the painter uses, so a flat field has to match the bar. */
function barColor(at: number): { r: number; g: number; b: number } {
  const colors = stops.map((stop) => hex(stop.color));
  let hi = stops.findIndex((stop) => stop.at >= at);
  if (hi < 0) hi = stops.length - 1;
  const lo = Math.max(0, hi === 0 ? 0 : hi - 1);
  const span = stops[hi].at - stops[lo].at;
  const f = span > 0 ? (at - stops[lo].at) / span : 0;
  return {
    r: Math.round(colors[lo].r + (colors[hi].r - colors[lo].r) * f),
    g: Math.round(colors[lo].g + (colors[hi].g - colors[lo].g) * f),
    b: Math.round(colors[lo].b + (colors[hi].b - colors[lo].b) * f),
  };
}

function fill(
  width: number,
  height: number,
  pixel: (x: number) => [number, number, number]
): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [r, g, b] = pixel(x);
      const i = (y * width + x) * 4;
      rgba[i] = r;
      rgba[i + 1] = g;
      rgba[i + 2] = b;
      rgba[i + 3] = 255;
    }
  }
  return rgba;
}

function rgb(rgba: Uint8ClampedArray, x: number): number[] {
  const i = x * 4;
  return [rgba[i], rgba[i + 1], rgba[i + 2]];
}

describe("smoke and dust paint", () => {
  it("paints a flat field with the colour the bar shows for that haze", () => {
    const clear = fill(4, 2, () => [255, 247, 188]);
    paintAerosolRgba(clear, 4, 2);
    expect(rgb(clear, 0)).toEqual([
      barColor(0).r,
      barColor(0).g,
      barColor(0).b,
    ]);

    const thick = fill(4, 2, () => [102, 37, 6]);
    paintAerosolRgba(thick, 4, 2);
    const top = barColor(1);
    expect(rgb(thick, 0)).toEqual([top.r, top.g, top.b]);
    expect(rgb(thick, 3)).toEqual([top.r, top.g, top.b]);
    expect(clear[3]).toBe(0);
    expect(thick[3]).toBe(255);
  });

  it("lets a light haze tint the photo and keeps a thick column denser", () => {
    // NASA colour for about 0.30 optical thickness.
    const haze = fill(4, 2, () => [254, 178, 63]);
    paintAerosolRgba(haze, 4, 2);
    expect(haze[3]).toBeGreaterThan(40);
    expect(haze[3]).toBeLessThan(160);

    const thick = fill(4, 2, () => [102, 37, 6]);
    paintAerosolRgba(thick, 4, 2);
    expect(thick[3]).toBeGreaterThan(haze[3]);
    expect(thick[3]).toBe(255);
  });

  it("paints a light haze pale yellow and a thick column deep brown", () => {
    // NASA colour for about 0.25 optical thickness (byte 71).
    const light = fill(4, 2, () => [254, 190, 74]);
    paintAerosolRgba(light, 4, 2);
    const at = 71 / 255;
    const pale = barColor(at);
    expect(rgb(light, 0)).toEqual([pale.r, pale.g, pale.b]);
    expect(pale.g).toBeGreaterThan(160);

    const heavy = fill(4, 2, () => [102, 37, 6]);
    paintAerosolRgba(heavy, 4, 2);
    const dark = barColor(1);
    expect(rgb(heavy, 0)).toEqual([dark.r, dark.g, dark.b]);
    expect(dark.g).toBeLessThan(80);
    expect(light[1]).toBeGreaterThan(heavy[1]);
  });

  it("keeps the picture card opaque, because it has no photo behind it", () => {
    const clear = fill(2, 1, () => [255, 247, 188]);
    paintAerosolRgba(clear, 2, 1, 180, true);
    expect(clear[3]).toBe(255);
  });

  it("feathers a hard step and leaves the far side alone", () => {
    const width = 360;
    const rgba = fill(width, 4, (x) =>
      x < 180 ? [255, 247, 188] : [102, 37, 6]
    );
    paintAerosolRgba(rgba, width, 4, 1);
    const clear = barColor(0);
    const dark = barColor(1);
    expect(rgb(rgba, 0)).toEqual([clear.r, clear.g, clear.b]);
    expect(rgb(rgba, width - 1)).toEqual([dark.r, dark.g, dark.b]);
    const before = rgb(rgba, 179)[0];
    const edge = rgb(rgba, 180)[0];
    expect(before).toBeLessThan(clear.r);
    expect(before).toBeGreaterThan(edge);
    expect(edge).toBeGreaterThan(dark.r);

    const alphas = Array.from({ length: width }, (_, x) => rgba[x * 4 + 3]);
    expect(alphas[0]).toBe(0);
    expect(alphas[width - 1]).toBe(255);
    const first = alphas.findIndex((alpha) => alpha > 24);
    const solid = alphas.findIndex((alpha) => alpha > 230);
    expect(first).toBeGreaterThan(0);
    expect(solid - first).toBeGreaterThanOrEqual(3);
  });

  it("raises opacity with concentration and keeps thin haze see-through", () => {
    expect(aerosolHazeAlpha(0)).toBe(0);
    // Byte 34 is optical thickness 0.12, the clear-air floor.
    expect(aerosolHazeAlpha(34)).toBe(0);
    const thin = aerosolHazeAlpha(71);
    const mid = aerosolHazeAlpha(142);
    const thick = aerosolHazeAlpha(198);
    const cap = aerosolHazeAlpha(255);
    expect(thin).toBeGreaterThan(40);
    expect(thin).toBeLessThan(128);
    expect(mid).toBeGreaterThan(thin);
    expect(thick).toBeGreaterThan(mid);
    expect(thick).toBeLessThan(255);
    expect(thick).toBeGreaterThan(190);
    expect(cap).toBe(255);
    const climb = [40, 70, 110, 150, 190, 230, 255].map((byte) =>
      aerosolHazeAlpha(byte)
    );
    for (let i = 1; i < climb.length; i++) {
      expect(climb[i]).toBeGreaterThan(climb[i - 1]);
    }
  });

  it("leaves a pixel that is not haze alone", () => {
    const rgba = new Uint8ClampedArray([255, 0, 255, 255, 10, 20, 30, 0]);
    paintAerosolRgba(rgba, 2, 1);
    expect(Array.from(rgba)).toEqual([255, 0, 255, 255, 10, 20, 30, 0]);
  });
});

describe("haze key", () => {
  it("keeps the probe on the measured ramp, not the colours on the globe", () => {
    const display: LegendStop[] = stops;
    expect(inversionStops("aerosol", display)).toEqual(AEROSOL_PROBE_STOPS);
    expect(AEROSOL_PROBE_STOPS[0].color).toBe("#f5f2e9");
    expect(display[0].color).not.toBe(AEROSOL_PROBE_STOPS[0].color);
    expect(display[display.length - 1].color).toBe("#5c2410");
  });
});
