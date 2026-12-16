import { describe, expect, it } from "vitest";
import { photoOverlayResolution } from "../lib/cameraZoom";
import { tiltedPhotoResolution } from "./tiltedGround";

describe("tilted ground picture", () => {
  it("keeps the picture that finishes, including on a close tilt", () => {
    expect(tiltedPhotoResolution(2.8, 55)).toBe(photoOverlayResolution(2.8));
    expect(tiltedPhotoResolution(8, 40)).toBe(photoOverlayResolution(8));
    expect(tiltedPhotoResolution(2.8, 0)).toBe(photoOverlayResolution(2.8));
    expect(tiltedPhotoResolution(40, 55)).toBe(512);
    expect(tiltedPhotoResolution(80, 55)).toBe(256);
    expect(tiltedPhotoResolution(0, 55)).toBe(256);
    expect(tiltedPhotoResolution(4, 12)).toBe(512);
  });
});
