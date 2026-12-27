import { describe, expect, it } from "vitest";
import {
  bandCenter,
  nearerPick,
  pickPointForBand,
  placeFitsBand,
  placeMiss,
  screenToNdc,
} from "./frame";

const phoneBand = { left: 12, top: 120, right: 378, bottom: 430 };

describe("extreme framing", () => {
  it("treats a place under the card as outside the open map", () => {
    expect(placeFitsBand({ x: 195, y: 520 }, phoneBand)).toBe(false);
    expect(placeFitsBand({ x: 195, y: 270 }, phoneBand)).toBe(true);
  });

  it("picks the ground that will slide the place into the open map", () => {
    const place = { x: 195, y: 520 };
    const view = { x: 195, y: 422 };
    const pick = pickPointForBand(place, phoneBand, view);
    const target = bandCenter(phoneBand);
    expect(pick.x).toBeCloseTo(view.x - target.x + place.x, 5);
    expect(pick.y).toBeCloseTo(view.y - target.y + place.y, 5);
    expect(pick.y).toBeGreaterThan(place.y);
  });

  it("steps a missed pick back toward the middle of the view", () => {
    const pick = { x: 195, y: 700 };
    const view = { x: 195, y: 422 };
    expect(nearerPick(pick, view, 1)).toEqual(pick);
    expect(nearerPick(pick, view, 0.5)).toEqual({ x: 195, y: 561 });
  });

  it("maps canvas pixels to pick coordinates", () => {
    const ndc = screenToNdc({ x: 195, y: 422 }, 390, 844);
    expect(ndc.x).toBeCloseTo(0, 5);
    expect(ndc.y).toBeCloseTo(0, 5);
  });

  it("scores a place nearer the open map as a smaller miss", () => {
    const near = placeMiss({ x: 195, y: 200 }, phoneBand);
    const far = placeMiss({ x: 56, y: 530 }, phoneBand);
    expect(near).toBeLessThan(far);
  });
});
