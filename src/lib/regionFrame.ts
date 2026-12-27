/**
 * Phone framing for a drawn sample. The summary card covers the lower
 * map, so the box has to sit in the open band above that card.
 */

export interface ScreenBand {
  top: number;
  bottom: number;
}

export interface ScreenBox {
  top: number;
  bottom: number;
}

const PAD = 10;

/** True when every edge of the box sits inside the open map band. */
export function boxFitsBand(box: ScreenBox, band: ScreenBand): boolean {
  if (!(band.bottom > band.top + PAD * 2)) return false;
  return box.top >= band.top + PAD && box.bottom <= band.bottom - PAD;
}

/**
 * How far the look-at should move on screen so the box center lands in
 * the middle of the open band. Positive means the box is too low.
 */
export function bandShiftPx(box: ScreenBox, band: ScreenBand): number {
  const boxCenter = (box.top + box.bottom) / 2;
  const bandCenter = (band.top + band.bottom) / 2;
  return boxCenter - bandCenter;
}

/**
 * A farther camera when the box is taller than the open band.
 * Returns the same distance when the box already fits.
 */
export function distanceForBand(
  boxHeight: number,
  bandHeight: number,
  distance: number
): number {
  const room = Math.max(1, bandHeight - PAD * 2);
  if (!(boxHeight > room) || !(distance > 0)) return distance;
  return distance * (boxHeight / room);
}
