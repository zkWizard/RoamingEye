import type { Position } from "../../lib/geojson";
import type { FireDetection, FirePerimeter, FireRing } from "./types";

/** Keep the hottest, most confident pixels if a day is enormous. */
export const MAX_DETECTIONS = 90_000;

const CONFIDENCE_RANK: Record<string, number> = {
  high: 0,
  h: 0,
  nominal: 1,
  n: 1,
  low: 2,
  l: 2,
};

export function dedupeDetections(
  detections: readonly FireDetection[]
): FireDetection[] {
  const seen = new Set<string>();
  const out: FireDetection[] = [];
  for (const detection of detections) {
    const key = [
      detection.satellite ?? "",
      detection.acquiredDate ?? "",
      detection.acquiredTime ?? "",
      detection.lat.toFixed(3),
      detection.lon.toFixed(3),
    ].join("|");
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(detection);
  }
  return out;
}

export function limitDetections(
  detections: readonly FireDetection[],
  max = MAX_DETECTIONS
): FireDetection[] {
  if (detections.length <= max) return detections.slice();
  return detections
    .slice()
    .sort((a, b) => {
      const rank = confidenceRank(a.confidence) - confidenceRank(b.confidence);
      if (rank !== 0) return rank;
      return (b.frp ?? 0) - (a.frp ?? 0);
    })
    .slice(0, max);
}

function confidenceRank(confidence: string | null): number {
  if (!confidence) return 3;
  return CONFIDENCE_RANK[confidence.trim().toLowerCase()] ?? 3;
}

export interface FireDayAttempt {
  date: string;
  /** At least one tile for this day came back. A CORS failure is not loaded. */
  anyLoaded: boolean;
  count: number;
}

/**
 * Newest day that actually has hot spots.
 * A day that failed to load is skipped, so a missing today still reaches
 * yesterday. A published day with no hot spots is used only when no day
 * in the list has any.
 */
export function pickFireDay<T extends FireDayAttempt>(
  days: readonly T[]
): T | null {
  let empty: T | null = null;
  for (const day of days) {
    if (!day.anyLoaded) continue;
    if (day.count > 0) return day;
    empty ??= day;
  }
  return empty;
}

/**
 * Join tiles that loaded. `null` is a tile that failed (a Suomi NPP 404
 * comes back without a CORS header, so the browser reports a network
 * error). One failed tile must not throw away the satellites that loaded.
 */
export function rowsFromTileBatches(
  batches: ReadonlyArray<readonly FireDetection[] | null>
): { rows: FireDetection[]; anyLoaded: boolean } {
  const rows: FireDetection[] = [];
  let anyLoaded = false;
  for (const batch of batches) {
    if (!batch) continue;
    anyLoaded = true;
    rows.push(...batch);
  }
  return { rows, anyLoaded };
}

export function parseWfigsPerimeters(raw: unknown): FirePerimeter[] {
  if (!raw || typeof raw !== "object") {
    throw new Error("WFIGS perimeters must be an object");
  }
  const record = raw as Record<string, unknown>;
  if (record.error) throw new Error("WFIGS perimeters request failed");
  const features = record.features;
  if (!Array.isArray(features)) {
    throw new Error("WFIGS perimeters have no features");
  }
  const out: FirePerimeter[] = [];
  for (let index = 0; index < features.length; index += 1) {
    const perimeter = parsePerimeter(features[index], index);
    if (perimeter) out.push(perimeter);
  }
  return out;
}

function parsePerimeter(raw: unknown, index: number): FirePerimeter | null {
  if (!raw || typeof raw !== "object") return null;
  const feature = raw as Record<string, unknown>;
  const props =
    feature.properties && typeof feature.properties === "object"
      ? (feature.properties as Record<string, unknown>)
      : {};
  const rings = ringsFromGeometry(feature.geometry);
  if (rings.length === 0) return null;
  const anchorRing = rings.reduce((best, ring) =>
    ring.length > best.length ? ring : best
  );
  const anchor = ringAnchor(anchorRing);
  const name =
    textProp(props, "poly_IncidentName") ??
    textProp(props, "attr_IncidentName") ??
    "Unnamed fire";
  const id =
    textProp(props, "attr_UniqueFireIdentifier") ??
    `perimeter:${index}:${name}`;
  return {
    id,
    name,
    acres:
      positive(numberProp(props, "attr_IncidentSize")) ??
      positive(numberProp(props, "poly_GISAcres")),
    discoveredMs: numberProp(props, "attr_FireDiscoveryDateTime"),
    containedPct: contained(numberProp(props, "attr_PercentContained")),
    stateCode: textProp(props, "attr_POOState"),
    rings,
    lat: anchor.lat,
    lon: anchor.lon,
  };
}

function ringsFromGeometry(geometry: unknown): FireRing[] {
  if (!geometry || typeof geometry !== "object") return [];
  const geom = geometry as Record<string, unknown>;
  if (geom.type === "Polygon") return outerRings(geom.coordinates, false);
  if (geom.type === "MultiPolygon") return outerRings(geom.coordinates, true);
  return [];
}

function outerRings(raw: unknown, multi: boolean): FireRing[] {
  if (!Array.isArray(raw)) return [];
  const polygons = multi ? raw : [raw];
  const rings: FireRing[] = [];
  for (const polygon of polygons) {
    if (!Array.isArray(polygon) || polygon.length === 0) continue;
    const ring = cleanRing(polygon[0]);
    if (ring) rings.push(ring);
  }
  return rings;
}

function cleanRing(raw: unknown): FireRing | null {
  if (!Array.isArray(raw)) return null;
  const ring: FireRing = [];
  for (const item of raw) {
    if (!Array.isArray(item) || item.length < 2) continue;
    const lon = finite(item[0]);
    const lat = finite(item[1]);
    if (lon === null || lat === null) continue;
    ring.push([lon, lat]);
  }
  if (ring.length >= 2) {
    const first = ring[0]!;
    const last = ring[ring.length - 1]!;
    if (first[0] === last[0] && first[1] === last[1]) ring.pop();
  }
  return ring.length >= 3 ? ring : null;
}

/** Even-odd test. `ring` is longitude, latitude. */
export function pointInRing(
  lon: number,
  lat: number,
  ring: readonly Position[]
): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const xi = ring[i]![0];
    const yi = ring[i]![1];
    const xj = ring[j]![0];
    const yj = ring[j]![1];
    const crosses = yi > lat !== yj > lat;
    if (!crosses) continue;
    const xCross = ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (lon < xCross) inside = !inside;
  }
  return inside;
}

export function ringAnchor(ring: readonly Position[]): {
  lon: number;
  lat: number;
} {
  let lon = 0;
  let lat = 0;
  for (const point of ring) {
    lon += point[0];
    lat += point[1];
  }
  const count = ring.length || 1;
  return { lon: lon / count, lat: lat / count };
}

function textProp(props: Record<string, unknown>, key: string): string | null {
  const value = props[key];
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function numberProp(
  props: Record<string, unknown>,
  key: string
): number | null {
  return finite(props[key]);
}

function finite(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function positive(value: number | null): number | null {
  if (value === null || value <= 0) return null;
  return value;
}

function contained(value: number | null): number | null {
  if (value === null || value < 0 || value > 100) return null;
  return value;
}
