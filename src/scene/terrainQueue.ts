/**
 * The shared tile download queue starts work from a frame callback, and it
 * arms that callback only once. If the callback never runs, `scheduled`
 * stays set, nothing is in flight, and every later request waits forever.
 * Elevation parses sit on that queue, so the globe keeps the coarse tile
 * and a city search draws one stretched texel instead of the satellite photo.
 */

/**
 * Below this, the camera is in a city. The tilted frustum still reaches a
 * long way, and holding every sibling of the tile under the camera keeps the
 * coarse parent on screen until that whole set has parsed.
 */
export const CITY_METRES_PER_PIXEL = 400;

export interface QueueLoad {
  waiting: number;
  running: number;
}

/**
 * Orbit waits for the whole level, so a turn does not open a hole. A city
 * view does not: the camera is inside a tile that covers a huge area, and
 * one off-screen sibling still parsing would leave that coarse parent up.
 * The parent is one stretched texel.
 */
export function holdCoarseParent(metresPerPixel: number): boolean {
  return !(metresPerPixel > 0 && metresPerPixel < CITY_METRES_PER_PIXEL);
}

/**
 * An unready sibling blocks the refine when this is true. A city ignores
 * siblings outside the frustum. The one the camera can see still blocks,
 * so the parent stays until that tile can replace it.
 */
export function offscreenSiblingBlocksRefine(
  city: boolean,
  inFrustum: boolean
): boolean {
  if (inFrustum) return true;
  return !city;
}

/**
 * The tile under the camera is drawn once it has loaded. In a city an
 * off-screen sibling that is still parsing does not hold the coarse parent
 * on screen. From orbit the whole level has to be ready, so a turn does
 * not open a hole.
 */
export function showLoadedCityTile(input: {
  city: boolean;
  inViewLoaded: boolean;
  offscreenStillParsing: boolean;
}): boolean {
  if (!input.inViewLoaded) return false;
  if (input.city) return true;
  return !input.offscreenStillParsing;
}

/**
 * True when queued work will not start on its own. A queue that is already
 * running is left alone so the concurrency cap still holds.
 */
export function queueNeedsPump(queue: QueueLoad): boolean {
  return queue.waiting > 0 && queue.running <= 0;
}

/**
 * Terrain parses a tile only after its photo overlay is ready, and the
 * default queue runs two of those at a time. A city landing then sits on
 * the coarse parent while dozens of tiles wait. A phone stays lower so the
 * decode work does not pile up.
 */
export function cityParseJobs(input: {
  close: boolean;
  street: boolean;
  phone: boolean;
}): number {
  if (!input.close) return 2;
  if (input.phone) return input.street ? 8 : 6;
  return input.street ? 16 : 12;
}

/**
 * True when this frame should refine the mesh. A settled view always does.
 * A fast flight does not: parsing every altitude sits ahead of the city.
 * Once the camera is close to the altitude it is heading for, it refines
 * on the way in so the photo is not waiting until the camera has stopped.
 */
/** Cache settings while the camera is leaving a close view, and the normal ones. */
export function zoomCacheLimits(input: {
  holding: boolean;
  itemCount: number;
}): { unloadPercent: number; maxSize: number; maxBytes: number } {
  if (!input.holding) {
    return {
      unloadPercent: 0.05,
      maxSize: 8000,
      maxBytes: 0.4 * 1024 * 1024 * 1024,
    };
  }
  // A zoom out used to drop hundreds of street tiles in one frame, and the
  // picture sat still until that finished. Keep the cache full and drop
  // only a couple of tiles so the camera can move first.
  return {
    unloadPercent: 0.0004,
    maxSize: Math.max(1, input.itemCount),
    maxBytes: Number.POSITIVE_INFINITY,
  };
}

export function shouldStreamTiles(input: {
  frameMove: number;
  sinceLastMs: number;
  nearTarget: boolean;
  /** A wheel zoom is still gliding. The camera moves before the mesh refines. */
  gliding?: boolean;
}): boolean {
  if (input.gliding) return false;
  if (!(input.frameMove > 0.004)) return true;
  return input.nearTarget && input.sinceLastMs >= 120;
}

/**
 * A place sample pauses tile downloads. A city photo still needs them,
 * including the moment after landing before the first close picture paints.
 */
export function keepCityPhotoStream(input: {
  sampling: boolean;
  closePhotoWanted: boolean;
}): boolean {
  return !input.sampling || input.closePhotoWanted;
}
