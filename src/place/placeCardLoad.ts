import { fetchJson, isAbortError } from "../lib/net";
import {
  emptyBrief,
  factsLine,
  fireFeedUrl,
  nearbyFromFeeds,
  parseGeoSearchTitle,
  parsePlaceFacts,
  parseWeatherBrief,
  parseWikiSummary,
  placeWeatherUrl,
  quakeFeedUrl,
  stormFeedUrl,
  wikiGeoSearchUrl,
  wikiSummaryUrl,
  wikiTooFar,
  wikidataUrl,
  type PlaceBrief,
  type PlaceTarget,
  type WikiSnippet,
} from "./placeBrief";

export interface PlaceLoadDeps {
  fetchJson?: (url: string, signal: AbortSignal) => Promise<unknown>;
  signal: AbortSignal;
  now?: number;
  onUpdate?: (brief: PlaceBrief) => void;
}

/**
 * Fill a place brief as each free source answers. A failed source is
 * left blank. The caller paints every update, so the name is never
 * waiting on the slowest feed.
 */
export async function loadPlaceBrief(
  place: PlaceTarget,
  deps: PlaceLoadDeps
): Promise<PlaceBrief> {
  const now = deps.now ?? Date.now();
  const signal = deps.signal;
  const fetchBody =
    deps.fetchJson ??
    ((url: string, next: AbortSignal) =>
      fetchJson<unknown>(url, { signal: next, retries: 1, timeoutMs: 8000 }));
  let brief = emptyBrief(place.name);
  const publish = (patch: Partial<PlaceBrief>) => {
    if (signal.aborted) return;
    brief = { ...brief, ...patch, name: place.name };
    deps.onUpdate?.(brief);
  };

  const weatherTask = fetchBody(placeWeatherUrl(place.lat, place.lon), signal)
    .then((json) => {
      const weather = parseWeatherBrief(json, now);
      if (!weather) return;
      publish({
        localTime: weather.localTime,
        weather: weather.weather,
        today: weather.today,
        sun: weather.sun,
      });
    })
    .catch((error: unknown) => {
      if (!isAbortError(error))
        console.warn("RoamingEye: place weather failed", error);
    });

  const wikiTask = loadWiki(place, fetchBody, signal)
    .then(async (wiki) => {
      if (signal.aborted || !wiki) return;
      publish({
        description: wiki.description,
        photo: wiki.photo,
      });
      if (!wiki.wikibase) return;
      try {
        const facts = await loadFacts(wiki.wikibase, fetchBody, signal);
        if (!facts) return;
        publish({ facts });
      } catch (error) {
        if (!isAbortError(error)) {
          console.warn("RoamingEye: place facts failed", error);
        }
      }
    })
    .catch((error: unknown) => {
      if (!isAbortError(error))
        console.warn("RoamingEye: place summary failed", error);
    });

  const nearbyTask = loadNearby(place, fetchBody, signal)
    .then((nearby) => {
      publish({ nearby, nearbyReady: true });
    })
    .catch((error: unknown) => {
      if (isAbortError(error)) return;
      console.warn("RoamingEye: nearby events failed", error);
      publish({ nearbyReady: true });
    });

  await Promise.all([weatherTask, wikiTask, nearbyTask]);
  return brief;
}

async function loadWiki(
  place: PlaceTarget,
  fetchBody: (url: string, signal: AbortSignal) => Promise<unknown>,
  signal: AbortSignal
): Promise<WikiSnippet | null> {
  const first = parseWikiSummary(
    await fetchBody(wikiSummaryUrl(place.name), signal)
  );
  if (
    first &&
    !first.disambiguation &&
    !wikiTooFar(place.lat, place.lon, first)
  ) {
    return first;
  }
  const title = parseGeoSearchTitle(
    await fetchBody(wikiGeoSearchUrl(place.lat, place.lon), signal)
  );
  if (!title) return first && !first.disambiguation ? first : null;
  const second = parseWikiSummary(
    await fetchBody(wikiSummaryUrl(title), signal)
  );
  if (!second || second.disambiguation) return null;
  return second;
}

async function loadFacts(
  placeId: string,
  fetchBody: (url: string, signal: AbortSignal) => Promise<unknown>,
  signal: AbortSignal
): Promise<string | null> {
  const first = await fetchBody(wikidataUrl([placeId]), signal);
  const parsed = parsePlaceFacts(first, placeId);
  if (parsed.country || !parsed.countryId) {
    return factsLine(parsed.country, parsed.population);
  }
  const second = await fetchBody(
    wikidataUrl([placeId, parsed.countryId]),
    signal
  );
  const withCountry = parsePlaceFacts(second, placeId);
  return factsLine(
    withCountry.country,
    withCountry.population ?? parsed.population
  );
}

async function loadNearby(
  place: PlaceTarget,
  fetchBody: (url: string, signal: AbortSignal) => Promise<unknown>,
  signal: AbortSignal
): Promise<PlaceBrief["nearby"]> {
  const [quakes, fires, storms] = await Promise.all([
    fetchBody(quakeFeedUrl(), signal).catch(() => null),
    fetchBody(fireFeedUrl(), signal).catch(() => null),
    fetchBody(stormFeedUrl(), signal).catch(() => null),
  ]);
  return nearbyFromFeeds(place, quakes, fires, storms);
}
