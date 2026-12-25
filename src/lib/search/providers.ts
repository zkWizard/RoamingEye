import { geocode } from "../geocoding";
import { plainLayerName, plainLayerSubtitle } from "../plainLanguage";
import { comparisonSearchProvider } from "../thenNowSearch";
import { thenNowPresetSearchProvider } from "../thenNowPresetSearch";
import { LAYER_ORDER, LAYERS, type LayerId } from "../timeline";
import { STORIES } from "../stories";
import { parseCoordinateQuery } from "./coordinates";
import { parseDateQuery } from "./dates";
import { loadPlaceCatalog, matchPlaces } from "./catalog";
import { hotspotProvider } from "./hotspots";
import { matchScore } from "./rank";
import { eventSearchProvider } from "../eventSearch";
import { matchCommandIntents } from "./intents";
import { matchLandmarks } from "./landmarks";
import { questionSearchHit, starterHits } from "./questions";
import { matchSmartSuggest } from "./smartSuggest";
import { parseWhereToGoQuery, whereToGoSubtitle } from "../../whereToGo/query";
import { describeMeasureQuery, parseMeasureQuery } from "../measureSearch";
import type { SearchHit, SearchProvider } from "./provider";

const PLACE_GROUPS = [
  ["cities", "Cities"],
  ["countries", "Countries"],
  ["states", "States"],
  ["volcanoes", "Volcanoes"],
] as const;

function placeProviders(): SearchProvider[] {
  return PLACE_GROUPS.map(([key, group]) => ({
    id: key,
    when: "instant" as const,
    search(query: string) {
      return loadPlaceCatalog().then((catalog) =>
        matchPlaces(catalog[key], query, group)
      );
    },
  }));
}

function landmarkProvider(): SearchProvider {
  return {
    id: "landmarks",
    when: "instant",
    search: (query) => matchLandmarks(query),
  };
}

function smartSuggestProvider(): SearchProvider {
  return {
    id: "smart",
    when: "instant",
    search: (query) => matchSmartSuggest(query),
  };
}

function storyProvider(): SearchProvider {
  return {
    id: "stories",
    when: "instant",
    suggest() {
      return STORIES.map((story, index) => ({
        id: `suggest:${story.id}`,
        group: "Stories",
        title: story.title,
        subtitle: story.blurb,
        score: STORIES.length - index,
        data: { type: "story" as const, storyId: story.id },
      }));
    },
    search(query) {
      const hits: SearchHit[] = [];
      for (const story of STORIES) {
        const title = matchScore(query, story.title);
        const blurb = matchScore(query, story.blurb);
        const score = Math.max(title ?? 0, blurb === null ? 0 : blurb - 80);
        if (score <= 0) continue;
        hits.push({
          id: story.id,
          group: "Stories",
          title: story.title,
          subtitle: story.blurb,
          score,
          data: { type: "story", storyId: story.id },
        });
      }
      return hits.sort((a, b) => b.score - a.score).slice(0, 4);
    },
  };
}

function questionProvider(): SearchProvider {
  return {
    id: "questions",
    when: "instant",
    search: (query) => {
      const hit = questionSearchHit(query);
      return hit ? [hit] : [];
    },
  };
}

function measureProvider(): SearchProvider {
  return {
    id: "measure",
    when: "instant",
    search(query) {
      const parsed = parseMeasureQuery(query);
      if (!parsed) return [];
      const described = describeMeasureQuery(parsed);
      return [
        {
          id: `measure:${parsed.from}:${parsed.to}`,
          group: "Measure",
          title: described.title,
          subtitle: described.subtitle,
          score: 1300,
          data: { type: "measure", from: parsed.from, to: parsed.to },
        },
      ];
    },
  };
}

function commandProvider(): SearchProvider {
  return {
    id: "commands",
    when: "instant",
    suggest: () => starterHits(),
    search: (query) => matchCommandIntents(query),
  };
}

function extremesSearchProvider(): SearchProvider {
  return {
    id: "extremes",
    when: "instant",
    search: (query) =>
      import("../../extremes/search").then(({ matchExtremesSearch }) =>
        matchExtremesSearch(query)
      ),
  };
}

function whereToGoProvider(): SearchProvider {
  return {
    id: "where-to-go",
    when: "instant",
    search(query) {
      const parsed = parseWhereToGoQuery(query);
      if (!parsed) return [];
      return [
        {
          id: "where-to-go",
          group: "Show on the map",
          title: "Where should I go?",
          subtitle: whereToGoSubtitle(parsed),
          score: 1600,
          data: {
            type: "where-to-go",
            month: parsed.month,
            mood: parsed.mood,
          },
        },
      ];
    },
  };
}

function layerProvider(): SearchProvider {
  return {
    id: "layers",
    when: "instant",
    search(query) {
      const hits: SearchHit[] = [];
      for (const id of LAYER_ORDER) {
        const layer = LAYERS[id];
        const plain = plainLayerName(id);
        const label = matchScore(query, layer.label);
        const spoken = matchScore(query, plain);
        const byId = matchScore(query, id);
        const score = Math.max(
          label ?? 0,
          spoken ?? 0,
          byId === null ? 0 : byId + 20
        );
        if (score <= 0) continue;
        hits.push({
          id,
          group: "Layers",
          title: plain,
          subtitle:
            plain === layer.label ? plainLayerSubtitle(id) : layer.label,
          score,
          data: { type: "layer", layerId: id satisfies LayerId },
        });
      }
      return hits.sort((a, b) => b.score - a.score).slice(0, 4);
    },
  };
}

function dateProvider(): SearchProvider {
  return {
    id: "dates",
    when: "instant",
    search(query) {
      const parsed = parseDateQuery(query);
      if (!parsed) return [];
      return [
        {
          id: `date:${parsed.year}-${parsed.month}`,
          group: "Dates",
          title: parsed.label,
          subtitle: "Show this month",
          score: 900,
          data: { type: "month", year: parsed.year, month: parsed.month },
        },
      ];
    },
  };
}

function coordinateProvider(): SearchProvider {
  return {
    id: "coordinates",
    when: "instant",
    search(query) {
      const parsed = parseCoordinateQuery(query);
      if (!parsed) return [];
      return [
        {
          id: `coord:${parsed.lat},${parsed.lon}`,
          group: "Coordinates",
          title: `${parsed.lat.toFixed(2)}°, ${parsed.lon.toFixed(2)}°`,
          subtitle: "Go to these coordinates",
          score: 950,
          data: {
            type: "place",
            name: `${parsed.lat.toFixed(2)}°, ${parsed.lon.toFixed(2)}°`,
            subtitle: "Coordinates",
            lat: parsed.lat,
            lon: parsed.lon,
            boundingBox: pointBox(parsed.lat, parsed.lon),
            geometry: null,
          },
        },
      ];
    },
  };
}

function pointBox(
  lat: number,
  lon: number,
  pad = 0.4
): [number, number, number, number] {
  const south = Math.max(-90, lat - pad);
  const north = Math.min(90, lat + pad);
  let west = lon - pad;
  let east = lon + pad;
  if (west < -180) west += 360;
  if (east > 180) east -= 360;
  return [south, north, west, east];
}

let nominatimAbort: AbortController | undefined;

function nominatimProvider(): SearchProvider {
  return {
    id: "nominatim",
    when: "explicit",
    label: () => "Search all places",
    async search(query) {
      nominatimAbort?.abort();
      const controller = new AbortController();
      nominatimAbort = controller;
      const results = await geocode(query, controller.signal);
      return results.map((result, index) => ({
        id: `nominatim:${index}:${result.lat},${result.lon}`,
        group: "All places",
        title: result.name,
        subtitle: result.displayName,
        score: 100 - index,
        data: {
          type: "place" as const,
          name: result.name,
          subtitle: result.displayName,
          lat: result.lat,
          lon: result.lon,
          boundingBox: result.boundingBox,
          geometry: result.geometry,
        },
      }));
    },
  };
}

/**
 * Instant local providers first, then the explicit Nominatim provider.
 *
 * The place lists start loading here, so the first keystroke is not also the
 * first fetch. Another agent appends a provider to this list — or passes its
 * own list into the search box — without editing the box. See
 * `docs/search-providers.md`.
 */
export function searchProviders(activeLayer?: () => LayerId): SearchProvider[] {
  void loadPlaceCatalog();
  return [
    measureProvider(),
    questionProvider(),
    whereToGoProvider(),
    comparisonSearchProvider(activeLayer),
    thenNowPresetSearchProvider(),
    coordinateProvider(),
    dateProvider(),
    smartSuggestProvider(),
    ...placeProviders(),
    landmarkProvider(),
    commandProvider(),
    extremesSearchProvider(),
    storyProvider(),
    layerProvider(),
    hotspotProvider(),
    eventSearchProvider(),
    nominatimProvider(),
  ];
}
