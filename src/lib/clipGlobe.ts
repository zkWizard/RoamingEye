/**
 * Camera distance that keeps the whole globe inside a Save video frame.
 *
 * A straight-down whole Earth view already fits on a laptop. Circling tilts
 * to 3D, and that tilt drops the limb off the bottom of the canvas. The
 * recorder can only keep what the canvas drew, so the clip pulls back first.
 */

import { PerspectiveCamera, Vector3 } from "three";
import { applyPose } from "./cameraPose";

/** A little outside the science sphere, so the lit limb stays in the picture. */
export const CLIP_GLOBE_RADIUS = 1.03;
/** Keep the limb off the caption edges, in clip fractions. */
export const CLIP_GLOBE_MARGIN = 0.12;

export interface ClipGlobeView {
  fovDeg: number;
  width: number;
  height: number;
  lat: number;
  lon: number;
  pitch: number;
  heading: number;
  surface?: number;
  radius?: number;
  margin?: number;
}

const scratch = new Vector3();

function limbSpan(
  view: ClipGlobeView,
  distance: number,
  heading: number
): number {
  const width = Math.max(1, view.width);
  const height = Math.max(1, view.height);
  const camera = new PerspectiveCamera(view.fovDeg, width / height, 0.01, 100);
  const surface = view.surface ?? 1;
  applyPose(
    camera,
    {
      lat: view.lat,
      lon: view.lon,
      distance,
      pitch: view.pitch,
      heading,
    },
    surface
  );
  camera.updateMatrixWorld(true);
  camera.updateProjectionMatrix();
  const radius = view.radius ?? CLIP_GLOBE_RADIUS;
  let span = 0;
  for (let i = 0; i <= 36; i++) {
    const lat = -90 + (180 * i) / 36;
    for (let j = 0; j < 72; j++) {
      const lon = -180 + (360 * j) / 72;
      const phi = ((90 - lat) * Math.PI) / 180;
      const theta = ((lon + 180) * Math.PI) / 180;
      scratch.set(
        -radius * Math.sin(phi) * Math.cos(theta),
        radius * Math.cos(phi),
        radius * Math.sin(phi) * Math.sin(theta)
      );
      const toCam = camera.position.clone().sub(scratch).normalize();
      if (scratch.clone().normalize().dot(toCam) < 0) continue;
      scratch.project(camera);
      span = Math.max(span, Math.abs(scratch.x), Math.abs(scratch.y));
    }
  }
  return span;
}

/** True when every heading keeps the limb inside the frame. */
export function clipGlobeFits(view: ClipGlobeView, distance: number): boolean {
  const limit = 1 - (view.margin ?? CLIP_GLOBE_MARGIN);
  for (let step = 0; step < 8; step++) {
    const heading = view.heading + (360 * step) / 8;
    if (limbSpan(view, distance, heading) > limit) return false;
  }
  return true;
}

/**
 * Nearest distance that keeps the whole globe in frame. Never closer than
 * the distance already on screen.
 */
export function clipGlobeFitDistance(
  view: ClipGlobeView,
  currentDistance: number
): number {
  const floor = Math.max(currentDistance, 2.2);
  if (clipGlobeFits(view, floor)) return floor;
  let lo = floor;
  let hi = Math.max(floor * 1.5, 8);
  while (!clipGlobeFits(view, hi) && hi < 16) hi *= 1.25;
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2;
    if (clipGlobeFits(view, mid)) hi = mid;
    else lo = mid;
  }
  return hi;
}
