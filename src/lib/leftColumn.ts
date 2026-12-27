/**
 * Desktop left column: Explore, the Then vs Now caption, This view, the
 * place card, and the place comparison card share one measured top.
 *
 * Hardcoded rem offsets missed the Explore row once it dropped under the
 * actions pill, so a card opened at 4.6rem and covered the chips.
 */

export const LEFT_COLUMN_GAP = 10;
export const LEFT_COLUMN_DESKTOP = 541;
export const LEFT_COLUMN_FLOOR = 76;
export const LEFT_COLUMN_MIN_CARD = 120;

export interface LeftColumnTopInput {
  /** Lowest top a card may use when Explore is hidden. */
  floorTop: number;
  /** Bottom of the Explore row, or null when that row is hidden. */
  exploreBottom: number | null;
  /** Bottom of a caption or card already sitting in the column. */
  stackBottom?: number | null;
  gap?: number;
}

/** First free top under Explore and any card already parked in the column. */
export function leftColumnTop(input: LeftColumnTopInput): number {
  const gap = input.gap ?? LEFT_COLUMN_GAP;
  const belowExplore =
    input.exploreBottom == null ? input.floorTop : input.exploreBottom + gap;
  const belowStack = input.stackBottom == null ? 0 : input.stackBottom + gap;
  return Math.max(input.floorTop, belowExplore, belowStack);
}

/** Keep a left card above the compass or the dock, with a little air. */
export function leftColumnMaxHeight(input: {
  top: number;
  floorBottom: number;
  gap?: number;
  minHeight?: number;
}): number {
  const gap = input.gap ?? LEFT_COLUMN_GAP;
  const minHeight = input.minHeight ?? LEFT_COLUMN_MIN_CARD;
  return Math.max(minHeight, Math.round(input.floorBottom - gap - input.top));
}

export interface PlaceCompareLayoutInput {
  viewportWidth: number;
  viewportHeight: number;
  floorTop: number;
  exploreBottom: number | null;
  compassTop: number | null;
  dockTop: number | null;
}

export interface PlaceCompareLayout {
  top: number;
  maxHeight: number;
}

/** Phone sheets keep their own stack. Desktop gets a measured top and cap. */
export function placeCompareLayout(
  input: PlaceCompareLayoutInput
): PlaceCompareLayout | null {
  if (input.viewportWidth < LEFT_COLUMN_DESKTOP) return null;
  const top = leftColumnTop({
    floorTop: input.floorTop,
    exploreBottom: input.exploreBottom,
  });
  const compass =
    input.compassTop != null && input.compassTop > 0 ? input.compassTop : null;
  const dock =
    input.dockTop != null && input.dockTop > 0 ? input.dockTop : null;
  const floorBottom = Math.min(
    compass ?? input.viewportHeight,
    dock ?? input.viewportHeight,
    input.viewportHeight - 12
  );
  return {
    top,
    maxHeight: leftColumnMaxHeight({ top, floorBottom }),
  };
}
