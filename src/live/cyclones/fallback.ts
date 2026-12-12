/**
 * Cyclone bundle: the hourly snapshot, then NOAA's CORS-open Active
 * Hurricanes layers, then the last bundle that parsed.
 */

import {
  LAST_GOOD_FEEDS,
  recallLastGood,
  rememberLastGood,
  type LastGoodStore,
} from "../../lib/lastGood";
import { cacheBust } from "../../lib/liveFresh";
import { fetchJson, isAbortError } from "../../lib/net";
import { readArcGisEdit } from "../feedHealth/parse";
import { parseCyclonesBundle } from "./parse";
import type { CyclonesBundle, CycloneStorm } from "./types";

const ARCGIS =
  "https://services9.arcgis.com/RHVPKKiFTONKtxq3/arcgis/rest/services/Active_Hurricanes_v1/FeatureServer";

/** Forecast position, forecast track, and error cone. */
export const NHC_ARCGIS_LAYERS = { position: 0, track: 2, cone: 4 } as const;

export function nhcArcGisQuery(layer: number): string {
  const params = new URLSearchParams({
    where: "1=1",
    outFields: "*",
    returnGeometry: "true",
    outSR: "4326",
    f: "geojson",
  });
  return `${ARCGIS}/${layer}/query?${params}`;
}

export async function loadCycloneBundle(
  snapshotUrl: string,
  deps?: {
    fetchJson?: (url: string) => Promise<unknown>;
    store?: LastGoodStore;
    now?: () => number;
  }
): Promise<CyclonesBundle> {
  const fetchBody = deps?.fetchJson ?? ((url: string) => fetchJson(url));
  const store = deps?.store;
  const now = deps?.now;
  const nowMs = now?.() ?? Date.now();
  // The live map is what Data status calls Tropical cyclones. The file on
  // this site is only a spare: it can sit for days when its pull request
  // has not landed, and then it says "no storms" while the map has some.
  try {
    const bundle = await loadArcGisCyclones(fetchBody, nowMs);
    await rememberLastGood(LAST_GOOD_FEEDS.cyclones, bundle, { store, now });
    return bundle;
  } catch (err) {
    if (isAbortError(err)) throw err;
    try {
      const bundle = parseCyclonesBundle(
        await fetchBody(cacheBust(snapshotUrl, nowMs))
      );
      await rememberLastGood(LAST_GOOD_FEEDS.cyclones, bundle, { store, now });
      return bundle;
    } catch (snapErr) {
      if (isAbortError(snapErr)) throw snapErr;
      const cached = await recallLastGood<CyclonesBundle>(
        LAST_GOOD_FEEDS.cyclones,
        { store }
      );
      if (cached) {
        return parseCyclonesBundle(cached.data);
      }
      throw err;
    }
  }
}

/** Layer record Data status reads for the hurricane map's edit time. */
export function nhcTrackLayerUrl(): string {
  return `${ARCGIS}/${NHC_ARCGIS_LAYERS.track}?f=json`;
}

async function loadArcGisCyclones(
  fetchBody: (url: string) => Promise<unknown>,
  now: number
): Promise<CyclonesBundle> {
  const [meta, positions, tracks, cones] = await Promise.all([
    fetchBody(cacheBust(nhcTrackLayerUrl(), now)).catch((err: unknown) => {
      if (isAbortError(err)) throw err;
      return null;
    }),
    fetchBody(cacheBust(nhcArcGisQuery(NHC_ARCGIS_LAYERS.position), now)),
    fetchBody(cacheBust(nhcArcGisQuery(NHC_ARCGIS_LAYERS.track), now)),
    fetchBody(cacheBust(nhcArcGisQuery(NHC_ARCGIS_LAYERS.cone), now)),
  ]);
  const edit = meta ? readArcGisEdit(meta) : null;
  return cyclonesFromArcGis({
    positions,
    tracks,
    cones,
    // Same clock Data status prints as "Newest data", not the moment we asked.
    generated: new Date(edit ?? now).toISOString(),
  });
}

interface ArcGisInput {
  positions: unknown;
  tracks: unknown;
  cones: unknown;
  generated: string;
}

/** Build the app's cyclone bundle from the three ArcGIS layers. */
export function cyclonesFromArcGis(input: ArcGisInput): CyclonesBundle {
  const positions = featuresOf(input.positions);
  const tracks = featuresOf(input.tracks);
  const cones = featuresOf(input.cones);
  const names = new Set<string>();
  for (const feature of [...positions, ...tracks, ...cones]) {
    const name = stormName(feature);
    if (name) names.add(name);
  }
  const storms: CycloneStorm[] = [];
  for (const name of names) {
    const storm = stormFrom(name, positions, tracks, cones);
    if (storm) storms.push(storm);
  }
  return { generated: input.generated, source: "nhc", storms };
}

function stormFrom(
  name: string,
  positions: Feature[],
  tracks: Feature[],
  cones: Feature[]
): CycloneStorm | null {
  const key = name.toUpperCase();
  const position = pickPosition(
    positions.filter((feature) => stormName(feature)?.toUpperCase() === key)
  );
  const trackFeature = tracks.find(
    (feature) => stormName(feature)?.toUpperCase() === key
  );
  const coneFeature = cones.find(
    (feature) => stormName(feature)?.toUpperCase() === key
  );
  const track = trackFeature ? lineFrom(trackFeature.geometry) : null;
  const cone = coneFeature ? polygonFrom(coneFeature.geometry) : null;
  const props = position?.properties ?? trackFeature?.properties ?? {};
  const latLon = position ? latLonOf(position) : null;
  const fromTrack = track?.coordinates[0];
  const lat = latLon?.lat ?? fromTrack?.[1] ?? null;
  const lon = latLon?.lon ?? fromTrack?.[0] ?? null;
  if (lat === null || lon === null) return null;
  const basin = text(props.BASIN) ?? "AL";
  const num = text(props.STORMNUM) ?? name;
  return {
    id: `${basin}-${num}-${name}`.replace(/\s+/g, "-"),
    name,
    classification: text(props.STORMTYPE) ?? "Unknown",
    intensityKnots: finite(props.MAXWIND),
    pressureMb: positive(finite(props.MSLP)),
    lat,
    lon,
    movementDirDeg: finite(props.TCDIR),
    movementSpeedMph: finite(props.TCSPD),
    lastUpdate: text(props.DATELBL) ?? text(props.ADVDATE),
    track,
    cone,
  };
}

interface Feature {
  properties?: Record<string, unknown>;
  geometry?: unknown;
}

function featuresOf(body: unknown): Feature[] {
  if (!body || typeof body !== "object") {
    throw new Error("ArcGIS cyclone response was not an object");
  }
  const record = body as { error?: unknown; features?: unknown };
  if (record.error) throw new Error("ArcGIS cyclone query failed");
  if (!Array.isArray(record.features)) {
    throw new Error("ArcGIS cyclone response has no features");
  }
  return record.features.filter(
    (feature): feature is Feature => !!feature && typeof feature === "object"
  );
}

function stormName(feature: Feature): string | null {
  return text(feature.properties?.STORMNAME);
}

function pickPosition(features: Feature[]): Feature | null {
  if (features.length === 0) return null;
  const current = features.find(
    (feature) => finite(feature.properties?.TAU) === 0
  );
  if (current) return current;
  return features.reduce((best, feature) => {
    const tau = finite(feature.properties?.TAU);
    const bestTau = finite(best.properties?.TAU);
    if (tau === null) return best;
    if (bestTau === null || tau < bestTau) return feature;
    return best;
  });
}

function latLonOf(feature: Feature): { lat: number; lon: number } | null {
  const lat = finite(feature.properties?.LAT);
  const lon = finite(feature.properties?.LON);
  if (lat !== null && lon !== null) return { lat, lon };
  const geometry = feature.geometry as
    { type?: string; coordinates?: unknown } | undefined;
  if (geometry?.type !== "Point" || !Array.isArray(geometry.coordinates)) {
    return null;
  }
  const pair = pairOf(geometry.coordinates);
  return pair ? { lon: pair[0], lat: pair[1] } : null;
}

function lineFrom(geometry: unknown): CycloneStorm["track"] {
  if (!geometry || typeof geometry !== "object") return null;
  const geom = geometry as { type?: string; coordinates?: unknown };
  if (geom.type === "LineString") {
    const coordinates = pairs(geom.coordinates);
    return coordinates ? { type: "LineString", coordinates } : null;
  }
  if (geom.type === "MultiLineString" && Array.isArray(geom.coordinates)) {
    const coordinates = geom.coordinates.flatMap((part) => pairs(part) ?? []);
    return coordinates.length >= 2 ? { type: "LineString", coordinates } : null;
  }
  return null;
}

function polygonFrom(geometry: unknown): CycloneStorm["cone"] {
  if (!geometry || typeof geometry !== "object") return null;
  const geom = geometry as { type?: string; coordinates?: unknown };
  if (geom.type === "Polygon" && Array.isArray(geom.coordinates)) {
    const rings = geom.coordinates
      .map((ring) => ringPairs(ring))
      .filter((ring): ring is [number, number][] => ring !== null);
    return rings.length > 0 ? { type: "Polygon", coordinates: rings } : null;
  }
  if (geom.type === "MultiPolygon" && Array.isArray(geom.coordinates)) {
    const first = geom.coordinates[0];
    return polygonFrom({ type: "Polygon", coordinates: first });
  }
  return null;
}

function pairs(raw: unknown): [number, number][] | null {
  if (!Array.isArray(raw)) return null;
  const out: [number, number][] = [];
  for (const item of raw) {
    const pair = pairOf(item);
    if (pair) out.push(pair);
  }
  return out.length >= 2 ? out : null;
}

function ringPairs(raw: unknown): [number, number][] | null {
  const line = pairs(raw);
  if (!line || line.length < 3) return null;
  return line;
}

function pairOf(item: unknown): [number, number] | null {
  if (!Array.isArray(item) || item.length < 2) return null;
  const lon = finite(item[0]);
  const lat = finite(item[1]);
  if (lon === null || lat === null) return null;
  return [lon, lat];
}

function text(value: unknown): string | null {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return typeof value === "string" && value.trim() ? value.trim() : null;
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
