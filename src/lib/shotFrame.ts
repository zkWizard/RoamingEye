import { PerspectiveCamera, Vector3 } from "three";
import {
  clampPitch,
  poseUp,
  poseVectors,
  wrapHeading,
  type GlobePose,
} from "./cameraPose";
import { latLngToVector3 } from "./geo";
import type { FrameOcclusion } from "./placeFrame";

/**
 * Where a tour stop sits in the window.
 *
 * The camera aims at the middle of the whole window. The story card and
 * the timeline cover that middle, so the place the shot is about lands
 * low, under the timeline. This slides the picture until that place sits
 * in the centre of the open rectangle.
 *
 * While a tour is playing, the layer list, the search field, and the
 * view toolbar are tucked away. Those edges are clear even during the
 * fade, because the fade keeps them painted for a moment.
 *
 * Loaded when a story opens. The entry chunk stays on its size budget.
 */

export interface NdcRect {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface NdcPoint {
  x: number;
  y: number;
}

export interface ShotProjection {
  /** Look-at point, in normalized device coordinates. */
  subject: NdcPoint;
  /** Visible limb of the unit globe. */
  disc: NdcRect;
}

const LIMB_SAMPLES = 24;

function clamp(value: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, value));
}

/**
 * Open rectangle in normalized device coordinates. x grows right, y grows
 * up, and each edge is in [-1, 1]. Padding is a fraction of the viewport.
 * A very tall phone sheet is scaled back so a strip of the picture remains.
 */
export function freeRectFromOcclusion(
  occlude: FrameOcclusion,
  padding: number
): NdcRect {
  const pad = clamp(padding, 0, 0.12);
  const fit = (a: number, b: number): [number, number] => {
    const sum = a + b;
    if (sum <= 0.84) return [a, b];
    const scale = 0.84 / sum;
    return [a * scale, b * scale];
  };
  const [top, bottom] = fit(
    clamp(occlude.top, 0, 0.85) + pad,
    clamp(occlude.bottom, 0, 0.85) + pad
  );
  const [left, right] = fit(
    clamp(occlude.left, 0, 0.85) + pad,
    clamp(occlude.right, 0, 0.85) + pad
  );
  return {
    minX: -1 + 2 * left,
    maxX: 1 - 2 * right,
    minY: -1 + 2 * bottom,
    maxY: 1 - 2 * top,
  };
}

/**
 * How far to slide the picture, in normalized device coordinates.
 * Positive x moves the picture right. Positive y moves it up.
 *
 * The place the shot is about lands on the centre of the open rectangle.
 * A steep close view used to pin the horizon to the top of that rectangle
 * instead, which left the place in a thin band and the foreground under
 * the timeline.
 */
export function frameShift(subject: NdcPoint, free: NdcRect): NdcPoint {
  return {
    x: centerOn(subject.x, free.minX, free.maxX),
    y: centerOn(subject.y, free.minY, free.maxY),
  };
}

function centerOn(subject: number, freeMin: number, freeMax: number): number {
  const span = freeMax - freeMin;
  if (!(span > 0.08) || !Number.isFinite(subject)) return 0;
  const center = (freeMin + freeMax) / 2;
  const pad = Math.min(0.04, span * 0.08);
  const lo = freeMin + pad - subject;
  const hi = freeMax - pad - subject;
  const ideal = center - subject;
  if (!(hi > lo)) return ideal;
  return clamp(ideal, lo, hi);
}

/** Pan added to projection elements 8 and 9. The picture moves by `shift`. */
export function projectionPan(shift: NdcPoint): NdcPoint {
  return { x: -shift.x, y: -shift.y };
}

/**
 * Subject and limb for the same pose the globe camera draws.
 * Pitch 0 looks at the earth's centre. A tilt looks at the ground point.
 */
function poseCamera(
  pose: GlobePose,
  surface: number,
  fovDeg: number,
  aspect: number
): PerspectiveCamera {
  const camera = new PerspectiveCamera(
    fovDeg,
    Math.max(0.2, aspect),
    0.01,
    200
  );
  const tilted =
    clampPitch(pose.pitch) >= 0.05 ||
    Math.abs(wrapHeading(pose.heading)) >= 0.05;
  if (!tilted) {
    camera.up.set(0, 1, 0);
    camera.position.copy(latLngToVector3(pose.lat, pose.lon, pose.distance));
    camera.lookAt(0, 0, 0);
  } else {
    const { eye, target } = poseVectors(pose, surface);
    camera.up.copy(poseUp(eye, target, pose.pitch));
    camera.position.copy(eye);
    camera.lookAt(target);
  }
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  return camera;
}

/** Where a ground point lands before the picture slides. */
export function projectGround(
  pose: GlobePose,
  lat: number,
  lon: number,
  surface: number,
  fovDeg: number,
  aspect: number
): NdcPoint {
  const camera = poseCamera(pose, surface, fovDeg, aspect);
  const ndc = latLngToVector3(lat, lon, surface).project(camera);
  return { x: ndc.x, y: ndc.y };
}

export function projectShot(
  pose: GlobePose,
  surface: number,
  fovDeg: number,
  aspect: number
): ShotProjection {
  const camera = poseCamera(pose, surface, fovDeg, aspect);
  const subjectVec = latLngToVector3(pose.lat, pose.lon, surface).project(
    camera
  );
  const subjectNdc = { x: subjectVec.x, y: subjectVec.y };
  const eye = camera.position;
  const radius = Math.max(0.2, Math.min(surface, eye.length() - 1e-3));
  const axis = eye.clone().normalize();
  // Circle where the view grazes a sphere of `radius`.
  const centerDist = (radius * radius) / eye.length();
  const center = axis.clone().multiplyScalar(centerDist);
  const radial = Math.sqrt(
    Math.max(0, radius * radius - centerDist * centerDist)
  );
  const helper =
    Math.abs(axis.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0);
  const u = new Vector3().crossVectors(axis, helper).normalize();
  const v = new Vector3().crossVectors(axis, u).normalize();
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  const sample = new Vector3();
  for (let i = 0; i < LIMB_SAMPLES; i++) {
    const angle = (i / LIMB_SAMPLES) * Math.PI * 2;
    sample
      .copy(center)
      .addScaledVector(u, radial * Math.cos(angle))
      .addScaledVector(v, radial * Math.sin(angle));
    const ndc = sample.project(camera);
    if (!Number.isFinite(ndc.x) || !Number.isFinite(ndc.y)) continue;
    if (ndc.x < minX) minX = ndc.x;
    if (ndc.x > maxX) maxX = ndc.x;
    if (ndc.y < minY) minY = ndc.y;
    if (ndc.y > maxY) maxY = ndc.y;
  }
  if (!Number.isFinite(minX)) {
    minX = subjectNdc.x - 0.2;
    maxX = subjectNdc.x + 0.2;
    minY = subjectNdc.y - 0.2;
    maxY = subjectNdc.y + 0.2;
  }
  return {
    subject: { x: subjectNdc.x, y: subjectNdc.y },
    disc: { minX, maxX, minY, maxY },
  };
}

export interface ShotFrameInput extends GlobePose {
  fovDeg: number;
  width: number;
  height: number;
  surface: number;
}

/** Projection pan that puts this pose's subject in the open part of the window. */
export function panForPose(input: ShotFrameInput): NdcPoint {
  const width = Math.max(1, input.width);
  const height = Math.max(1, input.height);
  const occlude = measureFrameOcclusion(width, height);
  const free = freeRectFromOcclusion(occlude, 0.04);
  const shot = projectShot(input, input.surface, input.fovDeg, width / height);
  return projectionPan(frameShift(shot.subject, free));
}

/**
 * Tucked while a tour plays. The fade still paints them, so a visibility
 * check would keep the old, crowded safe area until the fade finished.
 */
const TOUR_CINEMA_CLEAR = new Set([".toolbar", ".search", ".actions"]);

/**
 * Fractions of the viewport covered by the story card, the timeline, and
 * the top bar. While a tour plays, the layer list and the view toolbar
 * are not part of this. 0 is a clear edge.
 */
export function measureFrameOcclusion(
  width: number,
  height: number
): FrameOcclusion {
  const occlude: FrameOcclusion = { top: 0, right: 0, bottom: 0, left: 0 };
  if (typeof document === "undefined") return occlude;
  const cinema = document.documentElement.dataset.tourCinema === "1";
  const take = (selector: string): void => {
    if (cinema && TOUR_CINEMA_CLEAR.has(selector)) return;
    const el = document.querySelector(selector);
    if (!(el instanceof HTMLElement)) return;
    if (!visible(el)) return;
    absorb(occlude, el.getBoundingClientRect(), width, height);
  };
  take(".stories__card");
  take(".toolbar");
  take(".overlay--bottom");
  take(".overlay--top");
  take(".search");
  take(".actions");
  // The wordmark and the search field share a top band even when neither
  // one spans the window. Keep the horizon below that band.
  const band = (selector: string): void => {
    if (cinema && TOUR_CINEMA_CLEAR.has(selector)) return;
    const el = document.querySelector(selector);
    if (!(el instanceof HTMLElement) || !visible(el)) return;
    const rect = el.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 8) return;
    if (rect.top > height * 0.2) return;
    occlude.top = Math.max(occlude.top, rect.bottom / height);
  };
  band(".brand");
  band(".search");
  band(".actions");
  return occlude;
}

/**
 * Chrome around a drawn close-up. The open chart and the layer list are
 * columns. A folded chart is only a chip, so it does not shrink the photo.
 */
export function measureStudyOcclusion(
  width: number,
  height: number
): FrameOcclusion {
  const occlude = measureFrameOcclusion(width, height);
  if (typeof document === "undefined") return occlude;
  const probe = document.querySelector("#probe-panel");
  if (
    probe instanceof HTMLElement &&
    probe.classList.contains("is-open") &&
    !probe.classList.contains("is-photo-chip")
  ) {
    const rect = probe.getBoundingClientRect();
    if (rect.width > 80 && rect.height > 80 && rect.left < width * 0.45) {
      occlude.left = Math.max(
        occlude.left,
        Math.min(0.48, rect.right / Math.max(width, 1))
      );
    }
  }
  const dock = document.querySelector(".overlay--bottom");
  if (dock instanceof HTMLElement && visible(dock)) {
    const rect = dock.getBoundingClientRect();
    if (rect.height > 8 && rect.top > height * 0.4) {
      occlude.bottom = Math.max(
        occlude.bottom,
        (height - rect.top) / Math.max(height, 1)
      );
    }
  }
  return occlude;
}

function visible(el: HTMLElement): boolean {
  if (el.hidden) return false;
  const style = getComputedStyle(el);
  return style.display !== "none" && style.visibility !== "hidden";
}

function absorb(
  occlude: FrameOcclusion,
  rect: DOMRect,
  width: number,
  height: number
): void {
  if (rect.width < 8 || rect.height < 8) return;
  // Compass buttons are small. A column or a bar is not.
  if (rect.width < 120 && rect.height < 120) return;
  const widthFrac = rect.width / width;
  const heightFrac = rect.height / height;
  const touchesLeft = rect.left < width * 0.08;
  const touchesRight = rect.right > width * 0.92;
  // A compass stack is tall and narrow. A story card or the layer list
  // is a real column, wide enough to cover the place.
  const column = rect.width >= 160 && rect.height > 80 && widthFrac < 0.55;
  if (touchesLeft && !touchesRight && column) {
    occlude.left = Math.max(occlude.left, rect.right / width);
  }
  if (touchesRight && !touchesLeft && column) {
    occlude.right = Math.max(occlude.right, (width - rect.left) / width);
  }
  if (rect.top < height * 0.16 && widthFrac > 0.45 && heightFrac < 0.4) {
    occlude.top = Math.max(occlude.top, rect.bottom / height);
  }
  if (widthFrac > 0.55 && rect.top > height * 0.34) {
    occlude.bottom = Math.max(occlude.bottom, (height - rect.top) / height);
  }
}
