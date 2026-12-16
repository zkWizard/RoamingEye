import { photoOverlayResolution } from "../lib/cameraZoom";

/**
 * Pixels across the satellite picture on one terrain tile.
 *
 * A close tilt used to ask for 1024. That canvas never finished on a city
 * view, so the ground stayed the flat colour under the buildings. The 512
 * picture is the one that arrives, and anisotropy sharpens it once the
 * camera is pitched.
 */
export function tiltedPhotoResolution(
  metresPerPixel: number,
  pitchDeg: number
): number {
  void pitchDeg;
  return photoOverlayResolution(metresPerPixel);
}
