import { describe, expect, it } from "vitest";
import {
  LEFT_RAIL_HISTORY_SLOT,
  leftRailLayout,
  phonePlaceCardMaxHeight,
} from "./leftRailStack";

describe("leftRailLayout", () => {
  const desk = {
    viewportWidth: 1440,
    viewportHeight: 900,
    floorTop: 76,
    exploreBottom: 167,
    placeHeight: 275,
    compassTop: 672,
    historyOpen: true,
  };

  it("starts the place card below Explore and the history card below the place card", () => {
    const layout = leftRailLayout(desk);
    expect(layout).not.toBeNull();
    expect(layout!.placeTop).toBe(177);
    expect(layout!.placeMaxHeight).toBeGreaterThan(188);
    expect(layout!.historyTop).toBeGreaterThan(
      layout!.placeTop + Math.min(275, layout!.placeMaxHeight ?? 275)
    );
    expect(layout!.historyMaxHeight).toBeGreaterThanOrEqual(
      LEFT_RAIL_HISTORY_SLOT
    );
    expect(layout!.historyTop + layout!.historyMaxHeight).toBeLessThanOrEqual(
      672 - 10
    );
  });

  it("keeps the history card above the compass on a short laptop", () => {
    const layout = leftRailLayout({
      ...desk,
      viewportWidth: 1280,
      viewportHeight: 800,
      compassTop: 572,
    });
    expect(layout!.historyTop + layout!.historyMaxHeight).toBeLessThanOrEqual(
      572 - 10
    );
    expect(layout!.historyMaxHeight).toBeGreaterThanOrEqual(72);
  });

  it("moves the place card up when Explore is hidden", () => {
    const layout = leftRailLayout({ ...desk, exploreBottom: null });
    expect(layout!.placeTop).toBe(76);
    expect(layout!.historyTop).toBeGreaterThan(76);
  });

  it("leaves the phone stack alone", () => {
    expect(
      leftRailLayout({ ...desk, viewportWidth: 390, viewportHeight: 844 })
    ).toBeNull();
  });

  it("starts the place card below a Then vs Now caption", () => {
    const layout = leftRailLayout({ ...desk, stackBottom: 256 });
    expect(layout!.placeTop).toBe(266);
    expect(layout!.historyTop).toBeGreaterThan(266);
  });

  it("caps the history card above the compass when the place card is missing", () => {
    const layout = leftRailLayout({
      ...desk,
      viewportWidth: 1280,
      viewportHeight: 800,
      placeHeight: 0,
      compassTop: 544,
      historyOpen: true,
    });
    expect(layout).not.toBeNull();
    expect(layout!.historyTop + layout!.historyMaxHeight).toBeLessThanOrEqual(
      544 - 10
    );
  });

  it("caps a tall place card above the compass when history is closed", () => {
    const layout = leftRailLayout({
      ...desk,
      viewportHeight: 720,
      placeHeight: 420,
      compassTop: 464,
      historyOpen: false,
    });
    expect(layout!.placeMaxHeight).not.toBeNull();
    expect(
      layout!.placeTop + (layout!.placeMaxHeight ?? 0)
    ).toBeLessThanOrEqual(464 - 10);
  });
});

describe("phonePlaceCardMaxHeight", () => {
  it("stops the Austin card above the N button", () => {
    expect(
      phonePlaceCardMaxHeight({
        placeTop: 260,
        compassTop: 531,
        dockTop: 714,
      })
    ).toBe(261);
  });

  it("uses the dock when the camera stack is hidden", () => {
    expect(
      phonePlaceCardMaxHeight({
        placeTop: 260,
        compassTop: null,
        dockTop: 714,
      })
    ).toBe(444);
  });

  it("leaves the stylesheet cap when neither floor is on screen", () => {
    expect(
      phonePlaceCardMaxHeight({
        placeTop: 260,
        compassTop: null,
        dockTop: null,
      })
    ).toBeNull();
  });
});
