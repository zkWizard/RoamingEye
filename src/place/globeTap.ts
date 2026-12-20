/**
 * A clean click or tap on the globe, as opposed to a drag that rotates it.
 * Pointer travel is in CSS pixels. A second finger, or a non-primary button,
 * is never a tap.
 */

export const GLOBE_TAP_SLOP_PX = 8;

export function pointerTravelPx(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number
): number {
  if (
    !Number.isFinite(fromX) ||
    !Number.isFinite(fromY) ||
    !Number.isFinite(toX) ||
    !Number.isFinite(toY)
  ) {
    return Number.POSITIVE_INFINITY;
  }
  return Math.hypot(toX - fromX, toY - fromY);
}

export function isCleanGlobeTap(input: {
  downX: number;
  downY: number;
  upX: number;
  upY: number;
  dragged?: boolean;
  button?: number;
  pointerCount?: number;
  slopPx?: number;
}): boolean {
  if (input.dragged) return false;
  if (input.button !== undefined && input.button !== 0) return false;
  if (input.pointerCount !== undefined && input.pointerCount > 1) return false;
  const slop = input.slopPx ?? GLOBE_TAP_SLOP_PX;
  return (
    pointerTravelPx(input.downX, input.downY, input.upX, input.upY) <= slop
  );
}

export interface GlobeTapTracker {
  down(x: number, y: number, button?: number): void;
  move(x: number, y: number): void;
  up(x: number, y: number, button?: number): boolean;
  cancel(): void;
}

/** Tracks one pointer from press to release and says whether that was a tap. */
export function createGlobeTapTracker(
  slopPx = GLOBE_TAP_SLOP_PX
): GlobeTapTracker {
  let start: { x: number; y: number; button: number } | null = null;
  let dragged = false;
  let pointers = 0;

  return {
    down(x, y, button = 0) {
      pointers += 1;
      if (pointers > 1) {
        dragged = true;
        return;
      }
      start = { x, y, button };
      dragged = false;
    },
    move(x, y) {
      if (!start || dragged) return;
      if (pointerTravelPx(start.x, start.y, x, y) > slopPx) dragged = true;
    },
    up(x, y, button = 0) {
      const origin = start;
      const moved = dragged;
      const count = pointers;
      pointers = Math.max(0, pointers - 1);
      start = null;
      dragged = false;
      if (!origin) return false;
      return isCleanGlobeTap({
        downX: origin.x,
        downY: origin.y,
        upX: x,
        upY: y,
        dragged: moved,
        button: button === 0 ? origin.button : button,
        pointerCount: count,
        slopPx,
      });
    },
    cancel() {
      start = null;
      dragged = false;
      pointers = 0;
    },
  };
}
