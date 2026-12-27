import { describe, expect, it } from "vitest";
import { viewDistanceForBox, viewFromFix } from "./view";

describe("country globe framing", () => {
  it("pulls back farther for a wide country than for a small one", () => {
    const japan = viewDistanceForBox([31, 45, 130, 146], 38);
    const singapore = viewDistanceForBox([1.2, 1.5, 103.6, 104.1], 1.3);
    const unitedStates = viewDistanceForBox([25, 49, -125, -67], 37);
    expect(singapore).toBeLessThan(japan);
    expect(japan).toBeLessThan(unitedStates);
    expect(singapore).toBeGreaterThanOrEqual(1.22);
    expect(unitedStates).toBeLessThanOrEqual(2.35);
  });

  it("uses the outline centre for the camera target", () => {
    const view = viewFromFix({
      lat: 36.2,
      lon: 138.2,
      boundingBox: [31, 45, 130, 146],
    });
    expect(view.lat).toBe(36.2);
    expect(view.lon).toBe(138.2);
    expect(view.distance).toBeGreaterThan(1.2);
  });
});
