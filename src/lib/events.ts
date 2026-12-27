import { fetchJson } from "./net";
import { LAYERS, type LayerId, type YearMonth } from "./timeline";

/**
 * Named events a person can search for: a hurricane, a fire season, an
 * eruption, a large earthquake. The index is built by
 * scripts/build-events-index.mjs and served as a static file, so picking one
 * needs no key and no backend. This module is the pure half: parsing,
 * category to layer, and matching, plus the one fetch that loads the file.
 */

export type EventCategory =
  | "wildfire"
  | "storm"
  | "drought"
  | "snow"
  | "volcano"
  | "earthquake"
  | "dust"
  | "monsoon";

/**
 * The layer that shows the event. Wildfire smoke and volcanic ash are
 * aerosols, a storm is the precipitation field, drought is the vegetation
 * response, snow is snow cover. An earthquake has no monthly field; shaded
 * relief is the layer that still shows the place.
 */
export const EVENT_LAYER: Record<EventCategory, LayerId> = {
  wildfire: "aerosol",
  storm: "precip",
  drought: "ndvi",
  snow: "snow",
  volcano: "aerosol",
  earthquake: "terrain",
  dust: "aerosol",
  monsoon: "ndvi",
};

const CATEGORY_LABEL: Record<EventCategory, string> = {
  wildfire: "Wildfire",
  storm: "Storm",
  drought: "Drought",
  snow: "Snow",
  volcano: "Volcano",
  earthquake: "Earthquake",
  dust: "Dust",
  monsoon: "Monsoon",
};

export interface EarthEvent {
  id: string;
  name: string;
  aliases: readonly string[];
  category: EventCategory;
  lat: number;
  lon: number;
  /** [south, north, west, east]. Absent for a single point. */
  bbox?: readonly [number, number, number, number];
  from: YearMonth;
  to: YearMonth;
  /** The month the view opens on. */
  month: YearMonth;
  layer: LayerId;
  /** When set, picking the event plays this story instead of seeking once. */
  storyId?: string;
}

const CATEGORIES = new Set<string>(Object.keys(EVENT_LAYER));

function isYearMonth(value: unknown): value is YearMonth {
  if (!value || typeof value !== "object") return false;
  const month = value as YearMonth;
  return (
    Number.isInteger(month.year) &&
    month.year >= 1900 &&
    month.year <= 2200 &&
    Number.isInteger(month.month) &&
    month.month >= 1 &&
    month.month <= 12
  );
}

function isCoord(value: unknown, limit: number): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    Math.abs(value) <= limit
  );
}

export function layerForEventCategory(category: string): LayerId | undefined {
  if (!CATEGORIES.has(category)) return undefined;
  return EVENT_LAYER[category as EventCategory];
}

function isEarthEvent(value: unknown): value is EarthEvent {
  if (!value || typeof value !== "object") return false;
  const event = value as EarthEvent;
  if (typeof event.id !== "string" || event.id.length === 0) return false;
  if (typeof event.name !== "string" || event.name.length === 0) return false;
  if (
    !Array.isArray(event.aliases) ||
    event.aliases.some((a) => typeof a !== "string")
  ) {
    return false;
  }
  if (typeof event.category !== "string") return false;
  const layer = layerForEventCategory(event.category);
  if (!layer || event.layer !== layer || !Object.hasOwn(LAYERS, event.layer)) {
    return false;
  }
  if (!isCoord(event.lat, 90) || !isCoord(event.lon, 180)) return false;
  if (
    !isYearMonth(event.from) ||
    !isYearMonth(event.to) ||
    !isYearMonth(event.month)
  ) {
    return false;
  }
  if (event.bbox !== undefined) {
    if (
      !Array.isArray(event.bbox) ||
      event.bbox.length !== 4 ||
      !event.bbox.every((n) => typeof n === "number" && Number.isFinite(n))
    ) {
      return false;
    }
  }
  if (event.storyId !== undefined && typeof event.storyId !== "string")
    return false;
  return true;
}

/** Drop anything the file should not have been able to produce. */
export function parseEventIndex(file: unknown): EarthEvent[] {
  if (!file || typeof file !== "object") return [];
  const events = (file as { events?: unknown }).events;
  if (!Array.isArray(events)) return [];
  return events.filter(isEarthEvent);
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function formatMonth(ym: YearMonth): string {
  return `${MONTHS[ym.month - 1]} ${ym.year}`;
}

/** The secondary line of a search row. */
export function eventDetail(event: EarthEvent): string {
  const label = CATEGORY_LABEL[event.category];
  const when =
    event.from.year === event.to.year && event.from.month === event.to.month
      ? formatMonth(event.month)
      : `${formatMonth(event.from)} to ${formatMonth(event.to)}`;
  return `${label}, ${when}`;
}

const SMALL_WORDS = new Set([
  "a",
  "and",
  "of",
  "the",
  "in",
  "on",
  "near",
  "to",
]);

const COMPASS: Record<string, string> = {
  n: "north",
  s: "south",
  e: "east",
  w: "west",
  ne: "northeast",
  nw: "northwest",
  se: "southeast",
  sw: "southwest",
  nne: "north",
  nnw: "north",
  ene: "east",
  ese: "east",
  sse: "south",
  ssw: "south",
  wsw: "west",
  wnw: "west",
};

/** Title-case a raw incident word, and leave short codes such as PK alone. */
function plainWord(word: string, index: number): string {
  const compass = COMPASS[word.toLowerCase()];
  if (compass && word === word.toUpperCase()) return compass;
  const letters = word.replace(/[^A-Za-z0-9]/g, "");
  if (!letters) return word;
  if (
    letters.length <= 2 &&
    letters === letters.toUpperCase() &&
    /[A-Z]/.test(letters)
  ) {
    return word;
  }
  if (word !== word.toUpperCase() || !/[A-Z]/.test(word)) return word;
  const lower = word.toLowerCase();
  if (index > 0 && SMALL_WORDS.has(lower.replace(/[^a-z]/g, ""))) return lower;
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

function plainWords(value: string): string {
  return value
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .map((word, index) => plainWord(word, index))
    .join(" ");
}

function stripYear(name: string): string {
  let text = name.replace(/\s*\(\d{4}\)\s*$/, "").trim();
  const repeat = text.match(/^(.*)\s+\(([^)]+)\)\s*$/);
  if (repeat?.[1]?.includes(`(${repeat[2]})`)) text = repeat[1].trim();
  return text;
}

/** Drop incident-report jargon that a person would not type or read. */
function stripJargon(name: string): string {
  return name
    .replace(/\bnon[-\s]?statistical(?:\s*\/\s*other)?\b/gi, " ")
    .replace(/\bnon[-\s]?stat\b/gi, " ")
    .replace(/\bincident complex\b/gi, " ")
    .replace(/\(\d{1,2}-\d{2}\)/g, " ")
    .replace(/\(\d+\)/g, " ")
    .replace(/\s+,/g, ",")
    .replace(/,+/g, ",")
    .replace(/\s+/g, " ")
    .replace(/^[\s,-]+|[\s,-]+$/g, "")
    .trim();
}

const US_STATES = new Set([
  "alabama",
  "alaska",
  "arizona",
  "arkansas",
  "california",
  "colorado",
  "connecticut",
  "delaware",
  "florida",
  "georgia",
  "hawaii",
  "idaho",
  "illinois",
  "indiana",
  "iowa",
  "kansas",
  "kentucky",
  "louisiana",
  "maine",
  "maryland",
  "massachusetts",
  "michigan",
  "minnesota",
  "mississippi",
  "missouri",
  "montana",
  "nebraska",
  "nevada",
  "new hampshire",
  "new jersey",
  "new mexico",
  "new york",
  "north carolina",
  "north dakota",
  "ohio",
  "oklahoma",
  "oregon",
  "pennsylvania",
  "rhode island",
  "south carolina",
  "south dakota",
  "tennessee",
  "texas",
  "utah",
  "vermont",
  "virginia",
  "washington",
  "west virginia",
  "wisconsin",
  "wyoming",
  "district of columbia",
]);

function isUsState(value: string): boolean {
  return US_STATES.has(value.toLowerCase().replace(/\./g, "").trim());
}

function countyLabel(county: string): string {
  const trimmed = county.trim();
  if (!trimmed || isUsState(trimmed)) return plainWords(trimmed);
  if (/\bcounty\b/i.test(trimmed)) return plainWords(trimmed);
  const place = plainWords(trimmed);
  if (!place) return "";
  return `${place} County`;
}

function dropCountry(value: string): string {
  return value
    .replace(/\s+-\s+(united states|usa|us)$/i, "")
    .replace(/,?\s*(united states|usa)$/i, "")
    .trim();
}

function tidyTitle(value: string): string {
  return value
    .replace(/\s+-\s+/g, ", ")
    .replace(/\s+,/g, ",")
    .replace(/,+/g, ",")
    .replace(/\s+/g, " ")
    .trim();
}

function plainPlace(value: string): string {
  return dropCountry(value)
    .split(/\s+-\s+|,\s*/)
    .map((part) => part.trim())
    .filter(Boolean)
    .filter((part) => !/^(united states|usa|us)$/i.test(part))
    .map((part) => plainWords(part))
    .join(", ");
}

function namedFire(value: string): string {
  const plain = tidyTitle(plainWords(value.trim()));
  if (/\b(fire|complex|fires)\b/i.test(plain)) return plain;
  return plain ? `${plain} wildfire` : "Wildfire";
}

/** Dash titles name a place, a direction, or a fire in parentheses. */
function dashFireTitle(rest: string, plural: boolean): string {
  const text = dropCountry(rest.replace(/\s+/g, " ").trim());
  const kind = plural ? "Wildfires" : "Wildfire";
  const named = text.match(/^(.+?)\s*[([]([^)\]]+)[)\]]\s*(?:,\s*(.+))?$/);
  if (named) {
    const fire = namedFire(named[2] ?? "");
    const place = tidyTitle(plainWords(named[1] ?? ""));
    const region = named[3] ? plainPlace(named[3]) : "";
    const where = [place, region].filter(Boolean).join(", ");
    return where ? `${fire}, ${where}` : fire;
  }
  const compass = text.match(/^([NSEW]{1,3})\s+of\s+(.+)$/i);
  if (compass) {
    const dir = COMPASS[(compass[1] ?? "").toLowerCase()] ?? compass[1];
    const where = plainPlace(compass[2] ?? "");
    return where ? `${kind} ${dir} of ${where}` : `${kind} ${dir} of`;
  }
  const where = plainPlace(text);
  return where ? `${kind} in ${where}` : kind;
}

function fireTitle(name: string): string {
  const dashed = name.match(/^(wildfires?)\s*-\s*(.+)$/i);
  if (dashed) {
    return dashFireTitle(dashed[2] ?? "", /^wildfires$/i.test(dashed[1] ?? ""));
  }
  const headed = name.match(/^wildfires?\s*[-:]?\s*(.+)$/i);
  if (!headed) return plainWords(name);
  const parts = headed[1]
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) return "Wildfire";
  const fire = plainWords(parts[0].replace(/\s+fire$/i, "").trim());
  const last = dropCountry(parts[parts.length - 1] ?? "");
  const state = plainWords(last);
  const countyRaw = parts.length >= 3 ? (parts[parts.length - 2] ?? "") : "";
  // County belongs on a US incident title, not on a state or a country.
  const county =
    parts.length >= 3 && isUsState(last) ? countyLabel(countyRaw) : "";
  const middle =
    parts.length >= 3 && !county
      ? parts
          .slice(1, -1)
          .map((part) => plainWords(part))
          .join(", ")
      : "";
  const where = [county || middle, state].filter(Boolean).join(", ");
  if (!fire) return where ? `Wildfire, ${where}` : "Wildfire";
  return where ? `${fire} wildfire, ${where}` : `${fire} wildfire`;
}

function quakeTitle(name: string): string {
  const match = name.match(/^M\s*(\d+(?:\.\d+)?)\s+(.*)$/i);
  if (!match) return plainWords(name);
  const raw = match[2] ?? "";
  const hadDistance = /^\d+\s*km\s+[NSEW]{1,3}\s+of\s+/i.test(raw);
  const rest = tidyTitle(
    plainWords(
      raw
        .replace(/^\d{4}\s+/, "")
        .replace(/\bearthquake\b/gi, "")
        .replace(/^\d+\s*km\s+[NSEW]{1,3}\s+of\s+/i, "")
        .replace(/\s+/g, " ")
        .trim()
    )
  );
  if (!rest) return `Magnitude ${match[1]} earthquake`;
  return hadDistance
    ? `Magnitude ${match[1]} earthquake near ${rest}`
    : `Magnitude ${match[1]} earthquake, ${rest}`;
}

/**
 * The search row title. Incident files store names such as
 * "Wildfire AUSTIN, Clackamas, Oregon (2026)"; the list shows plain words.
 */
export function eventTitle(event: EarthEvent): string {
  const cleaned = dropCountry(stripJargon(stripYear(event.name)));
  if (event.category === "wildfire") return tidyTitle(fireTitle(cleaned));
  if (event.category === "earthquake") return quakeTitle(cleaned);
  if (event.category === "volcano") {
    return plainWords(cleaned.replace(/\bVolcano\b/g, "volcano"));
  }
  return plainWords(cleaned);
}

function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * A token matches a word or the start of one. "ian" does not match
 * "australian", and "quito" does not match "mosquito".
 */
function tokenIn(hay: string, token: string): boolean {
  return hay.split(" ").some((word) => wordMatches(word, token));
}

function wordMatches(word: string, token: string): boolean {
  if (word === token) return true;
  // "hurric" is still a hurricane. "france" is not "frances".
  if (token.length <= 3 || !word.startsWith(token)) return false;
  return word.length - token.length >= 2;
}

const FIRE_WORDS = new Set(["fire", "fires", "wildfire", "wildfires"]);
const STORM_WORDS = new Set(["storm", "storms"]);
const HURRICANE_WORDS = new Set(["hurricane", "hurricanes"]);
const CYCLONE_WORDS = new Set(["cyclone", "cyclones"]);
const TYPHOON_WORDS = new Set(["typhoon", "typhoons"]);
const QUAKE_WORDS = new Set(["earthquake", "earthquakes", "quake", "quakes"]);
const VOLCANO_WORDS = new Set([
  "volcano",
  "volcanoes",
  "volcanos",
  "eruption",
  "eruptions",
]);
const DROUGHT_WORDS = new Set(["drought", "droughts"]);

interface EventIntent {
  category: EventCategory;
  nameTokens: string[];
  /** Hurricane, cyclone, and typhoon stay narrower than every storm. */
  named?: string;
}

/**
 * A query that names a kind of event, such as "fires" or "Austin wildfire".
 * A city name on its own is not that query.
 */
function eventIntent(tokens: readonly string[]): EventIntent | null {
  let category: EventCategory | undefined;
  let named: string | undefined;
  const used = new Set<string>();
  for (const token of tokens) {
    if (FIRE_WORDS.has(token)) {
      category = "wildfire";
      used.add(token);
    } else if (HURRICANE_WORDS.has(token)) {
      category = "storm";
      named = "hurricane";
      used.add(token);
    } else if (CYCLONE_WORDS.has(token)) {
      category = "storm";
      named = "cyclone";
      used.add(token);
    } else if (TYPHOON_WORDS.has(token)) {
      category = "storm";
      named = "typhoon";
      used.add(token);
    } else if (STORM_WORDS.has(token)) {
      category = "storm";
      used.add(token);
    } else if (QUAKE_WORDS.has(token)) {
      category = "earthquake";
      used.add(token);
    } else if (VOLCANO_WORDS.has(token)) {
      category = "volcano";
      used.add(token);
    } else if (DROUGHT_WORDS.has(token)) {
      category = "drought";
      used.add(token);
    }
  }
  if (!category) return null;
  return {
    category,
    nameTokens: tokens.filter((token) => !used.has(token)),
    named,
  };
}

/** True when the query names a kind of event, including a plural. */
export function queryNamesEventKind(query: string): boolean {
  const tokens = normalize(query)
    .split(" ")
    .filter((token) => token.length >= 2);
  return eventIntent(tokens) !== null;
}

/** True when the query is the start of an event name or alias. */
function namePrefixedBy(name: string, query: string): boolean {
  const nameWords = name.split(" ").filter(Boolean);
  const queryWords = query.split(" ").filter(Boolean);
  if (queryWords.length === 0 || queryWords.length > nameWords.length) {
    return false;
  }
  for (let i = 0; i < queryWords.length; i += 1) {
    const want = queryWords[i]!;
    const got = nameWords[i]!;
    if (i < queryWords.length - 1) {
      if (got !== want) return false;
    } else if (!wordMatches(got, want)) {
      return false;
    }
  }
  return true;
}

function eventNames(event: EarthEvent): string[] {
  return [event.name, ...event.aliases].map(normalize);
}

/**
 * Incident files name a fire or a quake after a nearby place, then add the
 * county and the state. Those titles are not the event's everyday name.
 */
export function isIncidentReport(event: EarthEvent): boolean {
  const name = event.name;
  return (
    /^wildfires?\b/i.test(name) ||
    /\bincident complex\b/i.test(name) ||
    /\bnon[-\s]?stat/i.test(name) ||
    /^M\d/i.test(name)
  );
}

/** True when the typed words are the start of the event name or an alias. */
export function eventNamedByQuery(event: EarthEvent, query: string): boolean {
  const q = normalize(query);
  if (q.length < 2) return false;
  return eventNames(event).some(
    (name) => name === q || namePrefixedBy(name, q)
  );
}

/**
 * A city search still needs the borrowed incident row in the raw hit list,
 * because that is what asks the world geocoder for the city. The result
 * list then hides the row. See `omitBorrowedPlaceEvents` in search/query.
 */
export function isBorrowedPlaceEvent(
  event: EarthEvent,
  query: string
): boolean {
  return isIncidentReport(event) && !eventNamedByQuery(event, query);
}

/**
 * Every query word has to match the name or an alias, in any order, and a
 * partly typed word can still match. A query that names a kind of event
 * also keeps that kind, so "fires" and "Tonga eruption" still find rows
 * whose stored title uses a different word. At most `limit` rows.
 */
export function searchEvents(
  events: readonly EarthEvent[],
  query: string,
  limit = 5
): EarthEvent[] {
  const q = normalize(query);
  if (q.length < 2) return [];
  const tokens = q.split(" ").filter((token) => token.length >= 2);
  if (tokens.length === 0) return [];
  const intent = eventIntent(tokens);

  const scored: { event: EarthEvent; score: number }[] = [];
  for (const event of events) {
    const names = eventNames(event);
    const hay = names.join(" | ");
    const tokenMatch = tokens.every((token) => tokenIn(hay, token));
    let intentMatch = false;
    if (intent && event.category === intent.category) {
      const namedOk = !intent.named || tokenIn(hay, intent.named);
      const restOk = intent.nameTokens.every((token) => tokenIn(hay, token));
      intentMatch = namedOk && restOk;
    }
    if (!tokenMatch && !intentMatch) continue;
    let score = 0;
    if (names.some((name) => name === q)) score += 100;
    else if (names.some((name) => name.startsWith(q))) score += 40;
    else if (names.some((name) => namePrefixedBy(name, q))) score += 20;
    if (isBorrowedPlaceEvent(event, q)) score -= 30;
    score += Math.max(0, 12 - names[0]!.length / 8);
    scored.push({ event, score });
  }
  scored.sort(
    (a, b) =>
      b.score - a.score ||
      b.event.month.year - a.event.month.year ||
      b.event.month.month - a.event.month.month ||
      a.event.name.localeCompare(b.event.name)
  );
  return scored.slice(0, limit).map((row) => row.event);
}

let cached: readonly EarthEvent[] | undefined;
let inflight: Promise<readonly EarthEvent[]> | undefined;

/** The bundled index. One fetch, then memory. A bad file yields no events. */
export function loadEventIndex(
  url = `${import.meta.env.BASE_URL}data/events.json`
): Promise<readonly EarthEvent[]> {
  if (cached) return Promise.resolve(cached);
  inflight ??= fetchJson<unknown>(url)
    .then((file) => {
      cached = parseEventIndex(file);
      return cached;
    })
    .catch((err) => {
      inflight = undefined;
      throw err;
    });
  return inflight;
}

/** An event from the index last loaded by {@link loadEventIndex}. */
export function cachedEvent(id: string): EarthEvent | undefined {
  return cached?.find((event) => event.id === id);
}

/** Test hook: the loader memoizes, and a test wants a known file. */
export function resetEventIndexCache(): void {
  cached = undefined;
  inflight = undefined;
}

/** Test hook: ranking reads the same cache the search provider fills. */
export function primeEventCache(events: readonly EarthEvent[]): void {
  cached = events;
}
