/**
 * When a close satellite photo is still arriving, and when that wait is over.
 *
 * A close city view keeps asking for sharper tiles. Counting every tile still
 * in flight, including ones the camera cannot see, left "Sharpening this
 * photo" on screen after the picture was already sharp. The hint follows the
 * tiles in view, and it gives up after a short wait if a distant tile stalls.
 */

export const FOCUS_HINT_CLOSE_MPP = 500;
export const FOCUS_HINT_SHOW_AFTER_MS = 700;
export const FOCUS_HINT_SETTLE_MS = 8000;

export interface FocusHintInput {
  metresPerPixel: number;
  inViewLoading: number;
  waitingMs: number;
  settled: boolean;
}

/** True while the close photo is still worth a short wait line. */
export function photoStillSharpening(input: FocusHintInput): boolean {
  if (input.settled) return false;
  if (!(input.metresPerPixel > 0)) return false;
  if (input.metresPerPixel >= FOCUS_HINT_CLOSE_MPP) return false;
  if (input.inViewLoading <= 0) return false;
  if (input.waitingMs >= FOCUS_HINT_SETTLE_MS) return false;
  return true;
}

interface TileView {
  traversal?: { inFrustum?: boolean; used?: boolean };
}

/**
 * Tiles still loading that the camera can see. An off-screen tile that never
 * finishes must not keep the wait line up.
 */
export function countInViewLoading(tiles: Iterable<unknown>): number {
  let count = 0;
  for (const tile of tiles) {
    const traversal = (tile as TileView).traversal;
    if (!traversal || traversal.inFrustum === true || traversal.used === true) {
      count += 1;
    }
  }
  return count;
}
