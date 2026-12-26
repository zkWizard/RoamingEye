import { describe, expect, it } from "vitest";
import {
  countInViewLoading,
  FOCUS_HINT_SETTLE_MS,
  photoStillSharpening,
} from "./focusHint";

describe("photoStillSharpening", () => {
  const close = {
    metresPerPixel: 40,
    inViewLoading: 3,
    waitingMs: 1200,
    settled: false,
  };

  it("waits while close tiles in view are still loading", () => {
    expect(photoStillSharpening(close)).toBe(true);
  });

  it("hides once the tiles in view have settled", () => {
    expect(photoStillSharpening({ ...close, inViewLoading: 0 })).toBe(false);
  });

  it("hides after the wait cap even if a distant tile is still loading", () => {
    expect(
      photoStillSharpening({ ...close, waitingMs: FOCUS_HINT_SETTLE_MS })
    ).toBe(false);
  });

  it("stays hidden after a stall already settled the wait", () => {
    expect(photoStillSharpening({ ...close, settled: true })).toBe(false);
  });

  it("stays off from a wide view", () => {
    expect(photoStillSharpening({ ...close, metresPerPixel: 800 })).toBe(false);
  });
});

describe("countInViewLoading", () => {
  it("ignores a loading tile the camera cannot see", () => {
    expect(
      countInViewLoading([
        { traversal: { inFrustum: true, used: true } },
        { traversal: { inFrustum: false, used: false } },
      ])
    ).toBe(1);
  });

  it("counts a tile with no view flags so a missing flag cannot hide a real wait", () => {
    expect(countInViewLoading([{}])).toBe(1);
  });
});
