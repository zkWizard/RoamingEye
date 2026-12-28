import { snowWaterShowcaseMonth } from "../snowWaterTimeline";
import { WATER_MEAD_MONTH, WATER_SHOWCASE_MONTH } from "../waterTimeline";
import { fold, matchScore } from "./rank";
import type { SearchHit } from "./provider";
import { lakeMeadWaterView, snowWaterView, surfaceWaterView } from "./topicFly";

/**
 * Everyday starter rows and category lists for the empty search field.
 * Matching is local, so the dropdown can paint before the place files load.
 */

export type SmartCategoryId =
  "cities" | "wonders" | "volcanoes" | "weather" | "compare";

export interface SmartCategory {
  id: SmartCategoryId;
  label: string;
}

export const SMART_CATEGORIES: readonly SmartCategory[] = [
  { id: "cities", label: "Cities" },
  { id: "wonders", label: "Natural wonders" },
  { id: "volcanoes", label: "Volcanoes" },
  { id: "weather", label: "Live weather" },
  { id: "compare", label: "Compare" },
];

interface CuratedPlace {
  id: string;
  title: string;
  subtitle: string;
  aliases: readonly string[];
  category: SmartCategoryId | "countries" | "landmarks";
  lat: number;
  lon: number;
  pad: number;
  starter?: boolean;
}

interface CuratedAction {
  id: string;
  title: string;
  subtitle: string;
  aliases: readonly string[];
  category: SmartCategoryId;
  starter?: boolean;
  hit: SearchHit;
}

function pointBox(
  lat: number,
  lon: number,
  pad: number
): [number, number, number, number] {
  const south = Math.max(-90, lat - pad);
  const north = Math.min(90, lat + pad);
  let west = lon - pad;
  let east = lon + pad;
  if (west < -180) west += 360;
  if (east > 180) east -= 360;
  return [south, north, west, east];
}

function placeHit(place: CuratedPlace, score: number): SearchHit {
  const group =
    place.category === "cities"
      ? "Cities"
      : place.category === "countries"
        ? "Countries"
        : place.category === "volcanoes"
          ? "Volcanoes"
          : place.category === "wonders"
            ? "Natural wonders"
            : "Landmarks";
  return {
    id: `smart:${place.id}`,
    group,
    title: place.title,
    subtitle: place.subtitle,
    score,
    data: {
      type: "place",
      name: place.title,
      subtitle: place.subtitle,
      lat: place.lat,
      lon: place.lon,
      boundingBox: pointBox(place.lat, place.lon, place.pad),
      geometry: null,
    },
  };
}

const PLACES: readonly CuratedPlace[] = [
  {
    id: "tokyo",
    title: "Tokyo",
    subtitle: "Capital of Japan",
    aliases: ["tokyo", "tokio"],
    category: "cities",
    lat: 35.687,
    lon: 139.7495,
    pad: 0.18,
    starter: true,
  },
  {
    id: "paris",
    title: "Paris",
    subtitle: "Capital of France",
    aliases: ["paris"],
    category: "cities",
    lat: 48.8581,
    lon: 2.353,
    pad: 0.16,
  },
  {
    id: "london",
    title: "London",
    subtitle: "Capital of the United Kingdom",
    aliases: ["london"],
    category: "cities",
    lat: 51.5019,
    lon: -0.1187,
    pad: 0.16,
  },
  {
    id: "new-york",
    title: "New York",
    subtitle: "City in the United States",
    aliases: ["new york", "nyc"],
    category: "cities",
    lat: 40.7216,
    lon: -73.9957,
    pad: 0.18,
  },
  {
    id: "cairo",
    title: "Cairo",
    subtitle: "Capital of Egypt",
    aliases: ["cairo"],
    category: "cities",
    lat: 30.0519,
    lon: 31.248,
    pad: 0.16,
  },
  {
    id: "sydney",
    title: "Sydney",
    subtitle: "City in Australia",
    aliases: ["sydney"],
    category: "cities",
    lat: -33.8714,
    lon: 151.2125,
    pad: 0.16,
  },
  {
    id: "reykjavik",
    title: "Reykjavik",
    subtitle: "Capital of Iceland",
    aliases: ["reykjavik", "reykjavík"],
    category: "cities",
    lat: 64.1435,
    lon: -21.9365,
    pad: 0.14,
  },
  {
    id: "kyoto",
    title: "Kyoto",
    subtitle: "City in Japan",
    aliases: ["kyoto"],
    category: "cities",
    lat: 35.0319,
    lon: 135.7481,
    pad: 0.12,
  },
  {
    id: "grand-canyon",
    title: "Grand Canyon",
    subtitle: "Natural wonder in Arizona, USA",
    aliases: ["grand canyon", "canyon"],
    category: "wonders",
    lat: 36.1069,
    lon: -112.1129,
    pad: 0.2,
    starter: true,
  },
  {
    id: "mount-fuji",
    title: "Mount Fuji",
    subtitle: "Famous mountain in Japan",
    aliases: ["mount fuji", "fuji", "fujisan"],
    category: "wonders",
    lat: 35.3606,
    lon: 138.7274,
    pad: 0.12,
    starter: true,
  },
  {
    id: "niagara",
    title: "Niagara Falls",
    subtitle: "Natural wonder on the US and Canada border",
    aliases: ["niagara falls", "niagara"],
    category: "wonders",
    lat: 43.0799,
    lon: -79.0747,
    pad: 0.08,
  },
  {
    id: "lake-mead",
    title: "Lake Mead",
    subtitle: "Reservoir on the Colorado River",
    aliases: ["lake mead"],
    category: "wonders",
    lat: 36.14,
    lon: -114.46,
    pad: 0.28,
  },
  {
    id: "uluru",
    title: "Uluru",
    subtitle: "Natural wonder in Australia",
    aliases: ["uluru", "ayers rock"],
    category: "wonders",
    lat: -25.3444,
    lon: 131.0369,
    pad: 0.08,
  },
  {
    id: "iguazu",
    title: "Iguazu Falls",
    subtitle: "Natural wonder in Argentina and Brazil",
    aliases: ["iguazu falls", "iguazu", "iguaçu"],
    category: "wonders",
    lat: -25.6953,
    lon: -54.4367,
    pad: 0.1,
  },
  {
    id: "reef",
    title: "Great Barrier Reef",
    subtitle: "Natural wonder off Australia",
    aliases: ["great barrier reef", "barrier reef"],
    category: "wonders",
    lat: -18.287,
    lon: 147.699,
    pad: 0.4,
  },
  {
    id: "iceland",
    title: "Iceland",
    subtitle: "Country in the North Atlantic",
    aliases: ["iceland"],
    category: "countries",
    lat: 64.9631,
    lon: -19.0208,
    pad: 3,
  },
  {
    id: "kilimanjaro",
    title: "Kilimanjaro",
    subtitle: "Volcano in Tanzania",
    aliases: ["kilimanjaro"],
    category: "volcanoes",
    lat: -3.0674,
    lon: 37.3556,
    pad: 0.12,
  },
  {
    id: "etna",
    title: "Mount Etna",
    subtitle: "Volcano in Italy",
    aliases: ["mount etna", "etna"],
    category: "volcanoes",
    lat: 37.751,
    lon: 14.9934,
    pad: 0.1,
  },
  {
    id: "kilauea",
    title: "Kilauea",
    subtitle: "Volcano in Hawaii, USA",
    aliases: ["kilauea", "kīlauea"],
    category: "volcanoes",
    lat: 19.4069,
    lon: -155.2834,
    pad: 0.1,
  },
  {
    id: "vesuvius",
    title: "Mount Vesuvius",
    subtitle: "Volcano in Italy",
    aliases: ["mount vesuvius", "vesuvius"],
    category: "volcanoes",
    lat: 40.821,
    lon: 14.426,
    pad: 0.08,
  },
  {
    id: "japan",
    title: "Japan",
    subtitle: "Country in East Asia",
    aliases: ["japan"],
    category: "countries",
    lat: 36.2048,
    lon: 138.2529,
    pad: 6,
  },
  {
    id: "france",
    title: "France",
    subtitle: "Country in Western Europe",
    aliases: ["france"],
    category: "countries",
    lat: 46.2276,
    lon: 2.2137,
    pad: 5,
  },
  {
    id: "eiffel",
    title: "Eiffel Tower",
    subtitle: "Landmark in Paris, France",
    aliases: ["eiffel tower", "eiffel"],
    category: "landmarks",
    lat: 48.8584,
    lon: 2.2945,
    pad: 0.04,
  },
];

const ACTIONS: readonly CuratedAction[] = [
  {
    id: "paris-vs-tokyo",
    title: "Paris vs Tokyo",
    subtitle: "Compare two capital cities",
    aliases: ["paris vs tokyo", "paris versus tokyo", "compare paris tokyo"],
    category: "compare",
    starter: true,
    hit: {
      id: "smart:paris-vs-tokyo",
      group: "Compare",
      title: "Paris vs Tokyo",
      subtitle: "Compare two capital cities",
      score: 900,
      data: {
        type: "compare-places",
        placeA: "Paris",
        placeB: "Tokyo",
        query: "Paris vs Tokyo",
      },
    },
  },
  {
    id: "london-vs-new-york",
    title: "London vs New York",
    subtitle: "Compare two large cities",
    aliases: ["london vs new york", "london versus new york"],
    category: "compare",
    hit: {
      id: "smart:london-vs-new-york",
      group: "Compare",
      title: "London vs New York",
      subtitle: "Compare two large cities",
      score: 880,
      data: {
        type: "compare-places",
        placeA: "London",
        placeB: "New York",
        query: "London vs New York",
      },
    },
  },
  {
    id: "cairo-vs-sydney",
    title: "Cairo vs Sydney",
    subtitle: "Compare a desert city and a harbour city",
    aliases: ["cairo vs sydney", "cairo versus sydney"],
    category: "compare",
    hit: {
      id: "smart:cairo-vs-sydney",
      group: "Compare",
      title: "Cairo vs Sydney",
      subtitle: "Compare a desert city and a harbour city",
      score: 860,
      data: {
        type: "compare-places",
        placeA: "Cairo",
        placeB: "Sydney",
        query: "Cairo vs Sydney",
      },
    },
  },
  {
    id: "weather-now",
    title: "Weather now",
    subtitle: "See live wind over the globe",
    aliases: ["weather now", "live weather", "weather", "wind"],
    category: "weather",
    hit: {
      id: "smart:weather-now",
      group: "Live weather",
      title: "Weather now",
      subtitle: "See live wind over the globe",
      score: 920,
      data: { type: "overlay", overlayId: "weather" },
    },
  },
  {
    id: "hurricanes",
    title: "Hurricanes",
    subtitle: "Storms on the ocean right now",
    aliases: ["hurricanes", "hurricane", "storms"],
    category: "weather",
    hit: {
      id: "smart:hurricanes",
      group: "Live weather",
      title: "Hurricanes",
      subtitle: "Storms on the ocean right now",
      score: 900,
      data: {
        type: "overlay",
        overlayId: "cyclones",
        focus: "storm",
        view: { lat: 22, lon: -72, distance: 1.55 },
      },
    },
  },
  {
    id: "night",
    title: "Where is it night",
    subtitle: "The side of Earth in the dark",
    aliases: ["where is it night", "night now", "night"],
    category: "weather",
    hit: {
      id: "smart:night",
      group: "Live weather",
      title: "Where is it night",
      subtitle: "The side of Earth in the dark",
      score: 880,
      data: { type: "night" },
    },
  },
  {
    id: "night-lights",
    title: "Night lights",
    subtitle: "Where towns and cities glow after dark",
    aliases: [
      "night lights",
      "city lights",
      "city lights at night",
      "earth at night",
    ],
    category: "weather",
    hit: {
      id: "smart:night-lights",
      group: "Live weather",
      title: "Night lights",
      subtitle: "Where towns and cities glow after dark",
      score: 910,
      data: {
        type: "layer",
        layerId: "nightlights",
        view: { lat: 18, lon: 12, distance: 2.35 },
      },
    },
  },
  {
    id: "rain-today",
    title: "Rain & snow",
    subtitle: "Where rain and snow fell today",
    aliases: [
      "rain today",
      "raining today",
      "where is it raining",
      "where is it raining today",
      "rain",
    ],
    category: "weather",
    hit: {
      id: "smart:rain-today",
      group: "Live weather",
      title: "Rain & snow",
      subtitle: "Where rain and snow fell today",
      score: 905,
      data: {
        type: "layer",
        layerId: "precip",
        view: { lat: 18, lon: 12, distance: 2.35 },
      },
    },
  },
  {
    id: "snow-water",
    title: "Snow water",
    subtitle: "How much water the snow holds",
    aliases: ["snow water", "snowpack", "deep snow"],
    category: "weather",
    hit: {
      id: "smart:snow-water",
      group: "Live weather",
      title: "Snow water",
      subtitle: "How much water the snow holds",
      score: 870,
      data: {
        type: "layer",
        layerId: "swe",
        view: snowWaterView(),
        year: snowWaterShowcaseMonth().year,
        month: snowWaterShowcaseMonth().month,
      },
    },
  },
  {
    id: "surface-water",
    title: "Surface water",
    subtitle: "Lakes, rivers, and reservoirs",
    aliases: [
      "surface water",
      "lakes and rivers",
      "lakes",
      "rivers",
      "reservoirs",
      "inland water",
    ],
    category: "weather",
    hit: {
      id: "smart:surface-water",
      group: "Live weather",
      title: "Surface water",
      subtitle: "Lakes, rivers, and reservoirs",
      score: 868,
      data: {
        type: "layer",
        layerId: "water",
        view: surfaceWaterView(),
        year: WATER_SHOWCASE_MONTH.year,
        month: WATER_SHOWCASE_MONTH.month,
      },
    },
  },
  {
    id: "lake-mead-water",
    title: "Surface water",
    subtitle: "Lake Mead and the Colorado River",
    aliases: ["lake mead water"],
    category: "weather",
    hit: {
      id: "smart:lake-mead-water",
      group: "Live weather",
      title: "Surface water",
      subtitle: "Lake Mead and the Colorado River",
      score: 868,
      data: {
        type: "layer",
        layerId: "water",
        view: lakeMeadWaterView(),
        year: WATER_MEAD_MONTH.year,
        month: WATER_MEAD_MONTH.month,
      },
    },
  },
  {
    id: "iceland-aurora",
    title: "Northern Lights",
    subtitle: "Where the aurora is visible tonight",
    aliases: ["iceland aurora", "aurora", "northern lights", "southern lights"],
    category: "weather",
    starter: true,
    hit: {
      id: "smart:iceland-aurora",
      group: "Live weather",
      title: "Northern Lights",
      subtitle: "Where the aurora is visible tonight",
      score: 930,
      data: { type: "overlay", overlayId: "aurora" },
    },
  },
  {
    id: "show-volcanoes",
    title: "Show volcanoes",
    subtitle: "Mountains that can erupt",
    aliases: ["show volcanoes", "volcanoes", "volcano"],
    category: "volcanoes",
    hit: {
      id: "smart:show-volcanoes",
      group: "Volcanoes",
      title: "Show volcanoes",
      subtitle: "Mountains that can erupt",
      score: 940,
      data: {
        type: "overlay",
        overlayId: "volcanoes",
        view: { lat: -7.5, lon: 110.4, distance: 0.62 },
      },
    },
  },
  {
    id: "show-currents",
    title: "Ocean currents",
    subtitle: "Warm and cool flows on the sea",
    aliases: ["ocean currents", "currents", "gulf stream"],
    category: "weather",
    hit: {
      id: "smart:show-currents",
      group: "Live weather",
      title: "Ocean currents",
      subtitle: "Warm and cool flows on the sea",
      score: 930,
      data: {
        type: "overlay",
        overlayId: "currents",
        view: { lat: 28, lon: -45, distance: 2.05 },
      },
    },
  },
];

const STARTER_ORDER = [
  "tokyo",
  "grand-canyon",
  "iceland-aurora",
  "paris-vs-tokyo",
  "mount-fuji",
  "london",
] as const;

function scoreAgainst(
  query: string,
  title: string,
  aliases: readonly string[]
): number | null {
  let best = matchScore(query, title);
  for (const alias of aliases) {
    const score = matchScore(query, alias);
    if (score !== null && (best === null || score > best)) best = score;
  }
  return best;
}

function starterHit(id: string): SearchHit | null {
  const place = PLACES.find((item) => item.id === id);
  if (place) return placeHit(place, 800);
  const action = ACTIONS.find((item) => item.id === id);
  return action ? { ...action.hit, score: 800 } : null;
}

/** Four to six clickable ideas for an empty, focused field. */
export function starterSuggestions(): SearchHit[] {
  const hits: SearchHit[] = [];
  for (const [index, id] of STARTER_ORDER.entries()) {
    const hit = starterHit(id);
    if (hit) {
      hits.push({
        ...hit,
        group: "Try these",
        score: STARTER_ORDER.length - index,
      });
    }
  }
  return hits;
}

/** Local rows for one category chip. */
export function suggestionsForCategory(category: SmartCategoryId): SearchHit[] {
  const hits: SearchHit[] = [];
  for (const action of ACTIONS) {
    if (action.category === category) hits.push(action.hit);
  }
  for (const place of PLACES) {
    if (place.category === category) hits.push(placeHit(place, 700));
  }
  if (category === "volcanoes") {
    const fuji = PLACES.find((place) => place.id === "mount-fuji");
    if (fuji) {
      hits.push({
        ...placeHit(fuji, 700),
        group: "Volcanoes",
        subtitle: "Volcano in Japan",
      });
    }
  }
  return hits;
}

/** Instant matches from the curated list, with a plain one-line context. */
export function matchSmartSuggest(query: string): SearchHit[] {
  const q = fold(query).trim();
  if (q.length < 2) return [];
  const hits: SearchHit[] = [];
  for (const place of PLACES) {
    const score = scoreAgainst(query, place.title, place.aliases);
    if (score === null) continue;
    hits.push(placeHit(place, score + 20));
  }
  for (const action of ACTIONS) {
    const score = scoreAgainst(query, action.title, action.aliases);
    if (score === null) continue;
    hits.push({ ...action.hit, score: score + 10 });
  }
  hits.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
  const seen = new Set<string>();
  const unique: SearchHit[] = [];
  for (const hit of hits) {
    const key = `${hit.group}:${fold(hit.title)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(hit);
  }
  return unique.slice(0, 8);
}

/**
 * Keep provider rows, and fill in a curated line when the same name is
 * already on the list. Local-only names stay at the front.
 */
export function mergeSmartHits(
  local: readonly SearchHit[],
  found: readonly SearchHit[]
): SearchHit[] {
  const context = new Map<string, SearchHit>();
  for (const hit of local) {
    context.set(`${hit.group}:${fold(hit.title)}`, hit);
  }
  const merged: SearchHit[] = [];
  const seenPlaces = new Set<string>();
  const push = (hit: SearchHit): void => {
    if (hit.data.type === "place") {
      // Same name in Cities and States can be two places (New York). Only
      // collapse a curated row onto the catalog row in the same group.
      const key = `${hit.group}:${fold(hit.title)}`;
      if (seenPlaces.has(key)) return;
      seenPlaces.add(key);
      const localHit = context.get(key);
      merged.push(
        localHit?.subtitle ? { ...hit, subtitle: localHit.subtitle } : hit
      );
      return;
    }
    const key = `${hit.data.type}:${fold(hit.title)}`;
    if (merged.some((row) => `${row.data.type}:${fold(row.title)}` === key)) {
      return;
    }
    merged.push(hit);
  };
  const catalogFirst = [...found].sort((a, b) => {
    const aSmart = a.id.startsWith("smart:") ? 1 : 0;
    const bSmart = b.id.startsWith("smart:") ? 1 : 0;
    return aSmart - bSmart;
  });
  for (const hit of catalogFirst) push(hit);
  for (const hit of local) push(hit);
  return merged;
}

export function categoryById(id: string): SmartCategory | undefined {
  return SMART_CATEGORIES.find((category) => category.id === id);
}
