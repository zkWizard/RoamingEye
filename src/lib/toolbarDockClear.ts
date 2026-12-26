/**
 * Space the right-side map panel must leave above the timeline dock.
 * The dock grows when a daily layer such as Rain and snow opens, so the
 * panel has to follow the live height instead of a fixed reserve.
 */

/** Gap between the panel foot and the top of the timeline dock. */
export const TOOLBAR_DOCK_GAP_PX = 12;

/** Fallback when the dock has not been measured yet. */
export const TOOLBAR_DOCK_CLEAR_FALLBACK_PX = 256;

/**
 * CSS pixels from the bottom of the window to the lowest the panel may sit.
 * A missing or empty dock keeps the old 16rem reserve.
 */
export function timelineDockClearPx(
  dockHeight: number,
  gap = TOOLBAR_DOCK_GAP_PX
): number {
  if (!Number.isFinite(dockHeight) || dockHeight <= 0) {
    return TOOLBAR_DOCK_CLEAR_FALLBACK_PX;
  }
  return Math.ceil(dockHeight + Math.max(0, gap));
}
