import { describe, expect, it } from "vitest";
import {
  boxesOverlap,
  tiltLiftToClearDock,
  type LayoutBox,
} from "./dockClearance";

const rainDock1440: LayoutBox = {
  left: 290,
  top: 616,
  right: 1150,
  bottom: 798,
};

const tilt1440: LayoutBox = {
  left: 20,
  top: 672,
  right: 327,
  bottom: 716,
};

describe("tiltLiftToClearDock", () => {
  it("lifts the camera row when Rain and snow covers Orbit here at 1440", () => {
    expect(boxesOverlap(tilt1440, rainDock1440)).toBe(true);
    const lift = tiltLiftToClearDock({
      viewportWidth: 1440,
      viewportHeight: 900,
      tilt: tilt1440,
      dock: rainDock1440,
    });
    expect(lift).toBe(716 - (616 - 8));
    const lifted = {
      ...tilt1440,
      top: tilt1440.top - lift,
      bottom: tilt1440.bottom - lift,
    };
    expect(boxesOverlap(lifted, rainDock1440)).toBe(false);
  });

  it("lifts farther on a 1280 window where the card starts farther left", () => {
    const tilt: LayoutBox = {
      left: 20,
      top: 572,
      right: 327,
      bottom: 616,
    };
    const dock: LayoutBox = {
      left: 210,
      top: 516,
      right: 1070,
      bottom: 698,
    };
    const lift = tiltLiftToClearDock({
      viewportWidth: 1280,
      viewportHeight: 800,
      tilt,
      dock,
    });
    expect(lift).toBeGreaterThan(90);
    expect(
      boxesOverlap(
        { ...tilt, top: tilt.top - lift, bottom: tilt.bottom - lift },
        dock
      )
    ).toBe(false);
  });

  it("keeps the same lift after the row has already moved up", () => {
    const first = tiltLiftToClearDock({
      viewportWidth: 1440,
      viewportHeight: 900,
      tilt: tilt1440,
      dock: rainDock1440,
    });
    const lifted = {
      ...tilt1440,
      top: tilt1440.top - first,
      bottom: tilt1440.bottom - first,
    };
    expect(
      tiltLiftToClearDock({
        viewportWidth: 1440,
        viewportHeight: 900,
        tilt: lifted,
        dock: rainDock1440,
        currentLift: first,
      })
    ).toBe(first);
  });

  it("leaves a wide window alone when the card already clears the buttons", () => {
    const tilt: LayoutBox = {
      left: 20,
      top: 672,
      right: 327,
      bottom: 716,
    };
    const dock: LayoutBox = {
      left: 530,
      top: 616,
      right: 1390,
      bottom: 798,
    };
    expect(
      tiltLiftToClearDock({
        viewportWidth: 1920,
        viewportHeight: 900,
        tilt,
        dock,
      })
    ).toBe(0);
  });

  it("does not move the phone stack", () => {
    expect(
      tiltLiftToClearDock({
        viewportWidth: 390,
        viewportHeight: 844,
        tilt: { left: 7, top: 414, right: 113, bottom: 607 },
        dock: { left: 8, top: 620, right: 382, bottom: 794 },
      })
    ).toBe(0);
  });
});
