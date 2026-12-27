/**
 * Keep a record place in the open map. The showcase card and the side
 * panels cover part of the globe, so the look-at has to move until the
 * place sits in the leftover window.
 */

export interface ScreenBand {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface ScreenPoint {
  x: number;
  y: number;
}

const PAD = 18;

export function bandIsUsable(band: ScreenBand): boolean {
  return band.right - band.left > PAD * 4 && band.bottom - band.top > PAD * 4;
}

export function bandCenter(band: ScreenBand): ScreenPoint {
  return {
    x: (band.left + band.right) / 2,
    y: (band.top + band.bottom) / 2,
  };
}

/** True when the place already sits inside the open map, with a little pad. */
export function placeFitsBand(
  place: ScreenPoint,
  band: ScreenBand,
  pad = PAD
): boolean {
  if (!bandIsUsable(band)) return false;
  return (
    place.x >= band.left + pad &&
    place.x <= band.right - pad &&
    place.y >= band.top + pad &&
    place.y <= band.bottom - pad
  );
}

/** How far the place sits from the middle of the open map. */
export function placeMiss(place: ScreenPoint, band: ScreenBand): number {
  const target = bandCenter(band);
  return Math.hypot(place.x - target.x, place.y - target.y);
}

/**
 * Screen point to pick so a later look-at puts `place` on the band center.
 * `viewCenter` is the middle of the canvas, where the camera aim lands.
 */
export function pickPointForBand(
  place: ScreenPoint,
  band: ScreenBand,
  viewCenter: ScreenPoint
): ScreenPoint {
  const target = bandCenter(band);
  return {
    x: viewCenter.x - target.x + place.x,
    y: viewCenter.y - target.y + place.y,
  };
}

/** Step a pick back toward the view center when the full slide misses the globe. */
export function nearerPick(
  pick: ScreenPoint,
  viewCenter: ScreenPoint,
  amount: number
): ScreenPoint {
  const t = Math.min(1, Math.max(0, amount));
  return {
    x: viewCenter.x + (pick.x - viewCenter.x) * t,
    y: viewCenter.y + (pick.y - viewCenter.y) * t,
  };
}

/** Canvas pixels to normalized device coordinates for a ground pick. */
export function screenToNdc(
  point: ScreenPoint,
  width: number,
  height: number
): ScreenPoint {
  const w = Math.max(width, 1);
  const h = Math.max(height, 1);
  return {
    x: (point.x / w) * 2 - 1,
    y: -((point.y / h) * 2 - 1),
  };
}
