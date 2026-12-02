import { describe, expect, it } from "vitest";
import {
  MARKER_CSS_PX,
  pinPlacement,
  projectedCssDiameter,
} from "./markerScale";

describe("pinPlacement", () => {
  it("replaces the altitude floor that drew an ~87 px city disc", () => {
    // Camera 0.027 above radius 1, pin fixed at 1.013, scale stuck at 0.0006.
    // That is the Paris frame: the disc measured ~87 CSS px on an 844 px phone.
    const camera = 1.027;
    const oldScale = Math.max(0.0006, 0.027 * 0.0045);
    const oldCss = projectedCssDiameter(oldScale, camera, 1.013, 844, 45);
    expect(oldCss).toBeGreaterThan(70);

    const placed = pinPlacement(camera, 1, MARKER_CSS_PX, 844, 45);
    const css = projectedCssDiameter(
      placed.radius,
      camera,
      placed.center,
      844,
      45
    );
    expect(css).toBeCloseTo(MARKER_CSS_PX, 1);
    expect(placed.center).toBeLessThan(camera);
  });

  it("stays the same CSS size when the viewport or the zoom changes", () => {
    for (const height of [844, 900, 400]) {
      for (const camera of [3.2, 1.2, 1.027, 0.997]) {
        const surface = camera > 1 ? 1 : 0.995;
        const placed = pinPlacement(camera, surface, MARKER_CSS_PX, height, 45);
        const css = projectedCssDiameter(
          placed.radius,
          camera,
          placed.center,
          height,
          45
        );
        expect(css).toBeCloseTo(MARKER_CSS_PX, 1);
      }
    }
  });
});
