import { greatCircleDistance } from "../geo";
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

/**
 * What Enter does.
 *
 * A highlighted row wins. With nothing highlighted, the top instant hit wins
 * — the explicit "Search all places" row is not the top. Enter runs that
 * provider only when the query has no instant hit.
 */
export function enterTarget(
  rows: readonly ResultRow[],
  activeIndex: number
): number | "explicit" | null {
  if (rows.length === 0) return null;
  if (activeIndex >= 0 && activeIndex < rows.length) {
    return rows[activeIndex].kind === "explicit" ? "explicit" : activeIndex;
  }
  const firstHit = rows.findIndex((row) => row.kind === "hit");
  if (firstHit >= 0) return firstHit;
  if (rows.some((row) => row.kind === "explicit")) return "explicit";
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
