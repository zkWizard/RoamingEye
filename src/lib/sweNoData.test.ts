import { describe, expect, it } from "vitest";
import { buildColormapLut, invertColormap } from "./probe";
import { LEGENDS } from "./legend";
import { isSweNoDataColor, SWE_NO_DATA_COLORS } from "./sweNoData";

describe("snow water equivalent no-data flags", () => {
  it("treats every published flag colour as no value", () => {
    for (const color of SWE_NO_DATA_COLORS) {
      expect(isSweNoDataColor(color), `${color.r},${color.g},${color.b}`).toBe(
        true
      );
    }
  });

  it("does not treat a ramp colour as a flag", () => {
    expect(isSweNoDataColor({ r: 183, g: 0, b: 195 })).toBe(false); // 1 mm
    expect(isSweNoDataColor({ r: 254, g: 254, b: 254 })).toBe(false); // 120+
  });

  it("keeps ice and no-data greys from reading as 120 mm", () => {
    const spec = LEGENDS.swe;
    expect(spec.kind === "classes").toBe(false);
    if (spec.kind === "classes") return;
    const lut = buildColormapLut(spec.stops);
    // Without the flag check, ice grey sits inside the no-data distance of
    // the top white and would invert to the deep end of the scale.
    expect(invertColormap({ r: 240, g: 240, b: 240 }, lut)).not.toBeNull();
    expect(isSweNoDataColor({ r: 240, g: 240, b: 240 })).toBe(true);
    expect(isSweNoDataColor({ r: 220, g: 220, b: 220 })).toBe(true);
  });
});
