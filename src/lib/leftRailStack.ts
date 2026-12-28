import { LEFT_COLUMN_GAP, leftColumnTop } from "./leftColumn";

/**
 * Desktop left rail: the searched place card sits under Explore, and the
 * 20 year history card sits under the full place card.
 *
 * Hardcoded rem offsets missed the real card height, so Nearby right now
 * disappeared under the history card. These numbers come from the boxes
 * on screen.
 */

export const LEFT_RAIL_GAP = LEFT_COLUMN_GAP;
export const LEFT_RAIL_DESKTOP = 541;
/** Header, one summary line, and the four change tiles, so Soil moisture stays on screen. */
export const LEFT_RAIL_HISTORY_SLOT = 268;
export const LEFT_RAIL_MIN_PLACE = 188;
export const LEFT_RAIL_MIN_HISTORY = 72;
/** Phone place card stays this far above N, 3D, Whole Earth, and Orbit here. */
export const PHONE_PLACE_CAMERA_GAP = 10;
export const PHONE_PLACE_MIN_HEIGHT = 132;

export interface LeftRailInput {
  viewportWidth: number;
  viewportHeight: number;
  /** Lowest top the place card may use when Explore is hidden. */
  floorTop: number;
  /** Bottom of the Explore row, or null when that row is hidden. */
  exploreBottom: number | null;
  placeHeight: number;
  /** Top of the N / 3D / Whole Earth / Orbit here row, if it is on screen. */
  compassTop: number | null;
  /** The 20 year history card is open under the place card. */
  historyOpen?: boolean;
  /** Bottom of a Then vs Now caption sitting above the place card. */
  stackBottom?: number | null;
}

export interface LeftRailLayout {
  placeTop: number;
  placeMaxHeight: number | null;
  historyTop: number;
  historyMaxHeight: number;
}

/** Phone sheets keep their own stack. Desktop gets measured tops. */
export function leftRailLayout(input: LeftRailInput): LeftRailLayout | null {
  if (input.viewportWidth < LEFT_RAIL_DESKTOP) return null;
  const placeTop = leftColumnTop({
    floorTop: input.floorTop,
    exploreBottom: input.exploreBottom,
    stackBottom: input.stackBottom,
    gap: LEFT_RAIL_GAP,
  });
  const compass =
    input.compassTop != null && input.compassTop > 0
      ? input.compassTop
      : input.viewportHeight - 120;
  let placeMaxHeight: number | null = null;
  let usedPlace = Math.max(0, input.placeHeight);
  const compassClear = compass - LEFT_RAIL_GAP;
  if (input.historyOpen) {
    const room =
      compassClear - LEFT_RAIL_HISTORY_SLOT - LEFT_RAIL_GAP - placeTop;
    placeMaxHeight = Math.max(LEFT_RAIL_MIN_PLACE, room);
    usedPlace = Math.min(usedPlace, placeMaxHeight);
  } else if (placeTop + usedPlace > compassClear) {
    // The readings can fill the card past N, 3D, and Orbit here. Cap it
    // so those buttons stay reachable, and let the card scroll.
    placeMaxHeight = Math.max(LEFT_RAIL_MIN_PLACE, compassClear - placeTop);
    usedPlace = Math.min(usedPlace, placeMaxHeight);
  }
  const historyTop = placeTop + usedPlace + LEFT_RAIL_GAP;
  const historyMaxHeight = Math.max(
    LEFT_RAIL_MIN_HISTORY,
    compass - historyTop - LEFT_RAIL_GAP
  );
  return { placeTop, placeMaxHeight, historyTop, historyMaxHeight };
}

/**
 * Phone search card: stop above the camera stack so N stays tappable.
 * A missing camera leaves the stylesheet cap alone.
 */
export function phonePlaceCardMaxHeight(input: {
  placeTop: number;
  compassTop: number | null;
  dockTop?: number | null;
}): number | null {
  const floors = [input.compassTop, input.dockTop].filter(
    (value): value is number =>
      value != null && Number.isFinite(value) && value > 0
  );
  if (floors.length === 0) return null;
  const floor = Math.min(...floors);
  return Math.max(
    PHONE_PLACE_MIN_HEIGHT,
    Math.round(floor - input.placeTop - PHONE_PLACE_CAMERA_GAP)
  );
}
