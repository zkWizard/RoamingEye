/**
 * Tab-row overflow and scroll restore for the Happening now drawer.
 * paint() replaces the panel, so these keep the visitor where they were.
 */

export type TabOverflow = "none" | "start" | "end" | "both";

/** How much of a sideways tab row is still off to either side. */
export function tabOverflow(
  scrollLeft: number,
  scrollWidth: number,
  clientWidth: number
): TabOverflow {
  const hidden = scrollWidth - clientWidth;
  if (hidden <= 2) return "none";
  const atStart = scrollLeft <= 2;
  const atEnd = scrollLeft >= hidden - 2;
  if (atStart) return "end";
  if (atEnd) return "start";
  return "both";
}

/** Scroll so a tab sits fully inside the row, without jumping past it. */
export function scrollToRevealTab(
  scrollLeft: number,
  tabLeft: number,
  tabRight: number,
  viewLeft: number,
  viewRight: number
): number {
  if (tabLeft < viewLeft) return Math.max(0, scrollLeft - (viewLeft - tabLeft));
  if (tabRight > viewRight) return scrollLeft + (tabRight - viewRight);
  return scrollLeft;
}
