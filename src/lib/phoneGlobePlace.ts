/**
 * Where the whole-Earth phone globe sits between the search bar and the
 * dock. Loaded only for that fit, so it stays out of the entry chunk.
 */

/** Css-pixel box of a button the globe must not cover. */
export interface ScreenBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * Pixel radius of a globe of `limbRadius` on a full-canvas perspective
 * camera. Inverse of the fit distance in cameraZoom.
 */
export function phoneGlobePixelRadius(
  fovDeg: number,
  canvasHeight: number,
  distance: number,
  limbRadius = 1
): number {
  const radius = Math.max(limbRadius, 1e-4);
  const height = Math.max(canvasHeight, 1);
  const d = Math.max(distance, radius + 1e-4);
  const tanHalf = Math.tan((fovDeg * Math.PI) / 180 / 2);
  const span = Math.sqrt(Math.max(d * d - radius * radius, 1e-8));
  return (radius / span / Math.max(tanHalf, 1e-6)) * height * 0.5;
}

function circleClearsBox(
  centerX: number,
  centerY: number,
  reach: number,
  box: ScreenBox
): boolean {
  const nearestX = Math.min(Math.max(centerX, box.left), box.right);
  const nearestY = Math.min(Math.max(centerY, box.top), box.bottom);
  const dx = centerX - nearestX;
  const dy = centerY - nearestY;
  return dx * dx + dy * dy >= reach * reach - 0.25;
}

/**
 * Highest centre that keeps a circle of `radiusPx` at least `gap` pixels
 * off `box`. The buttons are a left corner, so the binding point is the
 * corner facing the globe.
 */
function aimAboveBox(
  centerX: number,
  centerY: number,
  radiusPx: number,
  box: ScreenBox,
  gap: number
): number {
  const reach = radiusPx + gap;
  if (circleClearsBox(centerX, centerY, reach, box)) return centerY;
  const nearX =
    centerX < box.left ? box.left : centerX > box.right ? box.right : centerX;
  const dx = Math.abs(centerX - nearX);
  if (dx >= reach) return centerY;
  const dy = Math.sqrt(reach * reach - dx * dx);
  return Math.min(centerY, box.top - dy);
}

/**
 * Css-pixel y for the centre of the whole-Earth phone globe.
 *
 * The middle of the chrome band makes the gap under the search match the
 * gap above the dock. A button the circle would cover raises that aim, and
 * only by enough to clear that button. `gap` is the clear space kept
 * between the limb and a button.
 */
export function phoneGlobeClearAim(
  bandTop: number,
  bandBottom: number,
  centerX: number,
  radiusPx: number,
  obstacles: readonly ScreenBox[],
  gap = 12
): number {
  const radius = Math.max(0, radiusPx);
  const pad = Math.max(0, gap);
  const low = bandTop + radius + pad;
  const high = bandBottom - radius - pad;
  let aim = (bandTop + bandBottom) / 2;
  if (high >= low) aim = Math.min(Math.max(aim, low), high);
  else aim = low;
  for (const box of obstacles) {
    if (!(box.right > box.left) || !(box.bottom > box.top)) continue;
    aim = aimAboveBox(centerX, aim, radius, box, pad);
  }
  return aim;
}

/** N, 3D, and Orbit here, when that stack is on screen. */
export function phoneButtonBoxes(): ScreenBox[] {
  if (typeof document === "undefined") return [];
  const tilt = document.querySelector(".tilt-dock");
  if (!(tilt instanceof HTMLElement)) return [];
  if (getComputedStyle(tilt).display === "none") return [];
  const boxes: ScreenBox[] = [];
  for (const el of tilt.querySelectorAll(
    ".tilt-dock__compass, .tilt-dock__3d, .tilt-dock__orbit"
  )) {
    if (!(el instanceof HTMLElement)) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) continue;
    boxes.push({
      left: rect.left,
      top: rect.top,
      right: rect.right,
      bottom: rect.bottom,
    });
  }
  return boxes;
}

/** Centre y that clears the corner buttons for the current camera. */
export function phoneGlobePlaceAim(
  bandTop: number,
  bandBottom: number,
  centerX: number,
  fovDeg: number,
  canvasHeight: number,
  distance: number
): number {
  return phoneGlobeClearAim(
    bandTop,
    bandBottom,
    centerX,
    phoneGlobePixelRadius(fovDeg, canvasHeight, distance),
    phoneButtonBoxes()
  );
}
