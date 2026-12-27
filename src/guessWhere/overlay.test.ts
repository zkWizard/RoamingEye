import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { facesCamera } from "./overlay";

describe("guess where marks", () => {
  it("hides a mark on the far side of the Earth", () => {
    const camera = new PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.set(0, 0, 3.25);
    expect(facesCamera(new Vector3(0, 0, 1), camera)).toBe(true);
    expect(facesCamera(new Vector3(0, 0, -1), camera)).toBe(false);
  });

  it("hides a mark that sits behind the horizon", () => {
    const camera = new PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.set(0, 0, 3.25);
    const horizon = Math.sqrt(1 - 1 / (3.25 * 3.25));
    const behind = new Vector3(horizon, 0, 1 / 3.25 - 0.08).normalize();
    expect(facesCamera(behind, camera)).toBe(false);
  });

  it("keeps a mark that is still on the near side of the limb", () => {
    const camera = new PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.set(0, 0, 3.25);
    const limb = new Vector3(0.92, 0, 0.39).normalize();
    expect(facesCamera(limb, camera)).toBe(true);
  });
});
