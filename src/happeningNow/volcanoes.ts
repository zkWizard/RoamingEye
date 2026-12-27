/**
 * Live volcano rows from NASA EONET. Parsing stays pure so tests never
 * need the network. A missing point is dropped. Nothing is invented.
 */

export const VOLCANO_ACTIVE_MS = 45 * 24 * 60 * 60 * 1000;
export const VOLCANO_CAP = 6;

export const EONET_VOLCANOES_URL =
  "https://eonet.gsfc.nasa.gov/api/v3/events?status=open&category=volcanoes&limit=40";

export interface VolcanoSeed {
  id: string;
  name: string;
  place: string;
  lat: number;
  lon: number;
  time: number | null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object") return null;
  return value as Record<string, unknown>;
}

function asString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function finitePoint(lat: number, lon: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lon);
}

/** "Karangtang Volcano, Indonesia" becomes name and country. */
export function splitVolcanoTitle(title: string): {
  name: string;
  place: string;
} {
  const cleaned = title.replace(/\s+Volcano\b/gi, "").trim();
  const comma = cleaned.lastIndexOf(",");
  if (comma > 0) {
    return {
      name: cleaned.slice(0, comma).trim() || cleaned,
      place: cleaned.slice(comma + 1).trim(),
    };
  }
  return { name: cleaned || "A volcano", place: "" };
}

function latestPoint(geometry: unknown): {
  lat: number;
  lon: number;
  time: number | null;
} | null {
  if (!Array.isArray(geometry) || geometry.length === 0) return null;
  for (let index = geometry.length - 1; index >= 0; index -= 1) {
    const row = asRecord(geometry[index]);
    if (!row) continue;
    const coords = row.coordinates;
    if (!Array.isArray(coords) || coords.length < 2) continue;
    const lon = Number(coords[0]);
    const lat = Number(coords[1]);
    if (!finitePoint(lat, lon)) continue;
    const stamp = asString(row.date);
    const time = stamp ? Date.parse(stamp) : Number.NaN;
    return {
      lat,
      lon,
      time: Number.isFinite(time) ? time : null,
    };
  }
  return null;
}

export function parseEonetVolcanoes(body: unknown): VolcanoSeed[] {
  const root = asRecord(body);
  const events = root?.events;
  if (!Array.isArray(events)) return [];
  const seeds: VolcanoSeed[] = [];
  for (const entry of events) {
    const row = asRecord(entry);
    if (!row) continue;
    const id = asString(row.id);
    const title = asString(row.title);
    if (!id || !title) continue;
    const point = latestPoint(row.geometry);
    if (!point) continue;
    const split = splitVolcanoTitle(title);
    seeds.push({
      id,
      name: split.name,
      place: split.place,
      lat: point.lat,
      lon: point.lon,
      time: point.time,
    });
  }
  return seeds;
}

/** Keep recently active volcanoes, newest first, and cap the list. */
export function activeVolcanoes(
  seeds: readonly VolcanoSeed[],
  now: number,
  windowMs = VOLCANO_ACTIVE_MS,
  cap = VOLCANO_CAP
): VolcanoSeed[] {
  return seeds
    .filter((seed) => {
      if (!finitePoint(seed.lat, seed.lon)) return false;
      if (seed.time === null) return true;
      if (!Number.isFinite(seed.time) || seed.time > now) return false;
      return now - seed.time <= windowMs;
    })
    .sort((a, b) => (b.time ?? 0) - (a.time ?? 0))
    .slice(0, cap);
}
