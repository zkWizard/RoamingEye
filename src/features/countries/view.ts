import { frameBox, type PairFrameView } from "../../lib/placeFrame";
import {
  longitudeArc,
  placeFixFromGeometry,
  type PlaceFix,
} from "../../lib/search/outline";

export interface CountryView {
  lat: number;
  lon: number;
  distance: number;
}

const MIN_DISTANCE = 1.22;
const MAX_DISTANCE = 4.2;
const CAPITAL_DISTANCE = 1.06;
const NEARBY_GAP_DEG = 3;
const WHOLE_LAT_SPAN = 42;
const WHOLE_LON_SPAN = 52;

function longitudeOnArc(lon: number, west: number): number {
  const wrapped = ((((lon + 180) % 360) + 360) % 360) - 180;
  return wrapped < west - 1e-4 ? wrapped + 360 : wrapped;
}

function outerRingArea(ring: unknown): number {
  if (!Array.isArray(ring)) return 0;
  const points: [number, number][] = [];
  for (const point of ring) {
    if (!Array.isArray(point)) continue;
    const lon = point[0];
    const lat = point[1];
    if (typeof lon !== "number" || typeof lat !== "number") continue;
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;
    points.push([lon, lat]);
  }
  if (points.length < 3) return 0;
  const arc = longitudeArc(points.map(([lon]) => lon));
  if (!arc || arc.span === 0) return 0;
  const toRad = Math.PI / 180;
  let area = 0;
  let prevLon = longitudeOnArc(points[0]![0], arc.west);
  let prevLat = points[0]![1];
  for (let i = 1; i < points.length; i++) {
    const lon = longitudeOnArc(points[i]![0], arc.west);
    const lat = points[i]![1];
    area +=
      (lon - prevLon) * (Math.sin(prevLat * toRad) + Math.sin(lat * toRad));
    prevLon = lon;
    prevLat = lat;
  }
  return Math.abs(area);
}

function lonGap(
  aWest: number,
  aEast: number,
  bWest: number,
  bEast: number
): number {
  const span = (west: number, east: number): number =>
    east >= west ? east - west : east + 360 - west;
  const overlap =
    span(aWest, bEast) + span(bWest, aEast) <
    span(aWest, aEast) + span(bWest, bEast) + 1e-6;
  if (overlap) return 0;
  const eastOfA = bWest >= aEast ? bWest - aEast : bWest + 360 - aEast;
  const eastOfB = aWest >= bEast ? aWest - bEast : aWest + 360 - bEast;
  return Math.min(eastOfA, eastOfB);
}

function boxesNear(a: PlaceFix, b: PlaceFix, gap: number): boolean {
  const [aSouth, aNorth, aWest, aEast] = a.boundingBox;
  const [bSouth, bNorth, bWest, bEast] = b.boundingBox;
  const latGap =
    aSouth > bNorth ? aSouth - bNorth : bSouth > aNorth ? bSouth - aNorth : 0;
  return latGap <= gap && lonGap(aWest, aEast, bWest, bEast) <= gap;
}

function unionFix(parts: readonly PlaceFix[]): PlaceFix | null {
  if (parts.length === 0) return null;
  const lons: number[] = [];
  let south = Infinity;
  let north = -Infinity;
  for (const part of parts) {
    south = Math.min(south, part.boundingBox[0]);
    north = Math.max(north, part.boundingBox[1]);
    lons.push(part.boundingBox[2], part.boundingBox[3], part.lon);
  }
  const arc = longitudeArc(lons);
  if (!arc) return null;
  return {
    lat: (south + north) / 2,
    lon: arc.center,
    boundingBox: [south, north, arc.west, arc.east],
  };
}

function polygonParts(geometry: unknown): unknown[] {
  const record =
    geometry && typeof geometry === "object"
      ? (geometry as { type?: unknown; coordinates?: unknown })
      : null;
  if (record?.type === "MultiPolygon" && Array.isArray(record.coordinates)) {
    return record.coordinates;
  }
  return geometry ? [geometry] : [];
}

function lonSpanOf(fix: PlaceFix): number {
  const west = fix.boundingBox[2];
  const east = fix.boundingBox[3];
  return east >= west ? east - west : east + 360 - west;
}

/** Frame nearby islands together, and leave far overseas land out. */
export function countryLandFix(geometry: unknown): PlaceFix | null {
  const parts = polygonParts(geometry);
  if (parts.length <= 1) return placeFixFromGeometry(geometry);
  const scored: { fix: PlaceFix; area: number }[] = [];
  for (const polygon of parts) {
    if (!Array.isArray(polygon) || polygon.length === 0) continue;
    const piece = { type: "Polygon", coordinates: polygon };
    const fix = placeFixFromGeometry(piece);
    if (!fix) continue;
    scored.push({
      fix,
      area: outerRingArea(polygon[0]),
    });
  }
  if (scored.length === 0) return placeFixFromGeometry(geometry);
  const whole = unionFix(scored.map((part) => part.fix));
  if (
    whole &&
    whole.boundingBox[1] - whole.boundingBox[0] <= WHOLE_LAT_SPAN &&
    lonSpanOf(whole) <= WHOLE_LON_SPAN
  ) {
    return whole;
  }
  scored.sort((a, b) => b.area - a.area);
  const included = [scored[0]!];
  let grew = true;
  while (grew) {
    grew = false;
    for (const part of scored) {
      if (included.includes(part)) continue;
      if (
        included.some((kept) => boxesNear(kept.fix, part.fix, NEARBY_GAP_DEG))
      ) {
        included.push(part);
        grew = true;
      }
    }
  }
  return unionFix(included.map((part) => part.fix));
}

function lonSpan(west: number, east: number): number {
  if (west <= east) return east - west;
  return east + 360 - west;
}

/** Camera distance that shows a whole country, not a street close-up. */
export function viewDistanceForBox(
  boundingBox: [number, number, number, number],
  lat: number
): number {
  const [south, north, west, east] = boundingBox;
  const latSpan = Math.max(0, north - south);
  const width = lonSpan(west, east) * Math.cos((lat * Math.PI) / 180);
  const span = Math.max(latSpan, width, 1);
  const distance = 1.16 + span / 68;
  return Math.min(
    MAX_DISTANCE,
    Math.max(MIN_DISTANCE, Math.round(distance * 100) / 100)
  );
}

export function viewFromFix(fix: PlaceFix, frame?: PairFrameView): CountryView {
  if (frame) {
    const framed = frameBox(fix.boundingBox, frame, MIN_DISTANCE, MAX_DISTANCE);
    return {
      lat: framed.lat,
      lon: framed.lon,
      distance: Math.max(MIN_DISTANCE, framed.distance),
    };
  }
  return {
    lat: fix.lat,
    lon: fix.lon,
    distance: viewDistanceForBox(fix.boundingBox, fix.lat),
  };
}

/** City overview, well above the ground. 0.42 would sit inside the globe. */
export function capitalCloseDistance(): number {
  return CAPITAL_DISTANCE;
}
