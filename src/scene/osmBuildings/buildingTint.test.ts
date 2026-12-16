import { describe, expect, it } from "vitest";
import { facadeKind } from "./buildingFacade";
import { buildingTint, parseHexColour, parseOsmColour } from "./buildingTint";

describe("buildingTint", () => {
  it("keeps brick warm and glass cooler than the wall", () => {
    const found: {
      brick?: ReturnType<typeof buildingTint>;
      glass?: ReturnType<typeof buildingTint>;
    } = {};
    for (let seed = 0; seed < 400; seed++) {
      const kind = facadeKind(40, seed);
      if (kind === 0 && !found.brick)
        found.brick = buildingTint(40, seed, null);
      if (kind === 2 && !found.glass)
        found.glass = buildingTint(40, seed, null);
    }
    expect(found.brick).toBeDefined();
    expect(found.glass).toBeDefined();
    const brick = found.brick!;
    const glass = found.glass!;
    expect(brick.r - brick.b).toBeGreaterThan(0.18);
    expect(brick.r - brick.b).toBeLessThan(0.5);
    expect(brick.r).toBeGreaterThan(brick.g);
    expect(brick.r).toBeLessThan(0.86);
    expect(glass.b).toBeGreaterThan(glass.r + 0.05);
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
