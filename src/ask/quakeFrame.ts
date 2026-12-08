import { MAX_CAMERA_DISTANCE } from "../lib/cameraZoom";
import {
  frameBox,
  type FrameOcclusion,
  type PairFrame,
} from "../lib/placeFrame";
import { measureFrameOcclusion } from "../lib/shotFrame";
import { DRAPE_EXIT_DISTANCE } from "../lib/terrainView";
import { degreesPerPixel, sourceTileLevel } from "../lib/tiles";
import { LAYERS, type LayerId } from "../lib/timeline";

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
  focus?: { lat: number; lon: number } | null
): QuakeFacing | null {
  const usable = points.filter(
    (point) => Number.isFinite(point.lat) && Number.isFinite(point.lon)
  );
  if (usable.length === 0) return null;
  let best: QuakeFacing | null = null;
  for (const seed of usable) {
    const gathered = gatherFacing(usable, seed, focus ?? null, FACING_CAP_DEG);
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
 * Aim and distance that hold the facing quakes in the open part of the
 * window, and never close enough to smear the monthly base.
 */
export function frameQuakeAnswer(
  points: readonly { lat: number; lon: number }[],
  view: QuakeFrameView,
  focus?: { lat: number; lon: number } | null
): PairFrame | null {
  const facing = quakeFacing(points, focus);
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
  // The cap already picked quakes that fit in one glance at the sharp
  // distance. A tight box keeps the camera from backing out to a tiny
  // globe. frameBox still slides that glance out from under the panels.
  return frameBox(boxAround(facing.lat, facing.lon, 12), frame, sharp);
}

/** Frame the quakes into the gap the panels and the answer card leave open. */
export function poseForQuakeAnswer(
  points: readonly { lat: number; lon: number }[],
  layerId: LayerId,
  focus?: { lat: number; lon: number } | null
): PairFrame | null {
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
  if (occlude.right > 0.05) occlude.right = Math.min(0.7, occlude.right + 0.04);
  if (occlude.bottom > 0.05) {
    occlude.bottom = Math.min(0.7, occlude.bottom + 0.03);
  }
  return frameQuakeAnswer(
    points,
    {
      fovDeg: FOV_DEG,
      aspect: width / height,
      occlude,
      padding: 0.04,
      heightPx: height,
      coarseDegPerPixel: coarseDegreesForLayer(layerId),
    },
    focus
  );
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

function wrapDegrees(lon: number): number {
  return ((((lon + 180) % 360) + 360) % 360) - 180;
}

function clamp(value: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, value));
}
