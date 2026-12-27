import { describe, expect, it } from "vitest";
import {
  clampReadoutAboveFloor,
  placeReadout,
  type ReadoutBox,
} from "./readoutPlace";

const box = (
  left: number,
  top: number,
  right: number,
  bottom: number
): ReadoutBox => ({ left, top, right, bottom });

function overlaps(a: ReadoutBox, b: ReadoutBox): boolean {
  return (
    a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
  );
}

describe("placeReadout", () => {
  const brand = box(32, 32, 235, 68);
  const search = box(1100, 20, 1420, 56);
  const pill = { width: 253, height: 29 };

  it("parks a pill that would cover the wordmark in the row under it", () => {
    const placed = placeReadout({
      cursorX: 90,
      cursorY: 48,
      ...pill,
      viewportWidth: 1440,
      viewportHeight: 900,
      obstacles: [brand, search],
    });
    const pillBox = box(
      placed.left,
      placed.top,
      placed.left + pill.width,
      placed.top + pill.height
    );
    expect(overlaps(pillBox, brand)).toBe(false);
    expect(overlaps(pillBox, search)).toBe(false);
    expect(placed.top).toBeGreaterThanOrEqual(brand.bottom + 10);
    expect(placed.left).toBe(brand.left);
    expect(placed.stackFloor).toBeGreaterThan(pillBox.bottom);
  });

  it("leaves a pill in the middle of the view next to the pointer", () => {
    const placed = placeReadout({
      cursorX: 700,
      cursorY: 450,
      ...pill,
      viewportWidth: 1440,
      viewportHeight: 900,
      obstacles: [brand, search],
    });
    expect(placed.left).toBe(714);
    expect(placed.top).toBe(464);
    expect(placed.stackFloor).toBe(0);
  });

  it("drops the phone pill under the search instead of onto the wordmark", () => {
    const phoneBrand = box(12, 12, 135, 37);
    const phoneSearch = box(12, 38, 328, 74);
    const placed = placeReadout({
      cursorX: 60,
      cursorY: 24,
      width: 220,
      height: 32,
      viewportWidth: 390,
      viewportHeight: 844,
      obstacles: [phoneBrand, phoneSearch],
    });
    const pillBox = box(
      placed.left,
      placed.top,
      placed.left + 220,
      placed.top + 32
    );
    expect(overlaps(pillBox, phoneBrand)).toBe(false);
    expect(overlaps(pillBox, phoneSearch)).toBe(false);
    expect(placed.top).toBeGreaterThanOrEqual(phoneSearch.bottom + 10);
  });

  it("steps past a close-up banner that shares the left column", () => {
    const study = box(20, 20, 400, 90);
    const placed = placeReadout({
      cursorX: 90,
      cursorY: 48,
      ...pill,
      viewportWidth: 1440,
      viewportHeight: 900,
      obstacles: [brand, study],
    });
    const pillBox = box(
      placed.left,
      placed.top,
      placed.left + pill.width,
      placed.top + pill.height
    );
    expect(overlaps(pillBox, brand)).toBe(false);
    expect(overlaps(pillBox, study)).toBe(false);
    expect(placed.top).toBeGreaterThanOrEqual(study.bottom + 10);
  });

  it("lifts a phone pill that would sit on the dock or the credits", () => {
    const dockTop = 620;
    const pillHeight = 32;
    const placed = placeReadout({
      cursorX: 180,
      cursorY: 600,
      width: 240,
      height: pillHeight,
      viewportWidth: 390,
      viewportHeight: 844,
      obstacles: [],
    });
    expect(placed.top + pillHeight).toBeGreaterThan(dockTop);
    const clamped = clampReadoutAboveFloor({
      top: placed.top,
      height: pillHeight,
      floor: dockTop,
    });
    expect(clamped.fits).toBe(true);
    expect(clamped.top + pillHeight).toBeLessThanOrEqual(dockTop - 10);
  });

  it("says a phone pill cannot fit when the dock fills the screen", () => {
    const clamped = clampReadoutAboveFloor({
      top: 40,
      height: 32,
      floor: 40,
    });
    expect(clamped.fits).toBe(false);
  });
});
