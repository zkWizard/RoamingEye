import { describe, expect, it } from "vitest";
import {
  LEFT_COLUMN_GAP,
  leftColumnMaxHeight,
  leftColumnTop,
  placeCompareLayout,
} from "./leftColumn";

describe("leftColumnTop", () => {
  it("parks a card just below Explore", () => {
    expect(leftColumnTop({ floorTop: 76, exploreBottom: 167 })).toBe(
      167 + LEFT_COLUMN_GAP
    );
  });

  it("uses the floor when Explore is hidden", () => {
    expect(leftColumnTop({ floorTop: 76, exploreBottom: null })).toBe(76);
  });

  it("stays below a caption already in the column", () => {
    expect(
      leftColumnTop({
        floorTop: 76,
        exploreBottom: 167,
        stackBottom: 256,
      })
    ).toBe(266);
  });
});

describe("leftColumnMaxHeight", () => {
  it("stops the card above the compass with a gap", () => {
    expect(leftColumnMaxHeight({ top: 177, floorBottom: 430 })).toBe(
      430 - LEFT_COLUMN_GAP - 177
    );
  });

  it("keeps a minimum height on a short window", () => {
    expect(
      leftColumnMaxHeight({ top: 177, floorBottom: 200, minHeight: 120 })
    ).toBe(120);
  });
});

describe("placeCompareLayout", () => {
  const desk = {
    viewportWidth: 1280,
    viewportHeight: 800,
    floorTop: 76,
    exploreBottom: 167,
    compassTop: 430,
    dockTop: 484,
  };

  it("starts the comparison card below Explore and above the compass", () => {
    const layout = placeCompareLayout(desk);
    expect(layout).not.toBeNull();
    expect(layout!.top).toBe(177);
    expect(layout!.top).toBeGreaterThan(desk.exploreBottom);
    expect(layout!.top + layout!.maxHeight).toBeLessThanOrEqual(
      desk.compassTop - LEFT_COLUMN_GAP
    );
  });

  it("moves the card up when Explore is hidden", () => {
    const layout = placeCompareLayout({ ...desk, exploreBottom: null });
    expect(layout!.top).toBe(76);
  });

  it("leaves the phone sheet alone", () => {
    expect(
      placeCompareLayout({ ...desk, viewportWidth: 390, viewportHeight: 844 })
    ).toBeNull();
  });
});
