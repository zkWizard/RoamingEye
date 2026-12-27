import { describe, expect, it } from "vitest";
import {
  WATER_CLOUD,
  WATER_NOT_WATER,
  WATER_OPEN,
  WATER_PARTIAL,
  WATER_SNOW,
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

  it("keys cloud and dark fill out so grey boxes do not cover the land", () => {
    const cloud = pixel(WATER_CLOUD.r, WATER_CLOUD.g, WATER_CLOUD.b);
    const fill = pixel(0, 0, 0);
    const nodataBlue = pixel(0, 0, 127);
    paintWaterRgba(cloud);
    paintWaterRgba(fill);
    paintWaterRgba(nodataBlue);
    expect(cloud[3]).toBe(0);
    expect(fill[3]).toBe(0);
    expect(nodataBlue[3]).toBe(0);
  });

  it("leaves open water, partial water, and snow fully painted", () => {
    const open = pixel(WATER_OPEN.r, WATER_OPEN.g, WATER_OPEN.b);
    const partial = pixel(WATER_PARTIAL.r, WATER_PARTIAL.g, WATER_PARTIAL.b);
    const snow = pixel(WATER_SNOW.r, WATER_SNOW.g, WATER_SNOW.b);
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
