/**
 * Desktop camera buttons sit in the lower left. A wide or tall timeline
 * card can run under Orbit here. These helpers say how far to lift that
 * row so the two never share pixels. Phones keep their own stack.
 */

export const DOCK_CLEAR_MIN_WIDTH = 900;
export const DOCK_CLEAR_MIN_HEIGHT = 461;
export const DOCK_CLEAR_GAP = 8;

export interface LayoutBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export function boxesOverlap(a: LayoutBox, b: LayoutBox): boolean {
  return (
    a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
  );
}

/**
 * Extra pixels to raise the camera row. `currentLift` is the lift already
 * applied, so a second measurement does not drop the row back onto the card.
 */
export function tiltLiftToClearDock(input: {
  viewportWidth: number;
  viewportHeight: number;
  tilt: LayoutBox;
  dock: LayoutBox;
  currentLift?: number;
  gap?: number;
}): number {
  if (
    input.viewportWidth < DOCK_CLEAR_MIN_WIDTH ||
    input.viewportHeight < DOCK_CLEAR_MIN_HEIGHT
  ) {
    return 0;
  }
  const gap = input.gap ?? DOCK_CLEAR_GAP;
  const lift = Math.max(0, input.currentLift ?? 0);
  const unlifted: LayoutBox = {
    left: input.tilt.left,
    right: input.tilt.right,
    top: input.tilt.top + lift,
    bottom: input.tilt.bottom + lift,
  };
  const horizontal =
    unlifted.left < input.dock.right && unlifted.right > input.dock.left;
  if (!horizontal) return 0;
  const needed = unlifted.bottom - (input.dock.top - gap);
  return needed > 0 ? Math.ceil(needed) : 0;
}
