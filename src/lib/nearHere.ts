import { greatCircleDistance } from "./geo";
import { plainVolcanoShape } from "./volcanoCard";

/**
 * What is close to a place the reader is looking at: recent quakes, volcanoes,
 * active fires, cyclones, and cities. Pure selection. The panel and the
 * network live elsewhere.
 */

export const NEAR_HERE_ZOOM_M = 2_000_000;
/**
 * A catalog city opens under about 40 km, where the window is a photo of
 * streets. The wider search used from higher up would still be in force
 * here, and a hot spot a city away would read as nearby.
 */
export const CITY_ZOOM_M = 45_000;
const SAME_PLACE_KM = 8;
const HOTSPOT_ON_FIRE_KM = 25;
const MAX_ITEMS = 8;

export type NearKind = "quake" | "volcano" | "fire" | "cyclone" | "city";

export interface NearCandidate {
  id: string;
  kind: NearKind;
  title: string;
  detail: string;
  lat: number;
  lon: number;
}

export interface NearFocus {
  lat: number;
  lon: number;
  id?: string;
  title: string;
  kind?: NearKind;
}

export interface NearItem extends NearCandidate {
  distanceKm: number;
  distanceWords: string;
}

const KIND_LIMIT: Record<NearKind, number> = {
  quake: 3,
  volcano: 3,
  fire: 3,
  cyclone: 2,
  city: 4,
};

export function nearHereZoomedIn(altitudeM: number): boolean {
  return (
    Number.isFinite(altitudeM) &&
    altitudeM >= 0 &&
    altitudeM <= NEAR_HERE_ZOOM_M
  );
}

/**
 * The view centre is a place only once the camera has come in. A tap is a
 * place even from higher up. The welcome story is never a place.
 */
export function shouldOfferNearHere(input: {
  welcome: boolean;
  altitudeM: number;
  tapped: boolean;
}): boolean {
  if (input.welcome) return false;
  if (input.tapped) return true;
  return nearHereZoomedIn(input.altitudeM);
}

/** Kilometres to search. Wider from higher up, never a whole ocean. */
export function nearHereRadiusKm(altitudeM: number): number {
  const altKm = Number.isFinite(altitudeM) ? Math.max(0, altitudeM) / 1000 : 0;
  const scaled = 40 + altKm * 0.25;
  return Math.round(Math.min(800, Math.max(80, scaled)));
}

/**
 * Search radius for this look. Null when the view is still the whole Earth
 * and nothing has been tapped.
 */
export function nearHereRadiusFor(
  altitudeM: number,
  tapped: boolean
): number | null {
  if (!shouldOfferNearHere({ welcome: false, altitudeM, tapped })) return null;
  if (nearHereZoomedIn(altitudeM)) return nearHereRadiusKm(altitudeM);
  return 400;
}

export function cityZoomAltitude(altitudeM: number): boolean {
  return (
    Number.isFinite(altitudeM) && altitudeM >= 0 && altitudeM <= CITY_ZOOM_M
  );
}

/**
 * A close-up, on a phone or a laptop, opens Near here as a chip so the
 * card does not cover the photo. A phone city search does the same.
 * A phone Then vs Now story does the same, so the swipe handle stays free.
 * A wide window keeps the card when there is no close-up.
 */
export function nearHereAsChip(input: {
  compactPhone: boolean;
  altitudeM: number;
  studyCloseUp: boolean;
  storyOpen?: boolean;
}): boolean {
  if (input.studyCloseUp) return true;
  if (!input.compactPhone) return false;
  if (input.storyOpen) return true;
  return cityZoomAltitude(input.altitudeM);
}

/**
 * Kilometres that still count as near when the photo shows a city.
 * About the ground a 45 degree camera can see, and never a neighbouring
 * city. A phone and a laptop both use this at city height. Higher up,
 * the wider search in {@link nearHereRadiusKm} stays.
 */
export function cityNearRadiusKm(altitudeM: number): number {
  const altKm = Number.isFinite(altitudeM) ? Math.max(0, altitudeM) / 1000 : 0;
  const seen = altKm * Math.tan((22.5 * Math.PI) / 180);
  return Math.round(Math.min(18, Math.max(6, seen * 1.35)));
}

/**
 * Kilometres to list. A city photo only keeps what is on that photo, on a
 * phone or a laptop. From higher up the wider search stays, and the whole
 * Earth lists nothing until something is tapped.
 */
export function nearHereListRadiusKm(
  altitudeM: number,
  tapped: boolean
): number | null {
  const wide = nearHereRadiusFor(altitudeM, tapped);
  if (wide === null) return null;
  if (cityZoomAltitude(altitudeM)) return cityNearRadiusKm(altitudeM);
  return wide;
}

/** Straight-line distance in ordinary words. */
export function distanceWords(distanceKm: number): string {
  if (!Number.isFinite(distanceKm) || distanceKm < 0) return "Distance unknown";
  if (distanceKm < 1) return "Right here";
  const rounded =
    distanceKm >= 10
      ? Math.round(distanceKm)
      : Math.round(distanceKm * 10) / 10;
  const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  if (distanceKm < 10) return `${text} km away`;
  if (distanceKm < 50) return `Nearby, about ${text} km`;
  if (distanceKm < 200) return `In the area, about ${text} km`;
  if (distanceKm < 800) return `In the region, about ${text} km`;
  return `Farther off, about ${text} km`;
}

function distanceKmBetween(
  lat: number,
  lon: number,
  otherLat: number,
  otherLon: number
): number {
  return greatCircleDistance(lat, lon, otherLat, otherLon) / 1000;
}

function onAMappedFire(
  candidate: NearCandidate,
  mappedFires: readonly NearCandidate[]
): boolean {
  if (!candidate.id.startsWith("fire-hot:")) return false;
  for (const fire of mappedFires) {
    if (
      distanceKmBetween(candidate.lat, candidate.lon, fire.lat, fire.lon) <=
      HOTSPOT_ON_FIRE_KM
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Nearest items inside the radius, a few of each kind, closest first.
 * The place itself is left out. A satellite hot spot that sits on a mapped
 * fire is left out too, so the named fire is the row.
 */
export function listNearHere(
  focus: NearFocus,
  radiusKm: number,
  candidates: readonly NearCandidate[]
): NearItem[] {
  if (!Number.isFinite(focus.lat) || !Number.isFinite(focus.lon)) return [];
  if (!Number.isFinite(radiusKm) || radiusKm <= 0) return [];
  const buckets = new Map<NearKind, NearItem[]>();
  // A worldwide fire day can hold tens of thousands of hot spots. Checking
  // each one against every other row freezes the map. Keep the named fires
  // once, and only ask that question for a hot spot already inside the radius.
  const mappedFires = candidates.filter((candidate) =>
    candidate.id.startsWith("fire-line:")
  );
  for (const candidate of candidates) {
    if (!Number.isFinite(candidate.lat) || !Number.isFinite(candidate.lon)) {
      continue;
    }
    if (Math.abs(candidate.lat) > 90 || Math.abs(candidate.lon) > 180) continue;
    if (focus.id && candidate.id === focus.id) continue;
    const distanceKm = distanceKmBetween(
      focus.lat,
      focus.lon,
      candidate.lat,
      candidate.lon
    );
    if (distanceKm > radiusKm) continue;
    if (onAMappedFire(candidate, mappedFires)) continue;
    if (
      focus.kind &&
      candidate.kind === focus.kind &&
      distanceKm < SAME_PLACE_KM
    ) {
      continue;
    }
    const item: NearItem = {
      ...candidate,
      distanceKm,
      distanceWords: distanceWords(distanceKm),
    };
    const list = buckets.get(candidate.kind) ?? [];
    list.push(item);
    buckets.set(candidate.kind, list);
  }
  const picked: NearItem[] = [];
  for (const list of buckets.values()) {
    list.sort(
      (a, b) => a.distanceKm - b.distanceKm || a.title.localeCompare(b.title)
    );
    picked.push(...list.slice(0, KIND_LIMIT[list[0]!.kind]));
  }
  picked.sort(
    (a, b) => a.distanceKm - b.distanceKm || a.title.localeCompare(b.title)
  );
  return picked.slice(0, MAX_ITEMS);
}

/** City name when the view is sitting on one. Otherwise null. */
export function cityUnderView(
  lat: number,
  lon: number,
  candidates: readonly NearCandidate[]
): NearCandidate | null {
  let best: { city: NearCandidate; distanceKm: number } | null = null;
  for (const candidate of candidates) {
    if (candidate.kind !== "city") continue;
    const distanceKm = distanceKmBetween(
      lat,
      lon,
      candidate.lat,
      candidate.lon
    );
    if (!best || distanceKm < best.distanceKm)
      best = { city: candidate, distanceKm };
  }
  if (!best || best.distanceKm > 25) return null;
  return best.city;
}

const WEATHER_WORDS: Record<number, string> = {
  0: "clear",
  1: "mainly clear",
  2: "partly cloudy",
  3: "overcast",
  45: "fog",
  48: "fog",
  51: "light drizzle",
  53: "drizzle",
  55: "heavy drizzle",
  56: "freezing drizzle",
  57: "freezing drizzle",
  61: "light rain",
  63: "rain",
  65: "heavy rain",
  66: "freezing rain",
  67: "freezing rain",
  71: "light snow",
  73: "snow",
  75: "heavy snow",
  77: "snow grains",
  80: "light showers",
  81: "showers",
  82: "heavy showers",
  85: "light snow showers",
  86: "snow showers",
  95: "a thunderstorm",
  96: "a thunderstorm with hail",
  99: "a thunderstorm with hail",
};

export function weatherWords(code: number): string | null {
  if (!Number.isFinite(code)) return null;
  return WEATHER_WORDS[code] ?? null;
}

export function weatherPhrase(
  temperatureC: number,
  code: number
): string | null {
  if (!Number.isFinite(temperatureC)) return null;
  const temp = `${Math.round(temperatureC)}°C`;
  const sky = weatherWords(code);
  return sky ? `${temp} and ${sky}` : temp;
}

/**
 * On a narrow screen one card is enough. The feature card keeps the corner,
 * and Near here comes back when that card closes. A chip is already one
 * line, so it can stay beside the card.
 */
export function nearHereYieldsOnPhone(input: {
  narrow: boolean;
  featureOpen: boolean;
  chip?: boolean;
}): boolean {
  return input.narrow && input.featureOpen && input.chip !== true;
}

/**
 * Desktop Near here should show three whole rows. The box stops on a row
 * edge so a sub-line is not sliced, and a fade is needed when another row
 * still sits below that edge.
 */
export function fitNearHereRows(input: {
  /** Distance from the top of the card to the bottom of each row. */
  rowBottoms: readonly number[];
  /** Full card height, padding and border included. */
  contentHeight: number;
  /** Room before the dock. */
  cap: number;
  visibleRows?: number;
}): { height: number; fade: boolean } {
  const visible = Math.max(1, input.visibleRows ?? 3);
  const cap = Math.max(0, input.cap);
  const full = Math.max(0, Math.ceil(input.contentHeight));
  const rows = input.rowBottoms.filter((n) => Number.isFinite(n) && n > 0);
  if (rows.length === 0) {
    const height = Math.min(cap, full);
    return { height, fade: full > height + 1 };
  }
  const show = Math.min(visible, rows.length);
  const through = Math.ceil(rows[show - 1]);
  const want = rows.length <= visible ? full : through;
  if (want <= cap) {
    return { height: want, fade: full > want + 1 };
  }
  let height = Math.min(cap, Math.ceil(rows[0]));
  let shown = 0;
  for (let i = 0; i < rows.length; i++) {
    const next = Math.ceil(rows[i]);
    if (next <= cap) {
      height = next;
      shown = i + 1;
    } else {
      break;
    }
  }
  return { height, fade: shown < rows.length || full > height + 1 };
}

/**
 * "Local time is 7:31 in the morning, 9 hours ahead." The offset is hours
 * from UTC. Zero stays quiet, because the clock is already local.
 */
export function plainPlaceClock(nowMs: number, offsetHours: number): string {
  if (!Number.isFinite(nowMs) || !Number.isFinite(offsetHours)) {
    return "Local time is not available";
  }
  const shifted = new Date(nowMs + offsetHours * 3_600_000);
  const hour24 = shifted.getUTCHours();
  const minute = shifted.getUTCMinutes();
  let hour = hour24 % 12;
  if (hour === 0) hour = 12;
  const clock = `${hour}:${String(minute).padStart(2, "0")}`;
  const when = placeTimeOfDay(hour24, minute, clock);
  const shift = placeOffsetWords(offsetHours);
  return shift ? `Local time is ${when}, ${shift}.` : `Local time is ${when}.`;
}

function placeTimeOfDay(hour24: number, minute: number, clock: string): string {
  if (hour24 === 0 && minute === 0) return "midnight";
  if (hour24 === 12 && minute === 0) return "noon";
  if (hour24 < 12) return `${clock} in the morning`;
  if (hour24 < 17) return `${clock} in the afternoon`;
  if (hour24 < 21) return `${clock} in the evening`;
  return `${clock} at night`;
}

function placeOffsetWords(hours: number): string | null {
  if (hours === 0) return null;
  const direction = hours > 0 ? "ahead" : "behind";
  let whole = Math.trunc(Math.abs(hours));
  let minutes = Math.round((Math.abs(hours) - whole) * 60);
  if (minutes === 60) {
    whole += 1;
    minutes = 0;
  }
  if (minutes === 0) {
    return whole === 1 ? `1 hour ${direction}` : `${whole} hours ${direction}`;
  }
  if (minutes === 30) {
    if (whole === 0) return `half an hour ${direction}`;
    if (whole === 1) return `1 and a half hours ${direction}`;
    return `${whole} and a half hours ${direction}`;
  }
  if (whole === 0) {
    return minutes === 1
      ? `1 minute ${direction}`
      : `${minutes} minutes ${direction}`;
  }
  const hourWord = whole === 1 ? "hour" : "hours";
  const minuteWord = minutes === 1 ? "minute" : "minutes";
  return `${whole} ${hourWord} and ${minutes} ${minuteWord} ${direction}`;
}

/** One-place Open-Meteo forecast URL. Keyless. */
export function openMeteoPlaceUrl(lat: number, lon: number): string {
  const coord = (value: number) => (Math.round(value * 1000) / 1000).toFixed(3);
  return (
    "https://api.open-meteo.com/v1/forecast" +
    `?latitude=${coord(lat)}&longitude=${coord(lon)}` +
    "&current=temperature_2m,weather_code&timezone=auto"
  );
}

export interface PlaceWeather {
  temperatureC: number;
  code: number;
  /** Null when the response did not name an offset. */
  offsetHours: number | null;
  phrase: string;
  /** Epoch milliseconds of `current.time`, or null when it was omitted. */
  updatedAt: number | null;
}

/**
 * Open-Meteo `current.time` is local when the request asked for `timezone=auto`,
 * and carries no zone suffix. `utc_offset_seconds` turns that clock into UTC.
 */
export function placeWeatherUpdatedAt(
  time: unknown,
  offsetSeconds: number | null
): number | null {
  if (typeof time !== "string" || !time.trim()) return null;
  const trimmed = time.trim();
  if (/[zZ]$|[+-]\d{2}:?\d{2}$/.test(trimmed)) {
    const parsed = Date.parse(trimmed);
    return Number.isFinite(parsed) ? parsed : null;
  }
  const parsed = Date.parse(`${trimmed}Z`);
  if (!Number.isFinite(parsed)) return null;
  return parsed - (offsetSeconds ?? 0) * 1000;
}

export function parsePlaceWeather(json: unknown): PlaceWeather | null {
  if (!json || typeof json !== "object") return null;
  const row = json as Record<string, unknown>;
  const current = row.current;
  if (!current || typeof current !== "object") return null;
  const block = current as Record<string, unknown>;
  const temperatureC = asNumber(block.temperature_2m);
  const code = asNumber(block.weather_code);
  if (temperatureC === null || code === null) return null;
  const phrase = weatherPhrase(temperatureC, code);
  if (!phrase) return null;
  const offsetSeconds = asNumber(row.utc_offset_seconds);
  return {
    temperatureC,
    code,
    offsetHours: offsetSeconds === null ? null : offsetSeconds / 3600,
    phrase,
    updatedAt: placeWeatherUpdatedAt(block.time, offsetSeconds),
  };
}

function asNumber(value: unknown): number | null {
  const number = typeof value === "number" ? value : Number.NaN;
  return Number.isFinite(number) ? number : null;
}

function asText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function usablePoint(lat: number | null, lon: number | null): lat is number {
  return (
    lat !== null && lon !== null && Math.abs(lat) <= 90 && Math.abs(lon) <= 180
  );
}

const STORM_WORDS: Record<string, string> = {
  TD: "Forming storm",
  STD: "Forming storm",
  TS: "Storm",
  HU: "Hurricane",
  STS: "Storm",
  PTC: "Fading storm",
  TY: "Hurricane",
  PC: "Forming storm",
};

/**
 * Turn the bundles each overlay already parsed into list rows.
 * Malformed records are dropped. This does not fetch.
 */
export function candidatesFromBundles(
  bundles: readonly unknown[]
): NearCandidate[] {
  const out: NearCandidate[] = [];
  for (const bundle of bundles) {
    if (!bundle || typeof bundle !== "object") continue;
    const row = bundle as Record<string, unknown>;
    pushQuakes(out, row.quakes);
    pushVolcanoes(out, row.volcanoes);
    pushCities(out, row.cities);
    pushFires(out, row.detections, row.perimeters);
    pushStorms(out, row.storms);
  }
  return out;
}

function eachRecord(
  value: unknown,
  visit: (row: Record<string, unknown>) => void
): void {
  if (!Array.isArray(value)) return;
  for (const item of value) {
    if (item && typeof item === "object")
      visit(item as Record<string, unknown>);
  }
}

function pushQuakes(out: NearCandidate[], value: unknown): void {
  eachRecord(value, (row) => {
    const lat = asNumber(row.lat);
    const lon = asNumber(row.lon);
    if (!usablePoint(lat, lon) || lon === null) return;
    const source =
      row.sourceRecord && typeof row.sourceRecord === "object"
        ? (row.sourceRecord as Record<string, unknown>)
        : null;
    const rawId = asText(source?.id) ?? `${lat.toFixed(3)}:${lon.toFixed(3)}`;
    const magnitude = asNumber(row.magnitude);
    out.push({
      id: rawId.startsWith("quake:") ? rawId : `quake:${rawId}`,
      kind: "quake",
      title:
        magnitude === null ? "Earthquake" : `Magnitude ${magnitude.toFixed(1)}`,
      detail: "In the last 30 days",
      lat,
      lon,
    });
  });
}

function pushVolcanoes(out: NearCandidate[], value: unknown): void {
  eachRecord(value, (row) => {
    const lat = asNumber(row.lat);
    const lon = asNumber(row.lon);
    const name = asText(row.name);
    if (!usablePoint(lat, lon) || lon === null || !name) return;
    const source =
      row.sourceRecord && typeof row.sourceRecord === "object"
        ? (row.sourceRecord as Record<string, unknown>)
        : null;
    const number = asNumber(source?.volcanoNumber);
    out.push({
      id:
        number === null
          ? `volcano:${name}:${lat.toFixed(3)}`
          : `volcano:${number}`,
      kind: "volcano",
      title: name,
      detail: plainVolcanoShape(asText(row.type)),
      lat,
      lon,
    });
  });
}

function pushCities(out: NearCandidate[], value: unknown): void {
  eachRecord(value, (row) => {
    const lat = asNumber(row.lat);
    const lon = asNumber(row.lon);
    const name = asText(row.name);
    if (!usablePoint(lat, lon) || lon === null || !name) return;
    out.push({
      id: `city:${name}:${lat.toFixed(3)}:${lon.toFixed(3)}`,
      kind: "city",
      title: name,
      detail: asText(row.country) ?? "City",
      lat,
      lon,
    });
  });
}

function pushFires(
  out: NearCandidate[],
  detections: unknown,
  perimeters: unknown
): void {
  eachRecord(perimeters, (row) => {
    const lat = asNumber(row.lat);
    const lon = asNumber(row.lon);
    const name = asText(row.name);
    if (!usablePoint(lat, lon) || lon === null || !name) return;
    const id = asText(row.id) ?? `${lat.toFixed(3)}:${lon.toFixed(3)}`;
    const acres = asNumber(row.acres);
    out.push({
      id: `fire-line:${id}`,
      kind: "fire",
      title: name,
      detail:
        acres !== null && acres > 0
          ? `${Math.round(acres).toLocaleString("en-US")} acres`
          : "Active fire",
      lat,
      lon,
    });
  });
  eachRecord(detections, (row) => {
    const lat = asNumber(row.lat);
    const lon = asNumber(row.lon);
    if (!usablePoint(lat, lon) || lon === null) return;
    const id = asText(row.id) ?? `${lat.toFixed(3)}:${lon.toFixed(3)}`;
    out.push({
      id: `fire-hot:${id}`,
      kind: "fire",
      title: "Hot spot",
      detail: "Seen from space",
      lat,
      lon,
    });
  });
}

function pushStorms(out: NearCandidate[], value: unknown): void {
  eachRecord(value, (row) => {
    const lat = asNumber(row.lat);
    const lon = asNumber(row.lon);
    const name = asText(row.name);
    if (!usablePoint(lat, lon) || lon === null || !name) return;
    const code = (asText(row.classification) ?? "").toUpperCase();
    const id = asText(row.id) ?? name;
    out.push({
      id: `storm:${id}`,
      kind: "cyclone",
      title: name,
      detail: STORM_WORDS[code] ?? "Storm",
      lat,
      lon,
    });
  });
}
