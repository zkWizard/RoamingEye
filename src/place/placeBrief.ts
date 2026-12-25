import { offsetFromLongitude } from "../lib/zoneClock";
import { clockAt, weatherFallback } from "./whatsHere";
import { plainPlaceClock, weatherPhrase } from "./placeWords";

/**
 * The short brief a searched place shows. Parsing and wording only.
 * The network and the card live elsewhere.
 */

export interface PlaceTarget {
  name: string;
  lat: number;
  lon: number;
}

export interface NearbyEvent {
  kind: "quake" | "fire" | "storm";
  title: string;
  detail: string;
  lat: number;
  lon: number;
}

export interface PlaceBrief {
  name: string;
  description: string | null;
  photo: string | null;
  localTime: string | null;
  weather: string | null;
  today: string | null;
  sun: string | null;
  facts: string | null;
  nearby: NearbyEvent[];
  nearbyReady: boolean;
}

export const PLACE_BRIEF_TTL_MS = 20 * 60 * 1000;

const QUAKE_RADIUS_KM = 800;
const FIRE_RADIUS_KM = 600;
const STORM_RADIUS_KM = 1600;

export function emptyBrief(name: string): PlaceBrief {
  return {
    name,
    description: null,
    photo: null,
    localTime: null,
    weather: null,
    today: null,
    sun: null,
    facts: null,
    nearby: [],
    nearbyReady: false,
  };
}

export function lookingUpLine(name: string): string {
  return `Looking up ${name}.`;
}

export function placeHighlightFallback(name: string): string {
  return `A closer look at ${name}.`;
}

/** Local time and a season line, ready before the live weather answers. */
export function instantPlaceBrief(place: PlaceTarget, now: number): PlaceBrief {
  const offset = offsetFromLongitude(place.lon);
  const clock = clockAt(now, offset);
  const month = new Date(now).getUTCMonth() + 1;
  return {
    ...emptyBrief(place.name),
    description: lookingUpLine(place.name),
    localTime: plainPlaceClock(now, offset),
    weather: weatherFallback(place.lat, month, clock),
  };
}

export function placeCacheKey(name: string, lat: number, lon: number): string {
  return `${name.trim().toLowerCase()}|${lat.toFixed(2)}|${lon.toFixed(2)}`;
}

export function placeWeatherUrl(lat: number, lon: number): string {
  const coord = (value: number) => (Math.round(value * 1000) / 1000).toFixed(3);
  return (
    "https://api.open-meteo.com/v1/forecast" +
    `?latitude=${coord(lat)}&longitude=${coord(lon)}` +
    "&current=temperature_2m,weather_code" +
    "&daily=temperature_2m_max,temperature_2m_min,sunrise,sunset" +
    "&forecast_days=1&timezone=auto"
  );
}

export function wikiSummaryUrl(title: string): string {
  const slug = encodeURIComponent(title.trim().replace(/\s+/g, "_"));
  return `https://en.wikipedia.org/api/rest_v1/page/summary/${slug}`;
}

export function wikiGeoSearchUrl(lat: number, lon: number): string {
  const coord = `${lat.toFixed(3)}|${lon.toFixed(3)}`;
  return (
    "https://en.wikipedia.org/w/api.php?action=query&list=geosearch" +
    `&gscoord=${encodeURIComponent(coord)}&gsradius=10000&gslimit=8&format=json&origin=*`
  );
}

export function wikiSearchUrl(placeName: string): string {
  const query = encodeURIComponent(placeName.trim());
  return (
    "https://en.wikipedia.org/w/api.php?action=query&list=search" +
    `&srsearch=${query}&srlimit=6&format=json&origin=*`
  );
}

export function wikidataUrl(ids: readonly string[]): string {
  const list = ids.filter((id) => /^Q\d+$/.test(id)).join("|");
  return (
    "https://www.wikidata.org/w/api.php?action=wbgetentities" +
    `&ids=${list}&props=claims|labels&languages=en&format=json&origin=*`
  );
}

export function quakeFeedUrl(): string {
  return "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson";
}

export function fireFeedUrl(): string {
  return "https://eonet.gsfc.nasa.gov/api/v3/events?status=open&category=wildfires&limit=40";
}

export function stormFeedUrl(): string {
  return (
    "https://services9.arcgis.com/RHVPKKiFTONKtxq3/arcgis/rest/services/" +
    "Active_Hurricanes_v1/FeatureServer/0/query?where=1%3D1&outFields=*&returnGeometry=true&outSR=4326&f=geojson"
  );
}

export interface WeatherBrief {
  localTime: string | null;
  weather: string | null;
  today: string | null;
  sun: string | null;
  offsetHours: number | null;
}

export function parseWeatherBrief(
  json: unknown,
  nowMs: number
): WeatherBrief | null {
  if (!json || typeof json !== "object") return null;
  const row = json as Record<string, unknown>;
  const current =
    row.current && typeof row.current === "object"
      ? (row.current as Record<string, unknown>)
      : null;
  const daily =
    row.daily && typeof row.daily === "object"
      ? (row.daily as Record<string, unknown>)
      : null;
  const temp = asNumber(current?.temperature_2m);
  const code = asNumber(current?.weather_code);
  const offsetSeconds = asNumber(row.utc_offset_seconds);
  const offsetHours = offsetSeconds === null ? null : offsetSeconds / 3600;
  const weather =
    temp === null || code === null ? null : weatherPhrase(temp, code);
  const high = firstNumber(daily?.temperature_2m_max);
  const low = firstNumber(daily?.temperature_2m_min);
  const sunrise = firstString(daily?.sunrise);
  const sunset = firstString(daily?.sunset);
  const brief: WeatherBrief = {
    localTime:
      offsetHours === null ? null : plainPlaceClock(nowMs, offsetHours),
    weather,
    today: todayLine(low, high),
    sun: sunLine(sunrise, sunset),
    offsetHours,
  };
  if (!brief.localTime && !brief.weather && !brief.today && !brief.sun) {
    return null;
  }
  return brief;
}

export function todayLine(
  low: number | null,
  high: number | null
): string | null {
  if (low === null || high === null) return null;
  return `Today's low ${Math.round(low)}°C, high ${Math.round(high)}°C.`;
}

export function sunLine(
  sunrise: string | null,
  sunset: string | null
): string | null {
  const up = clockFromLocalIso(sunrise);
  const down = clockFromLocalIso(sunset);
  if (up && down) return `Sun up at ${up}, down at ${down}.`;
  if (up) return `Sun up at ${up}.`;
  if (down) return `Sun down at ${down}.`;
  return null;
}

export function clockFromLocalIso(value: string | null): string | null {
  if (!value) return null;
  const match = /T(\d{2}):(\d{2})/.exec(value);
  if (!match) return null;
  const hour24 = Number(match[1]);
  const minute = Number(match[2]);
  if (hour24 > 23 || minute > 59) return null;
  const suffix = hour24 >= 12 ? "pm" : "am";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${String(minute).padStart(2, "0")} ${suffix}`;
}

export interface WikiSnippet {
  title: string;
  description: string | null;
  photo: string | null;
  wikibase: string | null;
  lat: number | null;
  lon: number | null;
  disambiguation: boolean;
}

export function parseWikiSummary(json: unknown): WikiSnippet | null {
  if (!json || typeof json !== "object") return null;
  const row = json as Record<string, unknown>;
  const title = asText(row.title);
  if (!title) return null;
  const thumb =
    row.thumbnail && typeof row.thumbnail === "object"
      ? (row.thumbnail as Record<string, unknown>)
      : null;
  const coords =
    row.coordinates && typeof row.coordinates === "object"
      ? (row.coordinates as Record<string, unknown>)
      : null;
  const extract = asText(row.extract);
  const description = asText(row.description);
  const type = asText(row.type);
  return {
    title,
    description: oneLine(description, extract),
    photo: safePhoto(asText(thumb?.source)),
    wikibase: qid(asText(row.wikibase_item)),
    lat: asNumber(coords?.lat),
    lon: asNumber(coords?.lon),
    disambiguation:
      type === "disambiguation" ||
      /may refer to/i.test(extract ?? "") ||
      /may refer to/i.test(description ?? ""),
  };
}

export function wikiTooFar(
  placeLat: number,
  placeLon: number,
  wiki: WikiSnippet
): boolean {
  if (wiki.lat === null || wiki.lon === null) return false;
  return distanceKm(placeLat, placeLon, wiki.lat, wiki.lon) > 250;
}

export function parseGeoSearchTitles(json: unknown): string[] {
  if (!json || typeof json !== "object") return [];
  const query = (json as Record<string, unknown>).query;
  if (!query || typeof query !== "object") return [];
  const list = (query as Record<string, unknown>).geosearch;
  if (!Array.isArray(list) || list.length === 0) return [];
  const titles: string[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const title = asText((item as Record<string, unknown>).title);
    if (title) titles.push(title);
  }
  return titles;
}

/** Prefer a nearby article that still names the searched place. */
export function pickGeoSearchTitle(
  placeName: string,
  titles: readonly string[]
): string | null {
  if (titles.length === 0) return null;
  const needle = placeName.trim().toLowerCase();
  if (needle) {
    const named = titles.find((title) => title.toLowerCase().includes(needle));
    if (named) return named;
  }
  return titles[0] ?? null;
}

export function parseWikiSearchTitles(json: unknown): string[] {
  if (!json || typeof json !== "object") return [];
  const query = (json as Record<string, unknown>).query;
  if (!query || typeof query !== "object") return [];
  const list = (query as Record<string, unknown>).search;
  if (!Array.isArray(list) || list.length === 0) return [];
  const titles: string[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const title = asText((item as Record<string, unknown>).title);
    if (title) titles.push(title);
  }
  return titles;
}

/**
 * After a disambiguation page, prefer "Austin, Texas" over a nearby house
 * or a person who happens to share the name.
 */
export function pickWikiSearchTitle(
  placeName: string,
  titles: readonly string[]
): string | null {
  const needle = placeName.trim().toLowerCase();
  if (!needle) return titles[0] ?? null;
  const usable = titles.filter((title) => title.toLowerCase() !== needle);
  const prefixed = usable.find((title) => {
    const lower = title.toLowerCase();
    return lower.startsWith(`${needle},`) || lower.startsWith(`${needle} `);
  });
  if (prefixed) return prefixed;
  const named = usable.find((title) => title.toLowerCase().includes(needle));
  return named ?? null;
}

export function parseGeoSearchTitle(json: unknown): string | null {
  return parseGeoSearchTitles(json)[0] ?? null;
}

export function parsePlaceFacts(
  json: unknown,
  placeId: string
): {
  population: number | null;
  countryId: string | null;
  country: string | null;
} {
  const entity = entityOf(json, placeId);
  const claims =
    entity?.claims && typeof entity.claims === "object"
      ? (entity.claims as Record<string, unknown>)
      : null;
  const countryId = countryOf(claims?.P17);
  const countryEntity = countryId ? entityOf(json, countryId) : null;
  return {
    population: populationOf(claims?.P1082),
    countryId,
    country: labelOf(countryEntity),
  };
}

export function factsLine(
  country: string | null,
  population: number | null
): string | null {
  const people = population === null ? null : peopleWords(population);
  if (country && people) return `${country}, ${people}.`;
  if (people) return `${people[0].toUpperCase()}${people.slice(1)}.`;
  if (country) return country;
  return null;
}

export function peopleWords(count: number): string | null {
  if (!Number.isFinite(count) || count < 1) return null;
  const rounded = Math.round(count);
  if (rounded >= 1_000_000) {
    const millions = Math.round((rounded / 1_000_000) * 10) / 10;
    const text =
      millions >= 10 || Number.isInteger(millions)
        ? String(Math.round(millions * 10) / 10).replace(/\.0$/, "")
        : millions.toFixed(1);
    const noun = millions === 1 ? "person" : "people";
    if (millions === 1) return "about 1 million people";
    return `about ${text} million ${noun}`;
  }
  if (rounded >= 10_000) {
    const thousands = Math.round(rounded / 1000);
    return `about ${thousands.toLocaleString("en-US")} thousand people`;
  }
  return `about ${rounded.toLocaleString("en-US")} people`;
}

export function nearbyFromFeeds(
  place: PlaceTarget,
  quakes: unknown,
  fires: unknown,
  storms: unknown
): NearbyEvent[] {
  const items = [
    ...quakesNear(quakes, place.lat, place.lon),
    ...firesNear(fires, place.lat, place.lon),
    ...stormsNear(storms, place.lat, place.lon),
  ];
  items.sort((a, b) => {
    const left = distanceKm(place.lat, place.lon, a.lat, a.lon);
    const right = distanceKm(place.lat, place.lon, b.lat, b.lon);
    return left - right;
  });
  return items.slice(0, 4);
}

export function quakesNear(
  json: unknown,
  lat: number,
  lon: number
): NearbyEvent[] {
  const features = featuresOf(json);
  const out: NearbyEvent[] = [];
  for (const feature of features) {
    const point = pointOf(feature);
    if (!point) continue;
    const km = distanceKm(lat, lon, point.lat, point.lon);
    if (km > QUAKE_RADIUS_KM) continue;
    const props = propsOf(feature);
    const mag = asNumber(props.mag);
    if (mag === null) continue;
    const where = asText(props.place);
    out.push({
      kind: "quake",
      title: `A ${mag.toFixed(1)} quake`,
      detail: where ?? awayWords(km),
      lat: point.lat,
      lon: point.lon,
    });
  }
  return closest(out, lat, lon, 2);
}

export function firesNear(
  json: unknown,
  lat: number,
  lon: number
): NearbyEvent[] {
  if (!json || typeof json !== "object") return [];
  const events = (json as Record<string, unknown>).events;
  if (!Array.isArray(events)) return [];
  const out: NearbyEvent[] = [];
  for (const event of events) {
    if (!event || typeof event !== "object") continue;
    const row = event as Record<string, unknown>;
    const point = latestFirePoint(row.geometry);
    if (!point) continue;
    const km = distanceKm(lat, lon, point.lat, point.lon);
    if (km > FIRE_RADIUS_KM) continue;
    const title = fireTitle(asText(row.title));
    out.push({
      kind: "fire",
      title,
      detail: awayWords(km),
      lat: point.lat,
      lon: point.lon,
    });
  }
  return closest(out, lat, lon, 2);
}

export function stormsNear(
  json: unknown,
  lat: number,
  lon: number
): NearbyEvent[] {
  const features = featuresOf(json);
  const out: NearbyEvent[] = [];
  for (const feature of features) {
    const point = pointOf(feature);
    if (!point) continue;
    const km = distanceKm(lat, lon, point.lat, point.lon);
    if (km > STORM_RADIUS_KM) continue;
    const props = propsOf(feature);
    const name = asText(props.STORMNAME) ?? asText(props.name);
    if (!name) continue;
    const kind = stormKind(asText(props.STORMTYPE));
    out.push({
      kind: "storm",
      title: `${kind} ${name}`,
      detail: awayWords(km),
      lat: point.lat,
      lon: point.lon,
    });
  }
  return closest(out, lat, lon, 2);
}

export function distanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = Math.PI / 180;
  const dLat = (lat2 - lat1) * toRad;
  const dLon = (lon2 - lon1) * toRad;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function awayWords(km: number): string {
  const rounded = km >= 10 ? Math.round(km) : Math.round(km * 10) / 10;
  const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  if (km < 15) return "Very close";
  return `About ${text} km away`;
}

interface StoredBrief {
  at: number;
  brief: PlaceBrief;
}

const memory = new Map<string, StoredBrief>();

export function rememberPlaceBrief(
  key: string,
  brief: PlaceBrief,
  now: number
): void {
  memory.set(key, { at: now, brief });
}

export function recallPlaceBrief(key: string, now: number): PlaceBrief | null {
  const hit = memory.get(key);
  if (!hit) return null;
  if (now - hit.at > PLACE_BRIEF_TTL_MS) {
    memory.delete(key);
    return null;
  }
  return hit.brief;
}

export function clearPlaceBriefCache(): void {
  memory.clear();
}

export function packPlaceBrief(brief: PlaceBrief, now: number): string {
  return JSON.stringify({ at: now, brief });
}

export function unpackPlaceBrief(raw: string, now: number): PlaceBrief | null {
  try {
    const parsed = JSON.parse(raw) as StoredBrief;
    if (!parsed || typeof parsed.at !== "number" || !parsed.brief) return null;
    if (now - parsed.at > PLACE_BRIEF_TTL_MS) return null;
    if (typeof parsed.brief.name !== "string") return null;
    return parsed.brief;
  } catch {
    return null;
  }
}

function oneLine(
  description: string | null,
  extract: string | null
): string | null {
  if (
    description &&
    description.length <= 120 &&
    !/may refer to/i.test(description)
  ) {
    return sentence(description);
  }
  if (!extract) return description ? sentence(description) : null;
  const sentenceEnd = extract.search(/\.\s/);
  const first =
    sentenceEnd === -1 ? extract : extract.slice(0, sentenceEnd + 1);
  const trimmed = first.trim();
  if (trimmed.length <= 160) return trimmed;
  return `${trimmed.slice(0, 157).trimEnd()}...`;
}

function sentence(value: string): string {
  const trimmed = value.trim();
  if (/[.!?]$/.test(trimmed)) return trimmed;
  return `${trimmed}.`;
}

function safePhoto(url: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return null;
    const host = parsed.hostname;
    if (host !== "wikimedia.org" && !host.endsWith(".wikimedia.org")) {
      return null;
    }
    return url;
  } catch {
    return null;
  }
}

function qid(value: string | null): string | null {
  return value && /^Q\d+$/.test(value) ? value : null;
}

function entityOf(json: unknown, id: string): Record<string, unknown> | null {
  if (!json || typeof json !== "object") return null;
  const entities = (json as Record<string, unknown>).entities;
  if (!entities || typeof entities !== "object") return null;
  const entity = (entities as Record<string, unknown>)[id];
  if (!entity || typeof entity !== "object") return null;
  return entity as Record<string, unknown>;
}

function labelOf(entity: Record<string, unknown> | null): string | null {
  if (!entity) return null;
  const labels = entity.labels;
  if (!labels || typeof labels !== "object") return null;
  const en = (labels as Record<string, unknown>).en;
  if (!en || typeof en !== "object") return null;
  return asText((en as Record<string, unknown>).value);
}

function populationOf(value: unknown): number | null {
  if (!Array.isArray(value)) return null;
  let best: { amount: number; preferred: boolean; time: string } | null = null;
  for (const statement of value) {
    if (!statement || typeof statement !== "object") continue;
    const row = statement as Record<string, unknown>;
    const amount = amountOf(row);
    if (amount === null) continue;
    const preferred = row.rank === "preferred";
    const time = timeOf(row);
    if (
      !best ||
      (preferred && !best.preferred) ||
      (preferred === best.preferred && time > best.time)
    ) {
      best = { amount, preferred, time };
    }
  }
  return best?.amount ?? null;
}

function amountOf(statement: Record<string, unknown>): number | null {
  const snak = statement.mainsnak;
  if (!snak || typeof snak !== "object") return null;
  const datavalue = (snak as Record<string, unknown>).datavalue;
  if (!datavalue || typeof datavalue !== "object") return null;
  const value = (datavalue as Record<string, unknown>).value;
  if (!value || typeof value !== "object") return null;
  const raw = asText((value as Record<string, unknown>).amount);
  if (!raw) return null;
  const amount = Number(raw);
  if (!Number.isFinite(amount) || amount < 1) return null;
  return amount;
}

function timeOf(statement: Record<string, unknown>): string {
  const qualifiers = statement.qualifiers;
  if (!qualifiers || typeof qualifiers !== "object") return "";
  const points = (qualifiers as Record<string, unknown>).P585;
  if (!Array.isArray(points) || points.length === 0) return "";
  const first = points[0];
  if (!first || typeof first !== "object") return "";
  const datavalue = (first as Record<string, unknown>).datavalue;
  if (!datavalue || typeof datavalue !== "object") return "";
  const value = (datavalue as Record<string, unknown>).value;
  if (!value || typeof value !== "object") return "";
  return asText((value as Record<string, unknown>).time) ?? "";
}

function countryOf(value: unknown): string | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  const first = value[0];
  if (!first || typeof first !== "object") return null;
  const snak = (first as Record<string, unknown>).mainsnak;
  if (!snak || typeof snak !== "object") return null;
  const datavalue = (snak as Record<string, unknown>).datavalue;
  if (!datavalue || typeof datavalue !== "object") return null;
  const inner = (datavalue as Record<string, unknown>).value;
  if (!inner || typeof inner !== "object") return null;
  return qid(asText((inner as Record<string, unknown>).id));
}

function featuresOf(json: unknown): Record<string, unknown>[] {
  if (!json || typeof json !== "object") return [];
  const features = (json as Record<string, unknown>).features;
  if (!Array.isArray(features)) return [];
  return features.filter(
    (feature): feature is Record<string, unknown> =>
      !!feature && typeof feature === "object"
  );
}

function propsOf(feature: Record<string, unknown>): Record<string, unknown> {
  const props = feature.properties;
  if (!props || typeof props !== "object") return {};
  return props as Record<string, unknown>;
}

function pointOf(
  feature: Record<string, unknown>
): { lat: number; lon: number } | null {
  const geometry = feature.geometry;
  if (!geometry || typeof geometry !== "object") return null;
  const row = geometry as Record<string, unknown>;
  if (row.type !== "Point" || !Array.isArray(row.coordinates)) return null;
  const lon = row.coordinates[0];
  const lat = row.coordinates[1];
  if (typeof lon !== "number" || typeof lat !== "number") return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  return { lat, lon };
}

function latestFirePoint(
  geometry: unknown
): { lat: number; lon: number } | null {
  if (!Array.isArray(geometry) || geometry.length === 0) return null;
  const last = geometry[geometry.length - 1];
  if (!last || typeof last !== "object") return null;
  const coords = (last as Record<string, unknown>).coordinates;
  if (!Array.isArray(coords)) return null;
  const lon = coords[0];
  const lat = coords[1];
  if (typeof lon !== "number" || typeof lat !== "number") return null;
  return { lat, lon };
}

function fireTitle(title: string | null): string {
  const cleaned = (title ?? "Fire").replace(/^wildfire\s+/i, "").trim();
  return cleaned.length > 0 ? cleaned : "Fire";
}

function stormKind(code: string | null): string {
  switch ((code ?? "").toUpperCase()) {
    case "HU":
    case "TY":
      return "Hurricane";
    default:
      return "Storm";
  }
}

function closest(
  items: NearbyEvent[],
  lat: number,
  lon: number,
  limit: number
): NearbyEvent[] {
  return items
    .slice()
    .sort(
      (a, b) =>
        distanceKm(lat, lon, a.lat, a.lon) - distanceKm(lat, lon, b.lat, b.lon)
    )
    .slice(0, limit);
}

function firstNumber(value: unknown): number | null {
  if (!Array.isArray(value)) return null;
  return asNumber(value[0]);
}

function firstString(value: unknown): string | null {
  if (!Array.isArray(value)) return null;
  return asText(value[0]);
}

function asNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function asText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}
