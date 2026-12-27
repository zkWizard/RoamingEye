/** A rectangle in viewport pixels. */
export interface ReadoutBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Where the coordinate pill sits, and how far the cards under it should drop. */
export interface ReadoutPlace {
  left: number;
  top: number;
  /**
   * Y where a card under the wordmark should start. 0 leaves those cards
   * where the stylesheet put them.
   */
  stackFloor: number;
}

const GAP = 10;

function hasSize(box: ReadoutBox): boolean {
  return box.right - box.left > 1 && box.bottom - box.top > 1;
}

function overlaps(a: ReadoutBox, b: ReadoutBox, gap: number): boolean {
  return (
    a.left < b.right + gap &&
    a.right > b.left - gap &&
    a.top < b.bottom + gap &&
    a.bottom > b.top - gap
  );
}

function clamp(value: number, lo: number, hi: number): number {
  if (hi < lo) return lo;
  return Math.max(lo, Math.min(value, hi));
}

/**
 * Place the coordinate pill near the pointer without covering the wordmark,
 * the search, or the menus.
 *
 * A zoomed city fills the corner the wordmark sits on, and the header does
 * not take the pointer, so the pill used to open on top of "RoamingEye".
 * When that happens the pill moves to the next clear row under that corner
 * and reports how far the Near here card and the chart chip should drop.
 */
export function placeReadout(input: {
  cursorX: number;
  cursorY: number;
  width: number;
  height: number;
  viewportWidth: number;
  viewportHeight: number;
  obstacles: ReadoutBox[];
  pad?: number;
}): ReadoutPlace {
  const pad = input.pad ?? 14;
  const { width, height, viewportWidth, viewportHeight } = input;
  const obstacles = input.obstacles.filter(hasSize);
  const maxLeft = Math.max(pad, viewportWidth - width - pad);
  const maxTop = Math.max(pad, viewportHeight - height - pad);

  let left = input.cursorX + pad;
  let top = input.cursorY + pad;
  if (left + width > viewportWidth - pad) left = input.cursorX - pad - width;
  if (top + height > viewportHeight - pad) top = input.cursorY - pad - height;
  left = clamp(left, pad, maxLeft);
  top = clamp(top, pad, maxTop);

  const at = (x: number, y: number): ReadoutBox => ({
    left: x,
    top: y,
    right: x + width,
    bottom: y + height,
  });
  const hits = (x: number, y: number): ReadoutBox[] =>
    obstacles.filter((box) => overlaps(at(x, y), box, GAP));

  const cornerHits = hits(left, top).filter(
    (box) => box.left < viewportWidth * 0.5 && box.top < viewportHeight * 0.45
  );
  if (cornerHits.length > 0) {
    left = clamp(Math.min(...cornerHits.map((box) => box.left)), pad, maxLeft);
    top = Math.max(...cornerHits.map((box) => box.bottom)) + GAP;
    for (let step = 0; step < 8; step += 1) {
      const blocked = hits(left, top);
      if (blocked.length === 0) break;
      top = Math.max(...blocked.map((box) => box.bottom)) + GAP;
    }
    top = clamp(top, pad, maxTop);
  }

  const inCorner = left < viewportWidth * 0.5 && top < viewportHeight * 0.45;
  return {
    left: Math.round(left),
    top: Math.round(top),
    stackFloor: inCorner ? Math.round(top + height + GAP) : 0,
  };
}

/**
 * Keep a phone coordinate pill above the timeline dock and the credits.
 * Desktop leaves the pointer placement alone.
 */
export function clampReadoutAboveFloor(input: {
  top: number;
  height: number;
  floor: number;
  pad?: number;
}): { top: number; fits: boolean } {
  const pad = input.pad ?? 14;
  const maxTop = input.floor - GAP - input.height;
  if (maxTop < pad) return { top: pad, fits: false };
  return { top: Math.round(Math.min(input.top, maxTop)), fits: true };
}
