/**
 * When a close satellite photo is still arriving, and when that wait is over.
 *
 * A close city view keeps asking for sharper tiles. Counting every tile still
 * in flight, including ones the camera cannot see, left "Sharpening this
 * photo" on screen after the picture was already sharp. The hint follows the
 * tiles in view, and it gives up after a wait if a distant tile stalls.
 * An empty download list is not enough: a coarse parent can already be on
 * screen while the street tiles are still coming.
 */

export const FOCUS_HINT_CLOSE_MPP = 500;
export const FOCUS_HINT_SHOW_AFTER_MS = 700;
/** Give a slow city swap time to paint before the wait line gives up. */
export const FOCUS_HINT_SETTLE_MS = 20000;
/**
 * After close imagery has errored and nothing in view is still loading,
 * wait this long before clearing the line. A coarse parent can sit alone
 * for a moment while the street tiles are about to be asked for.
 */
export const FOCUS_HINT_FAIL_GRACE_MS = 1500;
/** How long the timeout line stays up after the wait gives up. */
export const FOCUS_HINT_FALLBACK_MS = 2800;
export const FOCUS_HINT_WAIT_COPY = "Sharpening this photo…";
export const FOCUS_HINT_FALLBACK_COPY =
  "Close-up photo is taking longer. Streets may stay soft for a moment.";

export interface FocusHintInput {
  metresPerPixel: number;
  inViewLoading: number;
  waitingMs: number;
  settled: boolean;
  /**
   * True once the close-up tiles the camera needs are painted. Omit to
   * keep the old in-view loading rule.
   */
  closePhotoSharp?: boolean;
  /** True when the close photo cannot load, so the wait line should leave. */
  loadFailed?: boolean;
}

/**
 * True once close imagery has actually failed and the view has stayed idle
 * through the grace period. A quiet gap with no error is not a failure.
 */
export function closePhotoLoadFailed(input: {
  closeImageryFailed: boolean;
  inViewLoading: number;
  failedForMs: number;
  sharp: boolean;
}): boolean {
  if (input.sharp) return false;
  if (!input.closeImageryFailed) return false;
  if (input.inViewLoading > 0) return false;
  return input.failedForMs >= FOCUS_HINT_FAIL_GRACE_MS;
}

/** True while the close photo is still worth a short wait line. */
export function photoStillSharpening(input: FocusHintInput): boolean {
  if (input.settled) return false;
  if (input.loadFailed) return false;
  if (!(input.metresPerPixel > 0)) return false;
  if (input.metresPerPixel >= FOCUS_HINT_CLOSE_MPP) return false;
  if (input.waitingMs >= FOCUS_HINT_SETTLE_MS) return false;
  if (input.closePhotoSharp === true) return false;
  if (input.closePhotoSharp === false) return true;
  if (input.inViewLoading <= 0) return false;
  return true;
}

/**
 * Slippy zoom implied by a tile's cartographic width. Bounds may be
 * radians or degrees. Null when the span cannot name a zoom.
 */
export function zoomFromCartographicSpan(span: number): number | null {
  if (!(span > 0) || !Number.isFinite(span)) return null;
  // Terrain photo tiles store longitude in radians. A span wider than half
  // a turn is a degree range from another tiling.
  const radians = span > Math.PI ? (span * Math.PI) / 180 : span;
  if (!(radians > 0) || radians > Math.PI * 2 + 1e-6) return null;
  return Math.log2((Math.PI * 2) / radians);
}

/**
 * The close-up is sharp once a picture is on the mesh and the painted
 * photo tiles covering the look-at point are near the zoom this view asked
 * for. Terrain mesh zoom is the wrong signal: a coarse parent can already
 * carry a stretched photo while the street tiles are still coming.
 */
export function closePhotoPaintedSharp(input: {
  metresPerPixel: number;
  neededZoom: number;
  paintedZoom: number | null;
  requestedZoom: number | null;
  hasPicture: boolean;
  photoResolution: number;
  /** Tiles the camera can see that are still loading. */
  inViewLoading?: number;
}): boolean {
  if (!input.hasPicture) return false;
  if (!(input.metresPerPixel > 0)) return false;
  if (input.metresPerPixel < 80 && input.photoResolution < 512) return false;
  if (input.paintedZoom == null) {
    // A look-at with a requested zoom and no painted photo is still
    // waiting. The readable-photo fallback is only for a view that has
    // named neither zoom.
    if (input.requestedZoom != null) return false;
    if (input.photoResolution >= 512 && (input.inViewLoading ?? 1) <= 0) {
      return true;
    }
    return input.metresPerPixel >= 80;
  }
  if (input.requestedZoom == null) return false;
  // The overlay can ask for one zoom less than the raw metres-per-pixel
  // guess. Stay unsharp while it is still requesting only a coarse parent.
  if (input.requestedZoom < input.neededZoom - 2) return false;
  // Sharp once the painted photo covering the look-at is near the level
  // those meshes are asking for. A city view can already read streets one
  // step before the last tile, and waiting for that last step left
  // "Sharpening this photo" on a picture that was already clear.
  return input.paintedZoom >= input.requestedZoom - 2;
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
