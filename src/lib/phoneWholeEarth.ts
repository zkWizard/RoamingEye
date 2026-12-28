/**
 * Phone Whole Earth framing. Desktop keeps the fixed orbital pullback.
 * Loaded only when a phone asks for Whole Earth, so the fit stays out of
 * the entry chunk. The place card is closed before this measures, and the
 * globe sits under the Explore chips and clear of the corner buttons.
 */

import { phoneGlobeFitDistance } from "./cameraZoom";
import {
  phoneButtonBoxes,
  phoneGlobeClearAim,
  phoneGlobePixelRadius,
} from "./phoneGlobePlace";

/** Desktop Whole Earth distance. Altitude is this minus the unit sphere. */
export const DESKTOP_WHOLE_EARTH_DISTANCE = 3.2;

export interface ViewBand {
  top: number;
  bottom: number;
}

const FIT_MARGIN = 16;

/** Chrome gap, starting under the Explore chips when that row sits lower. */
export function phoneWholeEarthBand(
  chrome: ViewBand,
  exploreBottom: number
): ViewBand {
  const top =
    exploreBottom > chrome.top
      ? Math.min(exploreBottom, chrome.bottom)
      : chrome.top;
  if (!(chrome.bottom > top + 32)) return chrome;
  return { top, bottom: chrome.bottom };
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
  obstacles: readonly {
    left: number;
    top: number;
    right: number;
    bottom: number;
  }[]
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

function exploreBottom(): number {
  const explore = document.querySelector<HTMLElement>("#explore");
  if (!explore || explore.hidden) return 0;
  const rect = explore.getBoundingClientRect();
  return rect.height > 1 ? rect.bottom : 0;
}

/** Measure the phone Whole Earth band and distance from the current chrome. */
export function measurePhoneWholeEarth(
  fovDeg: number,
  canvasWidth: number,
  canvasHeight: number,
  chrome: ViewBand
): { band: ViewBand; distance: number } {
  const band = phoneWholeEarthBand(chrome, exploreBottom());
  const distance = phoneWholeEarthClearDistance(
    fovDeg,
    canvasWidth,
    canvasHeight,
    band,
    phoneButtonBoxes()
  );
  return { band, distance };
}
