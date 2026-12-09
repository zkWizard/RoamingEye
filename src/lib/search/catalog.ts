import { parseCityList } from "../cities";
import { matchScore } from "./rank";
import {
  longitudeArc,
  placeFixFromGeometry,
  CITY_FRAME_PAD_DEG,
  pointBox,
  type PlaceFix,
} from "./outline";
import type { SearchHit } from "./provider";

interface IndexedPlace {
  name: string;
  subtitle: string;
  lat: number;
  lon: number;
  boundingBox: [number, number, number, number];
  boost: number;
}

const LIMIT = 6;

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : null;
}

/** Longitude unfolded onto the short arc that begins at `west`. */
function longitudeOnArc(lon: number, west: number): number {
  const wrapped = ((((lon + 180) % 360) + 360) % 360) - 180;
  // A sample that only rounds past `west` is still on this side of the cut.
  return wrapped < west - 1e-4 ? wrapped + 360 : wrapped;
}

/**
 * Area of an outer ring, on the short longitude arc.
 *
 * A date-line ring is stored with coordinates on both sides of ±180.
 * Integrating those numbers in storage order measures the long way
 * around the world, and a speck of an island can outrank the mainland.
 */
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
  let prevLon = longitudeOnArc(points[0][0], arc.west);
  let prevLat = points[0][1];
  for (let i = 1; i < points.length; i++) {
    const lon = longitudeOnArc(points[i][0], arc.west);
    const lat = points[i][1];
    area +=
      (lon - prevLon) * (Math.sin(prevLat * toRad) + Math.sin(lat * toRad));
    prevLon = lon;
    prevLat = lat;
  }
  return Math.abs(area);
}

/**
 * Where a country or state search should fly.
 *
 * The box of a whole MultiPolygon can sit in the ocean: France includes
 * French Guiana, and the United States includes Alaska. The main part is
 * the polygon with the largest outer ring. A single polygon is unchanged,
 * and the chosen part still uses the short longitude arc.
 */
function mainPartFix(geometry: unknown): PlaceFix | null {
  const record = asRecord(geometry);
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

function indexCountries(json: unknown, subtitle: string): IndexedPlace[] {
  const root = asRecord(json);
  const features = root && Array.isArray(root.features) ? root.features : [];
  const out: IndexedPlace[] = [];
  for (const feature of features) {
    const record = asRecord(feature);
    const properties = record ? asRecord(record.properties) : null;
    const name =
      properties && typeof properties.name === "string" ? properties.name : "";
    if (!name || !record) continue;
    const fix = mainPartFix(record.geometry);
    if (!fix) continue;
    const admin =
      subtitle === "State"
        ? typeof properties?.admin === "string"
          ? properties.admin
          : ""
        : subtitle;
    out.push({
      name,
      subtitle: admin || subtitle,
      lat: fix.lat,
      lon: fix.lon,
      boundingBox: fix.boundingBox,
      boost: subtitle === "Country" ? 40 : 0,
    });
  }
  return out;
}

function indexVolcanoes(json: unknown): IndexedPlace[] {
  const root = asRecord(json);
  const records = Array.isArray(json)
    ? json
    : root && Array.isArray(root.records)
      ? root.records
      : [];
  const out: IndexedPlace[] = [];
  for (const entry of records) {
    const record = asRecord(entry);
    if (!record || typeof record.name !== "string") continue;
    const lat = typeof record.lat === "number" ? record.lat : NaN;
    const lon = typeof record.lon === "number" ? record.lon : NaN;
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const kind = typeof record.type === "string" ? record.type : "Volcano";
    const country = typeof record.country === "string" ? record.country : "";
    out.push({
      name: record.name,
      subtitle: country ? `${kind} · ${country}` : kind,
      lat,
      lon,
      boundingBox: pointBox(lat, lon, 0.3),
      boost: 0,
    });
  }
  return out;
}

function indexCities(json: unknown): IndexedPlace[] {
  return parseCityList(json).map((city) => ({
    name: city.name,
    subtitle: city.country ?? "City",
    lat: city.lat,
    lon: city.lon,
    boundingBox: pointBox(city.lat, city.lon, CITY_FRAME_PAD_DEG),
    boost: Math.min(30, Math.log10((city.pop ?? 0) + 10)),
  }));
}

export function matchPlaces(
  records: readonly IndexedPlace[],
  query: string,
  group: string,
  limit = LIMIT
): SearchHit[] {
  const hits: SearchHit[] = [];
  for (const record of records) {
    const base = matchScore(query, record.name);
    if (base === null) continue;
    hits.push({
      id: `${group}:${record.name}:${record.lat.toFixed(3)}`,
      group,
      title: record.name,
      subtitle: record.subtitle,
      score: base + record.boost,
      data: {
        type: "place",
        name: record.name,
        subtitle: record.subtitle,
        lat: record.lat,
        lon: record.lon,
        boundingBox: record.boundingBox,
        geometry: null,
      },
    });
  }
  hits.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
  return hits.slice(0, limit);
}

export interface PlaceCatalog {
  cities: IndexedPlace[];
  countries: IndexedPlace[];
  states: IndexedPlace[];
  volcanoes: IndexedPlace[];
}

export function catalogFromJson(files: {
  cities: unknown;
  countries: unknown;
  states: unknown;
  volcanoes: unknown;
}): PlaceCatalog {
  return {
    cities: indexCities(files.cities),
    countries: indexCountries(files.countries, "Country"),
    states: indexCountries(files.states, "State"),
    volcanoes: indexVolcanoes(files.volcanoes),
  };
}

let catalogPromise: Promise<PlaceCatalog> | undefined;

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load ${url}`);
  return response.json() as Promise<unknown>;
}

/** The bundled place lists, fetched once. A failed file degrades to empty. */
export function loadPlaceCatalog(
  base = import.meta.env.BASE_URL
): Promise<PlaceCatalog> {
  catalogPromise ??= (async () => {
    const load = async (file: string): Promise<unknown> => {
      try {
        return await fetchJson(`${base}data/${file}`);
      } catch (error) {
        console.warn(`RoamingEye: search index skipped ${file}`, error);
        return null;
      }
    };
    const [cities, countries, states, volcanoes] = await Promise.all([
      load("cities.json"),
      load("countries.geojson"),
      load("admin1.geojson"),
      load("volcanoes.json"),
    ]);
    return catalogFromJson({ cities, countries, states, volcanoes });
  })();
  return catalogPromise;
}

/** Test hook. */
export function resetPlaceCatalog(): void {
  catalogPromise = undefined;
}
