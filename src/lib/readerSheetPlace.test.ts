import { describe, expect, it } from "vitest";
import {
  placeReaderSheet,
  placeSaveVideoSheet,
  rectsOverlap,
  sheetRect,
  type Rect,
} from "./readerSheetPlace";

function gap(a: Rect, b: Rect): number {
  const vertical =
    a.bottom <= b.top
      ? b.top - a.bottom
      : a.top >= b.bottom
        ? a.top - b.bottom
        : 0;
  return vertical;
}

describe("placeReaderSheet", () => {
  it("clears the phone dock and the N, 3D, and Orbit column", () => {
    const view = { width: 390, height: 844 };
    const dock: Rect = { top: 640, right: 390, bottom: 844, left: 0 };
    const tilt: Rect = { top: 470, right: 110, bottom: 628, left: 8 };
    const place = placeReaderSheet(view, {
      dock,
      tilt,
      headerBottom: 96,
    });
    const sheet = sheetRect(view.height, place);
    expect(rectsOverlap(sheet, dock)).toBe(false);
    expect(rectsOverlap(sheet, tilt)).toBe(false);
    expect(gap(sheet, tilt)).toBeGreaterThanOrEqual(12);
    expect(gap(sheet, dock)).toBeGreaterThanOrEqual(12);
    expect(sheet.top).toBeGreaterThanOrEqual(96);
    expect(sheet.left).toBeGreaterThanOrEqual(0);
    expect(sheet.right).toBeLessThanOrEqual(390);
  });

  it("clears a laptop dock and the button row on the left", () => {
    const view = { width: 1440, height: 900 };
    const dock: Rect = { top: 698, right: 1440, bottom: 900, left: 0 };
    const tilt: Rect = { top: 736, right: 213, bottom: 780, left: 20 };
    const place = placeReaderSheet(view, {
      dock,
      tilt,
      headerBottom: 88,
    });
    const sheet = sheetRect(view.height, place);
    expect(rectsOverlap(sheet, dock)).toBe(false);
    expect(rectsOverlap(sheet, tilt)).toBe(false);
    expect(gap(sheet, dock)).toBeGreaterThanOrEqual(12);
    expect(place.width).toBeLessThanOrEqual(360);
  });

  it("ignores a hidden button row", () => {
    const view = { width: 390, height: 844 };
    const dock: Rect = { top: 700, right: 390, bottom: 844, left: 0 };
    const place = placeReaderSheet(view, {
      dock,
      tilt: { top: 0, right: 0, bottom: 0, left: 0 },
      headerBottom: 80,
    });
    const sheet = sheetRect(view.height, place);
    expect(sheet.bottom).toBeLessThanOrEqual(dock.top - 12);
  });
});

describe("placeSaveVideoSheet", () => {
  it("parks a laptop Save video card on the left, under Explore and above the camera buttons", () => {
    const view = { width: 1280, height: 800 };
    const dock: Rect = { top: 620, right: 1280, bottom: 800, left: 0 };
    const tilt: Rect = { top: 544, right: 280, bottom: 588, left: 16 };
    const explore: Rect = { top: 75, right: 430, bottom: 118, left: 16 };
    const place = placeSaveVideoSheet(view, {
      dock,
      tilt,
      explore,
      headerBottom: 72,
    });
    const sheet = sheetRect(view.height, place);
    expect(place.left).toBe(16);
    expect(sheet.right).toBeLessThan(view.width / 2);
    expect(sheet.top).toBeGreaterThanOrEqual(explore.bottom);
    expect(sheet.bottom).toBeLessThanOrEqual(tilt.top);
    expect(rectsOverlap(sheet, explore)).toBe(false);
    expect(rectsOverlap(sheet, tilt)).toBe(false);
    expect(rectsOverlap(sheet, dock)).toBe(false);
  });

  it("makes a phone Save video card a full-width strip above the timeline", () => {
    const view = { width: 390, height: 844 };
    const dock: Rect = { top: 640, right: 390, bottom: 844, left: 0 };
    const explore: Rect = { top: 118, right: 378, bottom: 168, left: 12 };
    const place = placeSaveVideoSheet(view, {
      dock,
      explore,
      headerBottom: 96,
    });
    const sheet = sheetRect(view.height, place);
    expect(place.left).toBe(12);
    expect(place.width).toBe(366);
    expect(sheet.bottom).toBeLessThanOrEqual(dock.top - 12);
    expect(sheet.top).toBeGreaterThanOrEqual(explore.bottom);
    expect(place.maxHeight).toBeLessThanOrEqual(280);
    expect(rectsOverlap(sheet, dock)).toBe(false);
  });

  it("keeps a laptop Save video card off the Draw region card", () => {
    const view = { width: 1280, height: 800 };
    const dock: Rect = { top: 620, right: 1280, bottom: 800, left: 0 };
    const tilt: Rect = { top: 544, right: 280, bottom: 588, left: 16 };
    const explore: Rect = { top: 75, right: 430, bottom: 118, left: 16 };
    const draw: Rect = { top: 126, right: 416, bottom: 420, left: 16 };
    const place = placeSaveVideoSheet(view, {
      dock,
      tilt,
      explore,
      draw,
      headerBottom: 72,
    });
    const sheet = sheetRect(view.height, place);
    expect(rectsOverlap(sheet, draw)).toBe(false);
    expect(sheet.left).toBeGreaterThanOrEqual(draw.right);
  });

  it("keeps a phone Save video card above the Draw region card", () => {
    const view = { width: 390, height: 844 };
    const dock: Rect = { top: 640, right: 390, bottom: 844, left: 0 };
    const explore: Rect = { top: 118, right: 378, bottom: 168, left: 12 };
    const draw: Rect = { top: 520, right: 382, bottom: 700, left: 8 };
    const place = placeSaveVideoSheet(view, {
      dock,
      explore,
      draw,
      headerBottom: 96,
    });
    const sheet = sheetRect(view.height, place);
    expect(rectsOverlap(sheet, draw)).toBe(false);
    expect(sheet.bottom).toBeLessThanOrEqual(draw.top);
  });
});
