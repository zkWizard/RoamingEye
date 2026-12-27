import { greatCircleDistance } from "../geo";
import {
  cachedEvent,
  eventNamedByQuery,
  isIncidentReport,
  queryNamesEventKind,
} from "../events";
import { parseIntent } from "./intents";
import type { SearchHit, SearchProvider } from "./provider";
import { fold } from "./rank";

/** A state this close to a same-named city is the city again (Paris). */
const CITY_STATE_TWIN_M = 50_000;

export interface ResultRow {
  kind: "hit" | "explicit";
  hit?: SearchHit;
  provider?: SearchProvider;
}

export interface HitGroup {
  group: string;
  hits: SearchHit[];
}

/**
 * Drop a state that is the same place as a city already in the list.
 * Paris is both a city and a department a kilometre apart, so search
 * showed it twice. New York the city and New York the state stay, because
 * they are not the same place.
 */
export function omitCityStateTwins(hits: readonly SearchHit[]): SearchHit[] {
  const cities = hits.filter(
    (hit) => hit.group === "Cities" && hit.data.type === "place"
  );
  if (cities.length === 0) return [...hits];
  return hits.filter((hit) => {
    if (hit.group !== "States" || hit.data.type !== "place") return true;
    const state = hit.data;
    const name = fold(hit.title);
    return !cities.some((city) => {
      if (city.data.type !== "place" || fold(city.title) !== name) return false;
      const town = city.data;
      return (
        greatCircleDistance(town.lat, town.lon, state.lat, state.lon) <=
        CITY_STATE_TWIN_M
      );
    });
  });
}

/** Group hits in first-seen order. Within a group, higher scores come first. */
export function groupHits(hits: readonly SearchHit[]): HitGroup[] {
  const order: string[] = [];
  const byGroup = new Map<string, SearchHit[]>();
  for (const hit of hits) {
    const list = byGroup.get(hit.group);
    if (list) list.push(hit);
    else {
      order.push(hit.group);
      byGroup.set(hit.group, [hit]);
    }
  }
  return order.map((group) => ({
    group,
    hits: byGroup
      .get(group)!
      .slice()
      .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title)),
  }));
}

const DATA_GROUPS = new Set(["Events", "Changes", "Stories"]);

const PLACE_GROUPS = new Set([
  "Cities",
  "Countries",
  "States",
  "Landmarks",
  "Natural wonders",
  "All places",
  "Volcanoes",
  "Coordinates",
]);

const PLACE_QUERY = /^[\p{L}][\p{L}\s.'’,:-]{0,46}$/u;

const PLACE_QUERY_BLOCK =
  /\b(hurricanes?|cyclones?|typhoons?|wildfires?|fires?|storms?|earthquakes?|quakes?|volcano(?:es)?|eruptions?|droughts?|vs|versus|compare|show|where|what|when|why|how)\b/i;

function commandBeatsPlace(hit: SearchHit, query: string): boolean {
  const type = hit.data.type;
  const command =
    type === "overlay" ||
    type === "layer" ||
    type === "night" ||
    type === "where-to-go" ||
    type === "answer" ||
    type === "satellite" ||
    type === "look" ||
    type === "tilt" ||
    type === "orbit" ||
    type === "finish" ||
    type === "world-clocks" ||
    type === "extremes" ||
    type === "measure" ||
    type === "chrome" ||
    type === "day-night";
  if (!command) return false;
  const q = fold(query).trim();
  if (q.length < 2) return false;
  const title = fold(hit.title);
  return title === q || title.startsWith(q) || q.startsWith(title);
}

/**
 * A fire, a storm, or a story that only shares a word with the query.
 * "Austin" is not the wildfire in Oregon, and "France" is not Frances.
 * An event whose name starts with the query is the thing they typed.
 */
export function isSecondaryHit(hit: SearchHit, query: string): boolean {
  const dataRow =
    hit.data.type === "event" ||
    hit.data.type === "hotspot" ||
    DATA_GROUPS.has(hit.group);
  if (!dataRow) return false;
  const q = fold(query).trim();
  if (q.length < 2) return false;
  // The list title is plain words, so "Austin wildfire" would look like
  // the city. Rank from the stored incident name when the index is loaded.
  if (hit.data.type === "event") {
    const event = cachedEvent(hit.data.eventId);
    if (event) return !eventNamedByQuery(event, query);
  }
  const title = fold(hit.title);
  if (title === q || title.startsWith(q)) return false;
  return true;
}

/**
 * Hide an incident row that only borrowed a place name. The raw hit stays
 * in the list long enough for the world geocoder to run, then the city
 * rows are what a person sees.
 */
export function omitBorrowedPlaceEvents(
  hits: readonly SearchHit[],
  query: string
): SearchHit[] {
  // "fires", "Oregon fires", and "Japan earthquakes" are event searches.
  if (queryNamesEventKind(query) || !looksLikePlaceQuery(query)) {
    return [...hits];
  }
  return hits.filter((hit) => {
    if (hit.data.type !== "event") return true;
    const event = cachedEvent(hit.data.eventId);
    if (!event) return true;
    // City-search noise is a wildfire incident title that borrowed the
    // place name. A quake or a volcano found by its place stays.
    if (event.category !== "wildfire" || !isIncidentReport(event)) return true;
    return eventNamedByQuery(event, query);
  });
}

/** Places and commands first. Name collisions from the event file follow. */
export function partitionHits(
  hits: readonly SearchHit[],
  query: string
): { primary: SearchHit[]; secondary: SearchHit[] } {
  const primary: SearchHit[] = [];
  const secondary: SearchHit[] = [];
  for (const hit of hits) {
    if (isSecondaryHit(hit, query)) secondary.push(hit);
    else primary.push(hit);
  }
  return { primary, secondary };
}

/** A city, country, landmark, or geocoded place, not a fire or a story. */
export function isPlaceHit(hit: SearchHit): boolean {
  return hit.data.type === "place" || PLACE_GROUPS.has(hit.group);
}

/**
 * A short name a person would type to find a town, country, or landmark.
 * Questions, storm names, and compare phrases stay on the local lists.
 */
export function looksLikePlaceQuery(query: string): boolean {
  const trimmed = query.trim();
  if (trimmed.length < 2 || trimmed.length > 48) return false;
  if (!PLACE_QUERY.test(trimmed)) return false;
  if (PLACE_QUERY_BLOCK.test(trimmed)) return false;
  return trimmed.split(/\s+/).length <= 4;
}

/** True when a local city, country, or landmark already matches the typed name. */
export function hasStrongPlaceMatch(
  hits: readonly SearchHit[],
  query: string
): boolean {
  const q = fold(query).trim();
  if (q.length < 2) return false;
  return hits.some((hit) => {
    if (!isPlaceHit(hit)) return false;
    const title = fold(hit.title);
    return title === q || title.startsWith(q);
  });
}

/**
 * Fetch world places when the typed name looks like a town and the only
 * local rows are a fire or a story that borrowed the name. An unknown
 * spelling with no local row still waits for Search all places.
 */
export function shouldFetchWorldPlaces(
  query: string,
  hits: readonly SearchHit[]
): boolean {
  if (!looksLikePlaceQuery(query)) return false;
  if (hasStrongPlaceMatch(hits, query)) return false;
  const { primary, secondary } = partitionHits(hits, query);
  // A command, a layer, or a Then vs Now row is already the thing they typed.
  return primary.length === 0 && secondary.length > 0;
}

/** True when this row is the same command the typed words already named. */
export function hitMatchesIntent(hit: SearchHit, intent: SearchHit): boolean {
  if (hit.id === intent.id) return true;
  const action = hit.data;
  const wanted = intent.data;
  if (action.type !== wanted.type) return false;
  if (action.type === "layer" && wanted.type === "layer") {
    return action.layerId === wanted.layerId;
  }
  if (action.type === "overlay" && wanted.type === "overlay") {
    return action.overlayId === wanted.overlayId;
  }
  return false;
}

/**
 * Keep the usual primary order, and leave a wildfire that only shares
 * the name until after those rows. An exact everyday command, such as
 * "Lake Mead water", stays ahead of a story that only borrowed the words.
 */
export function rankSearchHits(
  hits: readonly SearchHit[],
  query: string
): SearchHit[] {
  const { primary, secondary } = partitionHits(
    omitBorrowedPlaceEvents(hits, query),
    query
  );
  const ranked = [...primary, ...secondary];
  const intent = parseIntent(query);
  if (!intent) return ranked;
  let best = -1;
  for (let i = 0; i < ranked.length; i += 1) {
    const hit = ranked[i];
    if (!hit || !hitMatchesIntent(hit, intent)) continue;
    if (best < 0 || hit.score > ranked[best]!.score) best = i;
  }
  if (best <= 0) return ranked;
  const next = ranked.slice();
  const [winner] = next.splice(best, 1);
  if (!winner) return ranked;
  next.unshift(winner);
  return next;
}

/**
 * What Enter does.
 *
 * A highlighted row wins. Otherwise a place, a landmark, or a command wins.
 * A data row that only borrowed the name does not. Enter asks the world
 * geocoder when nothing better is ready, so a home town is not a wildfire.
 */
export function enterTarget(
  rows: readonly ResultRow[],
  activeIndex: number,
  query = ""
): number | "explicit" | null {
  if (rows.length === 0) return null;
  if (activeIndex >= 0 && activeIndex < rows.length) {
    return rows[activeIndex].kind === "explicit" ? "explicit" : activeIndex;
  }
  const intent = parseIntent(query);
  if (intent) {
    const named = rows.findIndex(
      (row) =>
        row.kind === "hit" && row.hit && hitMatchesIntent(row.hit, intent)
    );
    if (named >= 0) return named;
  }
  const command = rows.findIndex((row) => {
    if (row.kind !== "hit" || !row.hit) return false;
    if (isSecondaryHit(row.hit, query)) return false;
    return commandBeatsPlace(row.hit, query);
  });
  if (command >= 0) return command;
  const primary = rows.findIndex(
    (row) => row.kind === "hit" && row.hit && !isSecondaryHit(row.hit, query)
  );
  if (primary >= 0) return primary;
  if (rows.some((row) => row.kind === "explicit")) return "explicit";
  const firstHit = rows.findIndex((row) => row.kind === "hit");
  if (firstHit >= 0) return firstHit;
  return null;
}

/** Run every provider that offers empty-field rows. */
export async function collectSuggestions(
  providers: readonly SearchProvider[]
): Promise<SearchHit[]> {
  const groups = await Promise.all(
    providers.map((provider) =>
      provider.suggest ? Promise.resolve(provider.suggest()) : []
    )
  );
  return groups.flat();
}

/** Run every instant provider. Explicit providers are skipped. */
export async function collectInstant(
  providers: readonly SearchProvider[],
  query: string
): Promise<SearchHit[]> {
  const instant = providers.filter((provider) => provider.when === "instant");
  const groups = await Promise.all(
    instant.map((provider) => Promise.resolve(provider.search(query)))
  );
  return groups.flat();
}
