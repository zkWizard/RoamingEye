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
const MAX_DISTANCE = 2.35;
const CAPITAL_DISTANCE = 0.42;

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

/** Frame the main landmass, so France is not pulled toward French Guiana. */
export function mainLandFix(geometry: unknown): PlaceFix | null {
  const record =
    geometry && typeof geometry === "object"
      ? (geometry as { type?: unknown; coordinates?: unknown })
      : null;
  const parts =
    record?.type === "MultiPolygon" && Array.isArray(record.coordinates)
      ? record.coordinates
      : null;
  if (!parts) return placeFixFromGeometry(geometry);
  let best: PlaceFix | null = null;
  let bestArea = 0;
  for (const polygon of parts) {
    if (!Array.isArray(polygon) || polygon.length === 0) continue;
    const area = outerRingArea(polygon[0]);
    if (area <= bestArea) continue;
    const fix = placeFixFromGeometry({
      type: "Polygon",
      coordinates: polygon,
    });
    if (!fix) continue;
    best = fix;
    bestArea = area;
  }
  return best ?? placeFixFromGeometry(geometry);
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

export function viewFromFix(fix: PlaceFix): CountryView {
  return {
    lat: fix.lat,
    lon: fix.lon,
    distance: viewDistanceForBox(fix.boundingBox, fix.lat),
  };
}

export function capitalCloseDistance(): number {
  return CAPITAL_DISTANCE;
}
