/**
 * Phone Whole Earth framing. Desktop keeps the fixed orbital pullback.
 * A phone fits the globe in the chrome band, and an open place card
 * takes the larger gap that card leaves clear.
 */

import { phoneGlobeFitDistance } from "./cameraZoom";
import { phoneGlobeClearAim, phoneGlobePixelRadius } from "./phoneGlobePlace";

/** Desktop Whole Earth distance. Altitude is this minus the unit sphere. */
export const DESKTOP_WHOLE_EARTH_DISTANCE = 3.2;

export interface ViewBand {
  top: number;
  bottom: number;
}

const MIN_GAP = 64;
const FIT_MARGIN = 16;

/**
 * Band the whole globe should sit in. With no place card, that is the
 * chrome gap. An open card leaves the larger of the gaps above and below it.
 */
export function phoneWholeEarthBand(
  chrome: ViewBand,
  place: ViewBand | null
): ViewBand {
  if (!place || !(place.bottom > place.top)) return chrome;
  const belowTop = Math.max(chrome.top, place.bottom);
  const aboveBottom = Math.min(chrome.bottom, place.top);
  const below = chrome.bottom - belowTop;
  const above = aboveBottom - chrome.top;
  if (below >= above && below > MIN_GAP) {
    return { top: belowTop, bottom: chrome.bottom };
  }
  if (above > MIN_GAP) {
    return { top: chrome.top, bottom: aboveBottom };
  }
  return chrome;
}

/** Geocentric distance that fits the globe in `band` on a phone canvas. */
export function phoneWholeEarthDistance(
  fovDeg: number,
  canvasWidth: number,
  canvasHeight: number,
  band: ViewBand
): number {
  const boxW = Math.max(32, canvasWidth - FIT_MARGIN * 2);
  const boxH = Math.max(32, band.bottom - band.top - FIT_MARGIN * 2);
  return phoneGlobeFitDistance(fovDeg, canvasWidth, canvasHeight, boxW, boxH);
}

/** A corner button the whole globe should not cover. */
export interface PhoneObstacle {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * Phone Whole Earth distance that still fits after the globe is raised
 * to clear N, 3D, and Orbit here. A first-visit size can be lifted into
 * the Explore chips once those buttons are on screen.
 */
export function phoneWholeEarthClearDistance(
  fovDeg: number,
  canvasWidth: number,
  canvasHeight: number,
  band: ViewBand,
  obstacles: readonly PhoneObstacle[]
): number {
  const base = phoneWholeEarthDistance(fovDeg, canvasWidth, canvasHeight, band);
  if (obstacles.length === 0) return base;
  const centerX = canvasWidth / 2;
  const fits = (distance: number): boolean => {
    const radius = phoneGlobePixelRadius(fovDeg, canvasHeight, distance);
    const top =
      phoneGlobeClearAim(band.top, band.bottom, centerX, radius, obstacles) -
      radius;
    return top >= band.top - 0.5;
  };
  if (fits(base)) return base;
  let near = base;
  let far = Math.max(base * 2, base + 4);
  while (!fits(far) && far < 40) far *= 1.25;
  for (let i = 0; i < 18; i++) {
    const mid = (near + far) / 2;
    if (fits(mid)) far = mid;
    else near = mid;
  }
  return Math.max(base, far);
}

/** Whole Earth distance for this layout. Desktop stays on 3.2. */
export function wholeEarthDistance(
  phone: boolean,
  phoneFit: number | null
): number {
  if (phone && phoneFit != null && Number.isFinite(phoneFit) && phoneFit > 0) {
    return phoneFit;
  }
  return DESKTOP_WHOLE_EARTH_DISTANCE;
}
