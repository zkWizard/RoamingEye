import { describe, expect, it } from "vitest";
import { sampleRegionMonth } from "./regionMonthSample";

describe("sampleRegionMonth", () => {
  const lut = [
    { r: 0, g: 0, b: 0 },
    { r: 255, g: 255, b: 255 },
  ];

  it("averages the same pixels the chart grid asks for", () => {
    const data = new Uint8ClampedArray([
      255, 255, 255, 255, 0, 0, 0, 255, 255, 255, 255, 255, 0, 0, 0, 255,
    ]);
    const sampled = sampleRegionMonth({
      data,
      width: 2,
      pixels: [
        { x: 0, y: 0, weight: 1 },
        { x: 1, y: 0, weight: 1 },
      ],
      lut,
      snowWater: false,
    });
    expect(sampled.value).toBeCloseTo(0.5);
    expect(sampled.validFraction).toBe(1);
  });

  it("treats a clear snow-water pixel as missing", () => {
    const data = new Uint8ClampedArray([0, 0, 0, 0, 255, 255, 255, 255]);
    const sampled = sampleRegionMonth({
      data,
      width: 2,
      pixels: [
        { x: 0, y: 0, weight: 1 },
        { x: 1, y: 0, weight: 1 },
      ],
      lut,
      snowWater: true,
    });
    expect(sampled.value).toBe(1);
    expect(sampled.validFraction).toBe(0.5);
  });
});
