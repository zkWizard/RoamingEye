import {
  countryLabelOpacity,
  oceanLabelOpacity,
  READABLE_LABEL_OPACITY,
} from "../lib/atlasBorders";
import { MAX_CAMERA_DISTANCE } from "../lib/cameraZoom";
import {
  FRAME_BOX_PAD,
  frameBox,
  groundAngleFromCamera,
  openViewAngles,
  type FrameOcclusion,
  type PairFrame,
} from "../lib/placeFrame";
import { measureFrameOcclusion } from "../lib/shotFrame";
import { DRAPE_EXIT_DISTANCE } from "../lib/terrainView";
import { degreesPerPixel, sourceTileLevel } from "../lib/tiles";
import { LAYERS, type LayerId } from "../lib/timeline";
import { ANSWER_MARKER_MAX_PX } from "./quakeMarkers";

/** Degrees per pixel of the 2048-px orbital picture. See TiledImageryOverlay. */
export const BASE_GLOBE_DEG_PER_PIXEL = 0.176;

/** Same vertical field as the globe camera in main.ts. */
const FOV_DEG = 45;

/**
 * How many screen pixels one source texel may cover before the monthly
 * picture reads as a smear. One pixel keeps the orbital base a map.
 */
const MAX_TEXEL_PIXELS = 1.25;

export interface QuakeFrameView {
  fovDeg: number;
  aspect: number;
  occlude: FrameOcclusion;
  padding: number;
  heightPx: number;
  /** Coarser of the orbital base and the layer on screen, in degrees. */
  coarseDegPerPixel: number;
}

/**
 * Closest an answer may fly. Nearer than this, the monthly base stretches
 * into color blocks. The terrain drape does the same, so the floor stays
 * outside that band too.
 */
export function sharpImageryDistance(
  degreesPerSourcePixel: number,
  viewportHeightPx: number,
  fovDeg = FOV_DEG,
  maxTexelPixels = MAX_TEXEL_PIXELS
): number {
  const texels = Math.max(1, maxTexelPixels);
  const height = Math.max(1, viewportHeightPx);
  const cell = Math.max(0.01, degreesPerSourcePixel);
  const arc = (cell / texels) * height;
  const fitted = distanceForGroundArc(arc, fovDeg);
  return Math.min(MAX_CAMERA_DISTANCE, Math.max(DRAPE_EXIT_DISTANCE, fitted));
}

/**
 * Camera distance at which a vertical ground arc fills the field of view.
 * A very wide arc, one the horizon would clip, stays at a full-globe view.
 */
export function distanceForGroundArc(arcDeg: number, fovDeg: number): number {
  const gamma = (Math.min(150, Math.max(1, arcDeg)) * Math.PI) / 180 / 2;
  const beta = (fovDeg * Math.PI) / 180 / 2;
  const sum = gamma + beta;
  if (!(beta > 0.05) || sum >= Math.PI / 2 - 0.04) return 3.2;
  const distance = Math.sin(sum) / Math.sin(beta);
  return Number.isFinite(distance) ? distance : 3.2;
}

/** Coarser texel of the orbital base and this layer's own grid. */
export function coarseDegreesForLayer(layerId: LayerId): number {
  const wmts = LAYERS[layerId].wmts;
  if (!wmts) return BASE_GLOBE_DEG_PER_PIXEL;
  return Math.max(
    BASE_GLOBE_DEG_PER_PIXEL,
    degreesPerPixel(sourceTileLevel(wmts))
  );
}

interface QuakeArc {
  south: number;
  north: number;
  west: number;
  span: number;
  midLat: number;
  midLon: number;
}

/** Shortest arc that holds every quake, plus the latitude spread. */
export function quakeArc(
  points: readonly { lat: number; lon: number }[]
): QuakeArc | null {
  const usable = points.filter(
    (point) => Number.isFinite(point.lat) && Number.isFinite(point.lon)
  );
  if (usable.length === 0) return null;
  let south = 90;
  let north = -90;
  const longitudes: number[] = [];
  for (const point of usable) {
    south = Math.min(south, point.lat);
    north = Math.max(north, point.lat);
    longitudes.push(wrapDegrees(point.lon));
  }
  const occupied = occupiedLongitude(longitudes);
  return {
    south,
    north,
    west: occupied.west,
    span: occupied.span,
    midLat: (south + north) / 2,
    midLon: wrapDegrees(occupied.west + occupied.span / 2),
  };
}

/**
 * Great-circle radius, in degrees, of the group an answer puts on screen.
 * Wider than this, the rest are on the far side at a distance where the
 * monthly picture is still a map.
 */
export const FACING_CAP_DEG = 62;

export interface QuakeFacing {
  lat: number;
  lon: number;
  /** Quakes that land on the facing side. The rest stay drawn, around the back. */
  members: { lat: number; lon: number }[];
  /** Greatest distance from the aim to a member, in degrees. */
  radiusDeg: number;
}

/**
 * The side of the Earth that shows the most quakes at once. `focus`, when
 * the question is about one quake, has to be one of them.
 */
export function quakeFacing(
  points: readonly { lat: number; lon: number }[],
  focus?: { lat: number; lon: number } | null,
  cap = FACING_CAP_DEG
): QuakeFacing | null {
  const usable = points.filter(
    (point) => Number.isFinite(point.lat) && Number.isFinite(point.lon)
  );
  if (usable.length === 0) return null;
  const limit = Math.min(FACING_CAP_DEG, Math.max(8, cap));
  let best: QuakeFacing | null = null;
  for (const seed of usable) {
    const gathered = gatherFacing(usable, seed, focus ?? null, limit);
    if (!gathered) continue;
    if (
      !best ||
      gathered.members.length > best.members.length ||
      (gathered.members.length === best.members.length &&
        gathered.radiusDeg < best.radiusDeg)
    ) {
      best = gathered;
    }
  }
  return best;
}

/**
 * Closest an answer sits while a sea name is still fully on.
 * Nearer than this, ocean names fade and a wide day fills the limb.
 */
export const LABEL_FRAME_NEAR = 3.22;

/**
 * Farthest an answer sits while a country name is still fully on.
 * Farther than this, the letters fade and the marks crowd the limb.
 */
export const LABEL_FRAME_FAR = 3.72;

/** Room around a glowing disc, in CSS pixels, so the rim clears the chrome. */
const MARKER_CLEAR_PX = ANSWER_MARKER_MAX_PX / 2 + 8;

/**
 * Largest half-angle, in degrees, that keeps a counted mark inside the
 * open rectangle and inside the globe. A phone band is much narrower
 * than a laptop, and the disc itself needs room above the pill.
 */
export function answerFitHalfDeg(view: QuakeFrameView): number {
  const sharp = sharpImageryDistance(
    view.coarseDegPerPixel,
    view.heightPx,
    view.fovDeg
  );
  const distance = Math.min(
    MAX_CAMERA_DISTANCE,
    Math.max(sharp, LABEL_FRAME_FAR)
  );
  const angles = openViewAngles(view);
  const beta = (view.fovDeg * Math.PI) / 180 / 2;
  const height = Math.max(1, view.heightPx);
  const margin = Math.atan((MARKER_CLEAR_PX / (height / 2)) * Math.tan(beta));
  const limb = Math.asin(Math.min(0.98, 1 / Math.max(1.05, distance)));
  const edge = Math.max(0.05, limb - margin);
  // The flight aims the group into the free rectangle, so that rectangle
  // is the room. Counting the screen-center shift as lost limb room as
  // well made a side panel shrink a laptop group to a speck.
  const halfV = Math.min(edge, Math.max(0.05, angles.halfV - margin));
  const halfH = Math.min(edge, Math.max(0.05, angles.halfH - margin));
  const ground = Math.min(
    groundAngleFromCamera(halfV, distance),
    groundAngleFromCamera(halfH, distance)
  );
  const halfDeg = ((ground / FRAME_BOX_PAD) * 180) / Math.PI;
  return Math.min(FACING_CAP_DEG, Math.max(8, halfDeg));
}

/** True when a country or sea name is strong enough to read at this distance. */
export function namesReadableAt(distance: number): boolean {
  return (
    Math.max(countryLabelOpacity(distance), oceanLabelOpacity(distance)) >=
    READABLE_LABEL_OPACITY
  );
}

/** The group the answer puts on screen for this window. */
export function quakeAnswerCluster(
  points: readonly { lat: number; lon: number }[],
  view: QuakeFrameView,
  focus?: { lat: number; lon: number } | null
): QuakeFacing | null {
  return quakeFacing(points, focus, answerFitHalfDeg(view));
}

/**
 * Aim and distance that hold the facing quakes in the open part of the
 * window, and never close enough to smear the monthly base.
 * A wide day flies out until that group fits. A day that wraps the
 * Earth keeps the densest group that the open band can hold.
 */
export function frameQuakeAnswer(
  points: readonly { lat: number; lon: number }[],
  view: QuakeFrameView,
  focus?: { lat: number; lon: number } | null
): PairFrame | null {
  const facing = quakeAnswerCluster(points, view, focus);
  if (!facing) return null;
  const sharp = sharpImageryDistance(
    view.coarseDegPerPixel,
    view.heightPx,
    view.fovDeg
  );
  const frame = {
    fovDeg: view.fovDeg,
    aspect: view.aspect,
    occlude: view.occlude,
    padding: view.padding,
  };
  const half = Math.min(
    answerFitHalfDeg(view),
    Math.max(8, facing.radiusDeg + 4)
  );
  const near = Math.max(sharp, LABEL_FRAME_NEAR);
  const far = Math.max(sharp, LABEL_FRAME_FAR);
  const pose = frameBox(boxAround(facing.lat, facing.lon, half), frame, near);
  if (pose.distance > far) return { ...pose, distance: far };
  return pose;
}

/** A plain phrase for the group on screen: "around Japan", "in the Pacific". */
export function clusterPhrase(
  points: readonly { lat: number; lon: number; place?: string | null }[]
): string {
  const named = majorityRegion(points);
  if (named) return `around ${named}`;
  const usable = points.filter(
    (point) => Number.isFinite(point.lat) && Number.isFinite(point.lon)
  );
  if (usable.length === 0) return "on this side of the globe";
  const aim = meanLatLon(usable);
  return coarsePhrase(aim.lat, aim.lon);
}

/** The open window an answer should frame, or null outside a browser. */
export function measureQuakeView(layerId: LayerId): QuakeFrameView | null {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return null;
  }
  const width = Math.max(1, window.innerWidth);
  const height = Math.max(1, window.innerHeight);
  const occlude = measureFrameOcclusion(width, height);
  const card = document.querySelector(".answer-card");
  if (card instanceof HTMLElement && !card.hidden) {
    const rect = card.getBoundingClientRect();
    if (rect.height > 8 && rect.top < height * 0.45) {
      occlude.top = Math.max(occlude.top, rect.bottom / height);
    }
  }
  // The card is painted with the sentence, sometimes a moment after this
  // measure. On a phone it covers the top of the globe either way.
  if (width <= 540) occlude.top = Math.max(occlude.top, 0.26);
  if (occlude.right > 0.05) occlude.right = Math.min(0.7, occlude.right + 0.04);
  if (occlude.bottom > 0.05) {
    occlude.bottom = Math.min(0.7, occlude.bottom + 0.03);
  }
  return {
    fovDeg: FOV_DEG,
    aspect: width / height,
    occlude,
    padding: 0.04,
    heightPx: height,
    coarseDegPerPixel: coarseDegreesForLayer(layerId),
  };
}

/** Frame the quakes into the gap the panels and the answer card leave open. */
export function poseForQuakeAnswer(
  points: readonly { lat: number; lon: number }[],
  layerId: LayerId,
  focus?: { lat: number; lon: number } | null
): PairFrame | null {
  const view = measureQuakeView(layerId);
  if (!view) return null;
  return frameQuakeAnswer(points, view, focus);
}

function gatherFacing(
  points: readonly { lat: number; lon: number }[],
  seed: { lat: number; lon: number },
  focus: { lat: number; lon: number } | null,
  cap: number
): QuakeFacing | null {
  if (focus && centralAngleDeg(seed, focus) > cap) return null;
  const first = points.filter((point) => centralAngleDeg(seed, point) <= cap);
  const center = meanLatLon(first);
  const members = points.filter(
    (point) => centralAngleDeg(center, point) <= cap
  );
  if (members.length === 0) return null;
  if (focus && !members.some((point) => centralAngleDeg(point, focus) < 0.01)) {
    return null;
  }
  const aim = meanLatLon(members);
  const radiusDeg = members.reduce(
    (max, point) => Math.max(max, centralAngleDeg(aim, point)),
    0
  );
  return { lat: aim.lat, lon: aim.lon, members, radiusDeg };
}

function meanLatLon(points: readonly { lat: number; lon: number }[]): {
  lat: number;
  lon: number;
} {
  let x = 0;
  let y = 0;
  let z = 0;
  for (const point of points) {
    const vector = toUnit(point.lat, point.lon);
    x += vector.x;
    y += vector.y;
    z += vector.z;
  }
  return fromUnit(x, y, z);
}

function centralAngleDeg(
  a: { lat: number; lon: number },
  b: { lat: number; lon: number }
): number {
  const u = toUnit(a.lat, a.lon);
  const v = toUnit(b.lat, b.lon);
  const dot = Math.min(1, Math.max(-1, u.x * v.x + u.y * v.y + u.z * v.z));
  return (Math.acos(dot) * 180) / Math.PI;
}

function toUnit(lat: number, lon: number): { x: number; y: number; z: number } {
  const phi = (lat * Math.PI) / 180;
  const lam = (lon * Math.PI) / 180;
  const cos = Math.cos(phi);
  return { x: cos * Math.cos(lam), y: cos * Math.sin(lam), z: Math.sin(phi) };
}

function fromUnit(
  x: number,
  y: number,
  z: number
): { lat: number; lon: number } {
  const scale = Math.hypot(x, y, z) || 1;
  return {
    lat: (Math.asin(z / scale) * 180) / Math.PI,
    lon: (Math.atan2(y, x) * 180) / Math.PI,
  };
}

function occupiedLongitude(longitudes: readonly number[]): {
  west: number;
  span: number;
} {
  const unique = [...new Set(longitudes.map((lon) => wrapDegrees(lon)))].sort(
    (a, b) => a - b
  );
  if (unique.length <= 1) {
    return { west: unique[0] ?? 0, span: 0 };
  }
  let maxGap = 0;
  let start = unique[0];
  for (let i = 0; i < unique.length; i++) {
    const a = unique[i];
    const b = i + 1 < unique.length ? unique[i + 1] : unique[0] + 360;
    const gap = b - a;
    if (gap > maxGap) {
      maxGap = gap;
      start = b;
    }
  }
  return { west: wrapDegrees(start), span: Math.max(0, 360 - maxGap) };
}

function boxAround(
  lat: number,
  lon: number,
  half: number
): [number, number, number, number] {
  return [
    clamp(lat - half, -70, 70),
    clamp(lat + half, -70, 70),
    wrapDegrees(lon - half),
    wrapDegrees(lon + half),
  ];
}

function majorityRegion(
  points: readonly { place?: string | null }[]
): string | null {
  const counts = new Map<string, { label: string; count: number }>();
  for (const point of points) {
    const region = regionFromPlace(point.place);
    if (!region) continue;
    const key = region.toLowerCase();
    const existing = counts.get(key);
    if (existing) existing.count += 1;
    else counts.set(key, { label: region, count: 1 });
  }
  let best: { label: string; count: number } | null = null;
  let second = 0;
  for (const entry of counts.values()) {
    if (!best || entry.count > best.count) {
      second = best?.count ?? 0;
      best = entry;
    } else if (entry.count > second) {
      second = entry.count;
    }
  }
  if (!best || best.count < 2 || best.count <= second) return null;
  return best.label;
}

/** The part of a USGS place line that names a region, when it has one. */
function regionFromPlace(place: string | null | undefined): string | null {
  if (!place) return null;
  const trimmed = place.trim().replace(/\s+/g, " ");
  if (!trimmed) return null;
  const comma = trimmed.lastIndexOf(",");
  let region = comma >= 0 ? trimmed.slice(comma + 1).trim() : "";
  if (!region) {
    if (/\bkm\b/i.test(trimmed)) return null;
    const of = trimmed.match(/\bof\s+(?:the\s+)?([A-Za-z][^,]+)$/);
    if (of) region = of[1].trim();
  }
  region = region.replace(/\s+region$/i, "").trim();
  if (region.length < 3) return null;
  if (/^(near|off|offshore)$/i.test(region)) return null;
  return region;
}

function coarsePhrase(lat: number, lon: number): string {
  const east = wrapDegrees(lon);
  if (lat >= 54 && lat <= 72 && east >= -170 && east <= -130) {
    return "around Alaska";
  }
  if (lat >= 30 && lat <= 46 && east >= 128 && east <= 148) {
    return "around Japan";
  }
  if (lat >= 5 && lat <= 21 && east >= 117 && east <= 128) {
    return "around the Philippines";
  }
  if (lat >= -11 && lat <= 6 && east >= 95 && east <= 135) {
    return "around Indonesia";
  }
  if (lat >= -12 && lat <= 0 && east >= 140 && east <= 156) {
    return "around Papua New Guinea";
  }
  if (lat >= -46 && lat <= -17 && east >= -76 && east <= -67) {
    return "around Chile";
  }
  if (lat >= 32 && lat <= 42 && east >= -125 && east <= -114) {
    return "around California";
  }
  if (lat >= 66) return "in the Arctic";
  if (lat <= -60) return "in the Southern Ocean";
  if (east >= -70 && east < 20) return "in the Atlantic";
  if (lat < 32 && east >= 20 && east < 100) return "in the Indian Ocean";
  if (east >= 100 || east <= -100) return "in the Pacific";
  return "on this side of the globe";
}

function wrapDegrees(lon: number): number {
  return ((((lon + 180) % 360) + 360) % 360) - 180;
}

function clamp(value: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, value));
}
