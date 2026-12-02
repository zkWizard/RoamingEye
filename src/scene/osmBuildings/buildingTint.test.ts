import { describe, expect, it } from "vitest";
import { buildingTint, parseHexColour, parseOsmColour } from "./buildingTint";

describe("buildingTint", () => {
  it("keeps short buildings warmer than tall ones", () => {
    const low = buildingTint(8, 3, null);
    const high = buildingTint(220, 3, null);
    expect(low.r).toBeGreaterThan(low.b);
    expect(high.b).toBeGreaterThan(high.r);
    expect(low.r).toBeGreaterThan(high.r);
  });

  it("stays in a mid range so blocks are not white or black", () => {
    for (const height of [4, 40, 180, 400]) {
      const color = buildingTint(height, height * 13, "#d65757");
      for (const channel of [color.r, color.g, color.b]) {
        expect(channel).toBeGreaterThanOrEqual(0.32);
        expect(channel).toBeLessThanOrEqual(0.86);
      }
    }
  });

  it("reads hex and a few colour names", () => {
    expect(parseHexColour("#abc")).toEqual({
      r: 170 / 255,
      g: 187 / 255,
      b: 204 / 255,
    });
    expect(parseHexColour("red")).toBeNull();
    expect(parseOsmColour("beige")?.r).toBeGreaterThan(0.7);
    expect(parseOsmColour("#112233")).toEqual({
      r: 0x11 / 255,
      g: 0x22 / 255,
      b: 0x33 / 255,
    });
  });
});
