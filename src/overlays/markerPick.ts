import { Vector3, type PerspectiveCamera, type Points } from "three";

/** A mouse can aim. A few pixels past the drawn marker is enough. */
export const MARKER_TAP_DESKTOP_PX = 18;

/**
 * A finger on a phone. 44px is the usual minimum touch target, and these
 * markers are only a few pixels wide when the whole Earth is on screen.
 */
export const MARKER_TAP_PHONE_PX = 44;

export interface ScreenPoint {
  x: number;
  y: number;
}

export function markerTapSlopPx(coarse: boolean): number {
  return coarse ? MARKER_TAP_PHONE_PX : MARKER_TAP_DESKTOP_PX;
}

/** Coarse pointer, or a narrow window, where a finger is the pointer. */
export function markerTapIsCoarse(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(pointer: coarse), (max-width: 540px)").matches;
}

/**
 * Closest screen point within `maxDist`.
 *
 * The hash cell is the radius itself. A fixed 24px cell drops a phone tap
 * that lands a finger-width away from the marker, because that marker sits
 * two cells over and the search only looks at neighbours.
 */
export function pickNearestScreen(
  points: readonly ScreenPoint[],
  pointerX: number,
  pointerY: number,
  maxDist: number
): { index: number; dist: number } | null {
  if (
    !(maxDist > 0) ||
    !Number.isFinite(pointerX) ||
    !Number.isFinite(pointerY)
  ) {
    return null;
  }
  const cell = maxDist;
  const buckets = new Map<string, number[]>();
  for (let index = 0; index < points.length; index += 1) {
    const point = points[index];
    if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) {
      continue;
    }
    const key = `${Math.floor(point.x / cell)},${Math.floor(point.y / cell)}`;
    const list = buckets.get(key);
    if (list) list.push(index);
    else buckets.set(key, [index]);
  }
  const cx = Math.floor(pointerX / cell);
  const cy = Math.floor(pointerY / cell);
  let best = -1;
  let bestDist = maxDist;
  for (let ox = -1; ox <= 1; ox += 1) {
    for (let oy = -1; oy <= 1; oy += 1) {
      const list = buckets.get(`${cx + ox},${cy + oy}`);
      if (!list) continue;
      for (const index of list) {
        const point = points[index];
        if (!point) continue;
        const dist = Math.hypot(point.x - pointerX, point.y - pointerY);
        if (dist <= bestDist) {
          bestDist = dist;
          best = index;
        }
      }
    }
  }
  return best < 0 ? null : { index: best, dist: bestDist };
}

export interface MarkerHit {
  /** Which cloud, in the order passed to {@link pickMarkers}. */
  cloud: number;
  index: number;
  screenDist: number;
  x: number;
  y: number;
  z: number;
}

/**
 * Project marker clouds and return the closest one facing the camera.
 * Coordinates are canvas-local pixels, matching {@link MapOverlay.pick}.
 * Markers on the far side of the globe are skipped.
 */
export function pickMarkers(
  clouds: readonly Points[],
  camera: PerspectiveCamera,
  pointerX: number,
  pointerY: number,
  width: number,
  height: number,
  maxDist = markerTapSlopPx(markerTapIsCoarse())
): MarkerHit | null {
  if (!(width > 0) || !(height > 0)) return null;
  const cameraDir = new Vector3().copy(camera.position);
  if (cameraDir.lengthSq() === 0) return null;
  cameraDir.normalize();
  const scratch = new Vector3();
  let best: MarkerHit | null = null;
  for (let cloud = 0; cloud < clouds.length; cloud += 1) {
    const points = clouds[cloud];
    if (!points) continue;
    const attr = points.geometry.getAttribute("position");
    if (!attr) continue;
    const screen: ScreenPoint[] = new Array(attr.count);
    const world: { x: number; y: number; z: number }[] = new Array(attr.count);
    for (let index = 0; index < attr.count; index += 1) {
      const x = attr.getX(index);
      const y = attr.getY(index);
      const z = attr.getZ(index);
      world[index] = { x, y, z };
      const facing = x * cameraDir.x + y * cameraDir.y + z * cameraDir.z;
      if (!(facing > 0)) {
        screen[index] = { x: Number.NaN, y: Number.NaN };
        continue;
      }
      scratch.set(x, y, z).project(camera);
      screen[index] = {
        x: (scratch.x * 0.5 + 0.5) * width,
        y: (-scratch.y * 0.5 + 0.5) * height,
      };
    }
    const found = pickNearestScreen(screen, pointerX, pointerY, maxDist);
    if (!found) continue;
    const at = world[found.index];
    if (!at) continue;
    if (!best || found.dist < best.screenDist) {
      best = {
        cloud,
        index: found.index,
        screenDist: found.dist,
        x: at.x,
        y: at.y,
        z: at.z,
      };
    }
  }
  return best;
}
