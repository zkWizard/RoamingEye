/**
 * Desktop left rail: the searched place card sits under Explore, and the
 * 20 year history card sits under the full place card.
 *
 * Hardcoded rem offsets missed the real card height, so Nearby right now
 * disappeared under the history card. These numbers come from the boxes
 * on screen.
 */

export const LEFT_RAIL_GAP = 10;
export const LEFT_RAIL_DESKTOP = 541;
/** Header, one summary line, and the four change tiles, so Soil moisture stays on screen. */
export const LEFT_RAIL_HISTORY_SLOT = 268;
export const LEFT_RAIL_MIN_PLACE = 188;
export const LEFT_RAIL_MIN_HISTORY = 72;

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
  const belowExplore =
    input.exploreBottom == null
      ? input.floorTop
      : input.exploreBottom + LEFT_RAIL_GAP;
  const belowStack =
    input.stackBottom == null ? 0 : input.stackBottom + LEFT_RAIL_GAP;
  const placeTop = Math.max(input.floorTop, belowExplore, belowStack);
  const compass =
    input.compassTop != null && input.compassTop > 0
      ? input.compassTop
      : input.viewportHeight - 120;
  let placeMaxHeight: number | null = null;
  let usedPlace = Math.max(0, input.placeHeight);
  if (input.historyOpen) {
    const room =
      compass -
      LEFT_RAIL_GAP -
      LEFT_RAIL_HISTORY_SLOT -
      LEFT_RAIL_GAP -
      placeTop;
    placeMaxHeight = Math.max(LEFT_RAIL_MIN_PLACE, room);
    usedPlace = Math.min(usedPlace, placeMaxHeight);
  }
  const historyTop = placeTop + usedPlace + LEFT_RAIL_GAP;
  const historyMaxHeight = Math.max(
    LEFT_RAIL_MIN_HISTORY,
    compass - historyTop - LEFT_RAIL_GAP
  );
  return { placeTop, placeMaxHeight, historyTop, historyMaxHeight };
}
