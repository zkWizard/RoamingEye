import { phoneGlobeVerticalPan } from "../lib/cameraZoom";
import { phoneGlobePixelRadius } from "../lib/phoneGlobePlace";

/** Pixel radius of the Earth for a camera `distance` from the globe centre. */
export function guessGlobeRadiusPx(
  fovDeg: number,
  canvasHeight: number,
  distance: number
): number {
  return phoneGlobePixelRadius(fovDeg, canvasHeight, distance);
}

/**
 * Desktop pan that seats the Earth to the right of the game card.
 * The radius is the round's landing size, so zooming does not slide the globe.
 * A negative value moves the picture right.
 */
export function desktopGuessPan(
  cardRight: number,
  width: number,
  height: number,
  radiusPx: number,
  gap = 32
): number {
  if (width < 1 || height < 1) return 0;
  let targetCx = cardRight + gap + radiusPx;
  const maxCx = width - gap - radiusPx;
  if (targetCx > maxCx) targetCx = Math.max(width / 2, maxCx);
  const shiftPx = targetCx - width / 2;
  if (shiftPx <= 1) return 0;
  return -((2 * shiftPx) / width);
}

/**
 * Phone aim that centres the Earth in the open space above the game card.
 * Hidden map buttons are left out, because the game already hides them.
 */
export function phoneGuessAim(
  bandTop: number,
  bandBottom: number,
  radiusPx: number,
  gap = 8
): number {
  const low = bandTop + radiusPx + gap;
  const high = bandBottom - radiusPx - gap;
  const mid = (bandTop + bandBottom) / 2;
  if (high >= low) return Math.min(Math.max(mid, low), high);
  return mid;
}

/** Phone pan for that aim. Matches the sign the globe already uses. */
export function phoneGuessPan(canvasHeight: number, aimY: number): number {
  return phoneGlobeVerticalPan(canvasHeight, aimY);
}
