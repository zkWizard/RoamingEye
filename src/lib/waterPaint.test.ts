import { describe, expect, it } from "vitest";
import {
  WATER_CLOUD,
  WATER_CLOUD_ALPHA,
  WATER_NOT_WATER,
  paintWaterRgba,
} from "./waterPaint";

function pixel(r: number, g: number, b: number, a = 255): Uint8ClampedArray {
  return new Uint8ClampedArray([r, g, b, a]);
}

describe("paintWaterRgba", () => {
  it("keys official Not Water white out so the photo can show", () => {
    const rgba = pixel(WATER_NOT_WATER.r, WATER_NOT_WATER.g, WATER_NOT_WATER.b);
    paintWaterRgba(rgba);
    expect(rgba[3]).toBe(0);
  });

  it("keeps cloud visible as a veil, not an opaque grey block", () => {
    const rgba = pixel(WATER_CLOUD.r, WATER_CLOUD.g, WATER_CLOUD.b);
    paintWaterRgba(rgba);
    expect(rgba[0]).toBe(WATER_CLOUD.r);
    expect(rgba[3]).toBe(WATER_CLOUD_ALPHA);
    expect(rgba[3]).toBeGreaterThan(0);
    expect(rgba[3]).toBeLessThan(255);
  });

  it("leaves open water, partial water, and snow fully painted", () => {
    const open = pixel(0, 0, 255);
    const partial = pixel(180, 213, 244);
    const snow = pixel(0, 255, 255);
    paintWaterRgba(open);
    paintWaterRgba(partial);
    paintWaterRgba(snow);
    expect([...open]).toEqual([0, 0, 255, 255]);
    expect([...partial]).toEqual([180, 213, 244, 255]);
    expect([...snow]).toEqual([0, 255, 255, 255]);
  });

  it("does not revive transparent no-data", () => {
    const empty = pixel(0, 0, 0, 0);
    paintWaterRgba(empty);
    expect([...empty]).toEqual([0, 0, 0, 0]);
  });
});
