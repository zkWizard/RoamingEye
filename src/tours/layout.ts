import {
  LEFT_COLUMN_DESKTOP,
  placeCompareLayout,
  type PlaceCompareLayout,
  type PlaceCompareLayoutInput,
} from "../lib/leftColumn";

/**
 * Tours picker and player share the same left column as Happening now
 * and the comparison card. Phone sheets keep their own CSS stack.
 */

export const TOUR_LAYOUT_DESKTOP = LEFT_COLUMN_DESKTOP;

export function tourDesktopLayout(
  input: PlaceCompareLayoutInput
): PlaceCompareLayout | null {
  return placeCompareLayout(input);
}

export function tourLayoutIsDesktop(viewportWidth: number): boolean {
  return viewportWidth >= TOUR_LAYOUT_DESKTOP;
}

export interface TourPhonePickerInput {
  viewportHeight: number;
  exploreBottom: number | null;
  compassTop: number | null;
  dockTop: number | null;
}

export interface TourPhonePickerLayout {
  bottom: number;
  maxHeight: number;
}

/** Phone picker sits under Explore and above the camera stack. */
export function tourPhonePickerLayout(
  input: TourPhonePickerInput
): TourPhonePickerLayout {
  const floorBottom = Math.min(
    input.compassTop != null && input.compassTop > 0
      ? input.compassTop
      : input.viewportHeight,
    input.dockTop != null && input.dockTop > 0
      ? input.dockTop
      : input.viewportHeight
  );
  const top = (input.exploreBottom ?? 160) + 10;
  return {
    bottom: Math.max(8, Math.round(input.viewportHeight - floorBottom + 8)),
    maxHeight: Math.max(140, Math.round(floorBottom - 8 - top)),
  };
}

export interface TourPhonePlayInput {
  viewportHeight: number;
  exploreBottom: number | null;
  dockTop: number | null;
  cameraHeight: number | null;
  barHeight: number | null;
}

export interface TourPhonePlayLayout {
  barBottom: number;
  barMaxHeight: number;
  cameraBottom: number;
}

/**
 * Phone player sits above the timeline. The camera stack stays under
 * Explore and above the tour card, even after Surprise me takes a row.
 */
export function tourPhonePlayLayout(
  input: TourPhonePlayInput
): TourPhonePlayLayout {
  const gap = 8;
  const dockTop =
    input.dockTop != null && input.dockTop > 0
      ? input.dockTop
      : input.viewportHeight;
  const exploreBottom = input.exploreBottom ?? 160;
  const cameraHeight =
    input.cameraHeight != null && input.cameraHeight > 0
      ? input.cameraHeight
      : 193;
  const barBottom = Math.max(
    gap,
    Math.round(input.viewportHeight - dockTop + gap)
  );
  const reservedTop = exploreBottom + gap + cameraHeight + gap;
  const barFloor = input.viewportHeight - barBottom;
  const barMaxHeight = Math.max(148, Math.round(barFloor - reservedTop));
  const barHeight =
    input.barHeight != null && input.barHeight > 0
      ? Math.min(input.barHeight, barMaxHeight)
      : barMaxHeight;
  return {
    barBottom,
    barMaxHeight,
    cameraBottom: Math.round(barBottom + barHeight + gap),
  };
}
