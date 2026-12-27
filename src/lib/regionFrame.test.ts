import { describe, expect, it } from "vitest";
import { bandShiftPx, boxFitsBand, distanceForBand } from "./regionFrame";

describe("region phone frame", () => {
  const band = { top: 200, bottom: 450 };

  it("accepts a box that sits inside the open map", () => {
    expect(boxFitsBand({ top: 240, bottom: 400 }, band)).toBe(true);
  });

  it("rejects a box whose bottom edge sits under the card", () => {
    expect(boxFitsBand({ top: 280, bottom: 460 }, band)).toBe(false);
  });

  it("asks to move the look-at when the box sits low", () => {
    expect(bandShiftPx({ top: 300, bottom: 440 }, band)).toBeGreaterThan(0);
  });

  it("backs the camera off when the box is taller than the open map", () => {
    expect(distanceForBand(280, 250, 1.55)).toBeGreaterThan(1.55);
    expect(distanceForBand(120, 250, 1.55)).toBe(1.55);
  });
});
