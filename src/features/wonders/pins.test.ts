import { describe, expect, it } from "vitest";
import { PerspectiveCamera } from "three";
import { pinFacesCamera, projectWonderPin } from "./pins";

describe("wonder pins", () => {
  it("shows a place on the near side and hides the far side", () => {
    // Camera sits on +Z, which looks at longitude 90 west.
    expect(pinFacesCamera(0, -90, 0, 0, 3.2)).toBe(true);
    expect(pinFacesCamera(0, 90, 0, 0, 3.2)).toBe(false);
  });

  it("projects a near-side pin into the view", () => {
    const camera = new PerspectiveCamera(45, 1440 / 900, 0.01, 100);
    camera.position.set(0, 0, 3.2);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    const spot = projectWonderPin(0, -90, camera, 1440, 900);
    expect(spot.visible).toBe(true);
    expect(spot.x).toBeGreaterThan(600);
    expect(spot.x).toBeLessThan(840);
    expect(spot.y).toBeGreaterThan(350);
    expect(spot.y).toBeLessThan(550);
  });
});
