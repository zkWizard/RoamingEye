import { describe, expect, it } from "vitest";
import { capitalCloseDistance, viewDistanceForBox, viewFromFix } from "./view";

describe("country globe framing", () => {
  it("pulls back farther for a wide country than for a small one", () => {
    const japan = viewDistanceForBox([31, 45.6, 129.4, 145.5], 38);
    const singapore = viewDistanceForBox([1.2, 1.5, 103.6, 104.1], 1.3);
    const unitedStates = viewDistanceForBox([25, 49, -125, -67], 37);
    expect(singapore).toBeLessThan(japan);
    expect(japan).toBeLessThan(unitedStates);
    expect(singapore).toBeGreaterThanOrEqual(1.22);
    expect(unitedStates).toBeLessThanOrEqual(4.2);
  });

  it("uses the outline centre for the camera target", () => {
    const view = viewFromFix({
      lat: 36.2,
      lon: 138.2,
      boundingBox: [31, 45.6, 129.4, 145.5],
    });
    expect(view.lat).toBe(36.2);
    expect(view.lon).toBe(138.2);
    expect(view.distance).toBeGreaterThan(1.2);
  });

  it("shifts a laptop frame into the open part of the screen", () => {
    const plain = viewFromFix({
      lat: 38,
      lon: 138,
      boundingBox: [31, 45.6, 129.4, 145.5],
    });
    const framed = viewFromFix(
      {
        lat: 38,
        lon: 138,
        boundingBox: [31, 45.6, 129.4, 145.5],
      },
      {
        fovDeg: 45,
        aspect: 1280 / 800,
        occlude: { top: 0.22, right: 0.02, bottom: 0.28, left: 0.34 },
        padding: 0.04,
      }
    );
    expect(framed.distance).toBeGreaterThan(plain.distance);
    expect(framed.lon).toBeLessThan(plain.lon);
  });

  it("keeps a capital close-up above the globe surface", () => {
    expect(capitalCloseDistance()).toBeGreaterThan(1);
  });
});
