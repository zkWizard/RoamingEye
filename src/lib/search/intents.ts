import { LOOKS, type LookId } from "../../fx/looks";
import { SETTINGS_COPY } from "../../ui/settingsCopy";
import { plainLayerName, plainLayerSubtitle } from "../plainLanguage";
import { LAYER_ORDER, type LayerId } from "../timeline";
import { snowWaterShowcaseMonth } from "../snowWaterTimeline";
import { snowCoverShowcaseMonth } from "../snowCoverTimeline";
import { smokeDustShowcaseMonth } from "../smokeDustTimeline";
import { WATER_MEAD_MONTH, WATER_SHOWCASE_MONTH } from "../waterTimeline";
import {
  lakeMeadWaterView,
  snowCoverView,
  smokeDustView,
  snowWaterView,
  surfaceWaterView,
  wholeEarthView,
} from "./topicFly";
import {
  asksFor3d,
  defaultAskClock,
  deferAskToCompare,
  flyableAskRemainder,
  parsePlacedAsk,
  stripAskLead,
  type AskClock,
} from "./ask";
import type { SearchAction, SearchHit } from "./provider";
import { HURRICANE_BASIN, readPlanetQuestion, VOLCANO_BELT } from "./questions";
import { issSearchHit, normalizeSatelliteQuery } from "./satellites";

const GROUP = "Show on the map";
const SCORE_EXACT = 1200;
const SCORE_PREFIX = 850;

/** Lowercase, punctuation-stripped text for phrase tables. */
export function normalizeCommandQuery(query: string): string {
  return query
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

export type IntentAction = Extract<
  SearchAction,
  | { type: "look" }
  | { type: "finish" }
  | { type: "overlay" }
  | { type: "tilt" }
  | { type: "fly-query" }
  | { type: "orbit" }
  | { type: "cinema" }
  | { type: "layer" }
  | { type: "satellite" }
  | { type: "night" }
  | { type: "day-night" }
  | { type: "place" }
  | { type: "world-clocks" }
  | { type: "extremes" }
  | { type: "chrome"; control: ChromeControl }
>;

type ChromeControl = Extract<SearchAction, { type: "chrome" }>["control"];

interface IntentEntry {
  readonly id: string;
  readonly phrases: readonly string[];
  readonly chipLabel: string;
  readonly title: string;
  readonly subtitle: string;
  readonly action: IntentAction;
  readonly suggest?: boolean;
}

const LOOK_PHRASES: Record<LookId, readonly string[]> = {
  natural: [],
  night: ["green night", "night vision", "night"],
  thermal: ["heat colours", "heat colors", "thermal"],
  noir: ["black and white", "noir"],
  crt: ["old tv", "old television", "retro crt", "crt"],
  blueprint: ["blueprint"],
};

function lookEntries(): IntentEntry[] {
  const out: IntentEntry[] = [];
  for (const look of LOOKS) {
    if (look.id === "natural") continue;
    const phrases = LOOK_PHRASES[look.id];
    if (phrases.length === 0) continue;
    out.push({
      id: `look:${look.id}`,
      phrases,
      chipLabel: look.label,
      title: look.label,
      subtitle: "Change how the globe looks",
      suggest: look.id === "night" || look.id === "noir",
      action: { type: "look", lookId: look.id },
    });
  }
  out.push({
    id: "finish:cinematic",
    phrases: ["film look", "cinematic", "cinematic finish"],
    chipLabel: SETTINGS_COPY.film.label,
    title: SETTINGS_COPY.film.label,
    subtitle: SETTINGS_COPY.film.detail,
    action: { type: "finish", on: true },
  });
  return out;
}

const LAYER_PHRASES: Record<string, LayerId> = {
  rain: "precip",
  "show rain": "precip",
  precipitation: "precip",
  "rain today": "precip",
  "raining today": "precip",
  "where is it raining": "precip",
  "where is it raining today": "precip",
  "it raining today": "precip",
  "it raining": "precip",
  greenness: "ndvi",
  "show greenness": "ndvi",
  vegetation: "ndvi",
  snow: "snow",
  "show snow": "snow",
  "snow cover": "snow",
  "snow and ice": "snow",
  snowpack: "swe",
  "deep snow": "swe",
  "snow water": "swe",
  temperature: "airtemp",
  "air temperature": "airtemp",
  "land temperature": "lst",
  "ocean temperature": "sst",
  smoke: "aerosol",
  dust: "aerosol",
  "smoke and dust": "aerosol",
  "smoke dust": "aerosol",
  "land cover": "landcover",
  "surface water": "water",
  lakes: "water",
  "lakes and rivers": "water",
  rivers: "water",
  reservoirs: "water",
  "inland water": "water",
  water: "water",
  terrain: "terrain",
  "land shape": "terrain",
  "night lights": "nightlights",
  "city lights": "nightlights",
  "city lights at night": "nightlights",
  "earth at night": "nightlights",
  "lights at night": "nightlights",
};

function layerAction(layerId: LayerId): IntentAction {
  if (layerId === "nightlights" || layerId === "precip") {
    return { type: "layer", layerId, view: wholeEarthView() };
  }
  if (layerId === "swe") {
    const month = snowWaterShowcaseMonth();
    return {
      type: "layer",
      layerId,
      view: snowWaterView(),
      year: month.year,
      month: month.month,
    };
  }
  if (layerId === "water") {
    return {
      type: "layer",
      layerId,
      view: surfaceWaterView(),
      year: WATER_SHOWCASE_MONTH.year,
      month: WATER_SHOWCASE_MONTH.month,
    };
  }
  if (layerId === "snow") {
    const month = snowCoverShowcaseMonth();
    return {
      type: "layer",
      layerId,
      view: snowCoverView(),
      year: month.year,
      month: month.month,
    };
  }
  if (layerId === "aerosol") {
    const month = smokeDustShowcaseMonth();
    return {
      type: "layer",
      layerId,
      view: smokeDustView(
        typeof window !== "undefined" && window.innerWidth <= 540
      ),
      year: month.year,
      month: month.month,
    };
  }
  return { type: "layer", layerId };
}

function layerEntries(): IntentEntry[] {
  const seen = new Map<string, IntentEntry>();
  for (const [phrase, layerId] of Object.entries(LAYER_PHRASES)) {
    const prev = seen.get(layerId);
    if (!prev) {
      const plain = plainLayerName(layerId);
      seen.set(layerId, {
        id: `layer:${layerId}`,
        phrases: [phrase, `show ${plain.toLowerCase()}`],
        chipLabel: plain,
        title: plain,
        subtitle: plainLayerSubtitle(layerId),
        suggest: layerId === "precip" || layerId === "nightlights",
        action: layerAction(layerId),
      });
      continue;
    }
    if (!prev.phrases.includes(phrase)) {
      seen.set(layerId, { ...prev, phrases: [...prev.phrases, phrase] });
    }
  }
  for (const id of LAYER_ORDER) {
    if (seen.has(id)) continue;
    const plain = plainLayerName(id);
    seen.set(id, {
      id: `layer:${id}`,
      phrases: [`show ${plain.toLowerCase()}`, plain.toLowerCase()],
      chipLabel: plain,
      title: plain,
      subtitle: plainLayerSubtitle(id),
      action: layerAction(id),
    });
  }
  return [...seen.values()];
}

const STATIC_ENTRIES: IntentEntry[] = [
  {
    id: "layer:lake-mead-water",
    phrases: ["lake mead water"],
    chipLabel: "Surface water",
    title: "Surface water",
    subtitle: "Lakes, rivers, and floods that day",
    action: {
      type: "layer",
      layerId: "water",
      view: lakeMeadWaterView(),
      year: WATER_MEAD_MONTH.year,
      month: WATER_MEAD_MONTH.month,
    },
  },
  {
    id: "tilt",
    phrases: ["tilt", "3d", "3d view", "tilt view", "tilt the view"],
    chipLabel: "Tilt view",
    title: "Tilt view",
    subtitle: "See hills and buildings in 3D",
    suggest: true,
    action: { type: "tilt" },
  },
  {
    id: "orbit:here",
    phrases: ["orbit here"],
    chipLabel: "Orbit here",
    title: "Orbit here",
    subtitle: "Slowly circle this place",
    suggest: true,
    action: { type: "orbit" },
  },
  {
    id: "cinema",
    phrases: [
      "cinema mode",
      "cinema",
      "screensaver",
      "screen saver",
      "full screen globe",
      "fullscreen globe",
    ],
    chipLabel: "Cinema mode",
    title: "Cinema mode",
    subtitle: "Hide the controls and watch Earth glide by",
    suggest: true,
    action: { type: "cinema" },
  },
  {
    id: "overlay:weather",
    phrases: [
      "wind",
      "show wind",
      "weather",
      "weather now",
      "animated wind",
      "live wind",
    ],
    chipLabel: "Wind now",
    title: "Weather now",
    subtitle: "Animated wind over the globe",
    suggest: true,
    action: { type: "overlay", overlayId: "weather" },
  },
  {
    id: "overlay:fires",
    phrases: ["fires", "show fires", "active fires", "wildfires", "fire"],
    chipLabel: "Active fires",
    title: "Active fires",
    subtitle: "Hot spots and US fire outlines",
    action: { type: "overlay", overlayId: "fires", focus: "fires" },
  },
  {
    id: "overlay:quakes",
    phrases: ["earthquakes", "earthquake", "quakes", "quake"],
    chipLabel: "Earthquakes",
    title: "Earthquakes",
    subtitle: "Quakes from the last 30 days",
    action: { type: "overlay", overlayId: "quakes" },
  },
  {
    id: "overlay:cyclones",
    phrases: [
      "cyclones",
      "cyclone",
      "hurricanes",
      "hurricane",
      "typhoons",
      "typhoon",
    ],
    chipLabel: "Hurricanes",
    title: "Hurricanes",
    subtitle: "Storms on the ocean right now",
    action: {
      type: "overlay",
      overlayId: "cyclones",
      focus: "storm",
      view: HURRICANE_BASIN,
    },
  },
  {
    id: "overlay:volcanoes",
    phrases: ["volcanoes", "volcano", "show volcanoes", "show volcano"],
    chipLabel: "Volcanoes",
    title: "Volcanoes",
    subtitle: "Mountains that can erupt",
    action: { type: "overlay", overlayId: "volcanoes", view: VOLCANO_BELT },
  },
  {
    id: "overlay:currents",
    phrases: [
      "ocean currents",
      "ocean current",
      "currents",
      "gulf stream",
      "show ocean currents",
    ],
    chipLabel: "Ocean currents",
    title: "Ocean currents",
    subtitle: "Warm and cool flows on the sea",
    action: {
      type: "overlay",
      overlayId: "currents",
      view: { lat: 28, lon: -45, distance: 2.05 },
    },
  },
  {
    id: "night:side",
    phrases: [
      "where is it night",
      "where is it night right now",
      "where is it night now",
      "where is night",
      "where is night right now",
      "night right now",
      "night now",
      "where is it dark",
      "where is it dark right now",
    ],
    chipLabel: "Where is it night",
    title: "Where is it night",
    subtitle: "The side of Earth in the dark",
    action: { type: "night" },
  },
  {
    id: "day-night:live",
    phrases: [
      "day and night",
      "day night",
      "day & night",
      "where is it sunset",
      "where is it sunset right now",
      "where is sunset",
      "where is sunset right now",
      "sunset right now",
      "sunset now",
      "where is the sun setting",
      "where is the sun setting right now",
    ],
    chipLabel: "Day and night",
    title: "Day and night",
    subtitle: "Watch sunlight and city lights move around Earth",
    action: { type: "day-night", focusSunset: true },
  },
  {
    id: "layer:snow:now",
    phrases: ["snow right now", "snow now", "where is the snow"],
    chipLabel: "Snow right now",
    title: "Snow right now",
    subtitle: "A snowy place this month",
    action: { type: "layer", layerId: "snow", focus: "snow" },
  },
  {
    id: "extremes:everest",
    phrases: ["tallest mountains", "tallest mountain", "highest mountain"],
    chipLabel: "Highest mountain",
    title: "Highest mountain",
    subtitle: "Open Earth's Extremes at Mount Everest",
    action: { type: "extremes", extremeId: "everest" },
  },
  {
    id: "overlay:radar",
    phrases: ["radar", "rain radar", "weather radar"],
    chipLabel: "Rain radar",
    title: "Rain radar",
    subtitle: "Live rain radar and wind",
    action: { type: "overlay", overlayId: "weather" },
  },
  {
    id: "world-clocks",
    phrases: [
      "world clocks",
      "world clock",
      "meeting time",
      "meeting times",
      "find a meeting time",
      "time zones",
      "time zone",
    ],
    chipLabel: "World clocks",
    title: "World clocks",
    subtitle: "See local times and find a time to meet",
    action: { type: "world-clocks" },
  },
  {
    id: "overlay:aurora",
    phrases: [
      "northern lights",
      "southern lights",
      "aurora",
      "aurora borealis",
      "live aurora",
    ],
    chipLabel: "Northern Lights",
    title: "Northern Lights",
    subtitle: "Where the aurora is visible tonight",
    suggest: true,
    action: { type: "overlay", overlayId: "aurora" },
  },
  {
    id: "chrome:surprise",
    phrases: ["surprise me", "surprise", "random wonder", "random place"],
    chipLabel: "Surprise me",
    title: "Surprise me",
    subtitle: "Fly to a famous place on Earth",
    suggest: true,
    action: { type: "chrome", control: "surprise" },
  },
  {
    id: "chrome:happening",
    phrases: ["happening now", "what is happening", "live events"],
    chipLabel: "Happening now",
    title: "Happening now",
    subtitle: "Quakes, fires, storms, volcanoes, and the station",
    suggest: true,
    action: { type: "chrome", control: "happening" },
  },
  {
    id: "chrome:tours",
    phrases: ["tours", "guided tours", "guided tour", "take a tour"],
    chipLabel: "Tours",
    title: "Tours",
    subtitle: "Take a guided trip around Earth",
    action: { type: "chrome", control: "tours" },
  },
  {
    id: "chrome:wonders",
    phrases: ["wonders", "show wonders", "famous places", "landmarks"],
    chipLabel: "Wonders",
    title: "Wonders",
    subtitle: "See famous places on the globe",
    suggest: true,
    action: { type: "chrome", control: "wonders" },
  },
  {
    id: "chrome:guess",
    phrases: ["guess where", "globe game", "where is this"],
    chipLabel: "Guess Where",
    title: "Guess Where",
    subtitle: "Play a short globe game",
    action: { type: "chrome", control: "guess" },
  },
  {
    id: "chrome:countries",
    phrases: ["countries", "country explorer", "country facts"],
    chipLabel: "Countries",
    title: "Countries",
    subtitle: "Open a country fact card",
    action: { type: "chrome", control: "countries" },
  },
  {
    id: "chrome:station",
    phrases: [
      "space station live",
      "astronaut view",
      "iss live",
      "live space station",
    ],
    chipLabel: "Space Station",
    title: "Space Station",
    subtitle: "See the station live",
    action: { type: "chrome", control: "station" },
  },
  {
    id: "chrome:extremes",
    phrases: [
      "earth's extremes",
      "earths extremes",
      "extremes",
      "record holding places",
    ],
    chipLabel: "Earth's Extremes",
    title: "Earth's Extremes",
    subtitle: "See the hottest, coldest, and highest places",
    action: { type: "chrome", control: "extremes" },
  },
  {
    id: "chrome:wheretogo",
    phrases: ["where should i go", "where to go", "where should we go"],
    chipLabel: "Where should I go",
    title: "Where should I go",
    subtitle: "Find a place that fits the month",
    action: { type: "chrome", control: "wheretogo" },
  },
  {
    id: "chrome:lights",
    phrases: ["northern lights view", "aurora view", "lights view"],
    chipLabel: "Northern Lights view",
    title: "Northern Lights view",
    subtitle: "Open the live aurora view",
    action: { type: "chrome", control: "lights" },
  },
];

/** Flat phrase index, longest phrases first for deterministic first match. */
function buildPhraseIndex(entries: readonly IntentEntry[]): IntentEntry[] {
  return entries
    .slice()
    .sort((a, b) => b.phrases[0].length - a.phrases[0].length);
}

const REGISTRY: IntentEntry[] = buildPhraseIndex([
  ...lookEntries(),
  ...layerEntries(),
  ...STATIC_ENTRIES,
]);

const PHRASE_TO_ENTRY = new Map<string, IntentEntry>();
for (const entry of REGISTRY) {
  for (const phrase of entry.phrases) {
    const key = normalizeCommandQuery(phrase);
    if (!PHRASE_TO_ENTRY.has(key)) PHRASE_TO_ENTRY.set(key, entry);
  }
}

const FLY_PREFIXES = ["go to", "fly to", "zoom to", "find"] as const;

function parseFlyTo(
  normalized: string
): { query: string; tilt3d: boolean } | null {
  let tilt3d = false;
  let text = normalized;
  if (text.endsWith(" in 3d")) {
    tilt3d = true;
    text = text.slice(0, -" in 3d".length).trim();
  }
  for (const prefix of FLY_PREFIXES) {
    if (text.startsWith(`${prefix} `) && text.length > prefix.length + 1) {
      const query = text.slice(prefix.length + 1).trim();
      if (query.length >= 2) return { query, tilt3d };
    }
  }
  return null;
}

function placeTitle(query: string): string {
  return query.replace(
    /(^|\s)([a-z])/g,
    (_match, space: string, letter: string) => space + letter.toUpperCase()
  );
}

/** "orbit here", or "orbit" plus a place name ("orbit Everest"). */
function parseOrbit(normalized: string): { query?: string } | null {
  if (normalized === "orbit here") return {};
  if (!normalized.startsWith("orbit ")) return null;
  const query = normalized.slice("orbit ".length).trim();
  if (query === "here") return {};
  if (query.length < 2) return null;
  return { query };
}

function orbitHit(parsed: { query?: string }): SearchHit {
  if (!parsed.query) {
    return {
      id: "orbit:here",
      group: GROUP,
      title: "Orbit here",
      subtitle: "Slowly circle this place",
      score: SCORE_EXACT,
      data: { type: "orbit" },
    };
  }
  const place = placeTitle(parsed.query);
  return {
    id: `orbit:${parsed.query}`,
    group: GROUP,
    title: `Orbit ${place}`,
    subtitle: "Fly there and circle it",
    score: SCORE_EXACT,
    data: { type: "orbit", query: parsed.query },
  };
}

function entryToHit(entry: IntentEntry, score: number): SearchHit {
  return {
    id: entry.id,
    group: GROUP,
    title: entry.title,
    subtitle: entry.subtitle,
    score,
    data: entry.action,
  };
}

function issEntryHit(query: string): SearchHit | null {
  const hit = issSearchHit(query);
  if (!hit) return null;
  return {
    ...hit,
    group: GROUP,
    subtitle: hit.subtitle ?? "Follow the space station",
    score: SCORE_EXACT,
  };
}

function titleCasePlace(query: string): string {
  return query.replace(
    /(^|\s)([a-z])/g,
    (_match, space: string, letter: string) => space + letter.toUpperCase()
  );
}

/** "time in Tokyo" opens the clocks with that city, not a flight. */
function parseTimeInCity(normalized: string): SearchHit | null {
  const match = normalized.match(/^(?:what time is it in|time in)\s+(.+)$/);
  if (!match) return null;
  const city = match[1].trim();
  if (city.length < 2) return null;
  const place = titleCasePlace(city);
  return {
    id: `world-clocks:${city}`,
    group: GROUP,
    title: `Time in ${place}`,
    subtitle: "See the local time and compare cities",
    score: SCORE_EXACT,
    data: { type: "world-clocks", city },
  };
}

function flyHit(query: string, tilt3d: boolean): SearchHit {
  const place = placeTitle(query);
  const title = tilt3d ? `Go to ${place} in 3D` : `Go to ${place}`;
  return {
    id: `fly:${query}:${tilt3d ? "3d" : "flat"}`,
    group: GROUP,
    title,
    subtitle: tilt3d ? "Fly there and tilt the view" : "Fly to this place",
    score: SCORE_EXACT,
    data: {
      type: "fly-query",
      query,
      tilt3d: tilt3d || undefined,
    },
  };
}

/** Strongest deterministic match for a query, or null when it is not a command. */
export function parseIntent(
  query: string,
  clock: AskClock = defaultAskClock()
): SearchHit | null {
  const normalized = normalizeCommandQuery(query);
  if (normalized.length < 2) return null;
  // A plain question is answered on its own row, not as a command.
  if (readPlanetQuestion(query)) return null;
  // "Phoenix 2000 vs 2025" is a comparison. Leave it on that path.
  if (deferAskToCompare(normalized)) return null;

  const iss = issEntryHit(query);
  if (iss && normalizeSatelliteQuery(query) === normalized) return iss;

  const { text, stripped } = stripAskLead(normalized);
  if (text.length < 2) return null;
  if (stripped) {
    const again = issEntryHit(text);
    if (again) return { ...again, group: GROUP, score: SCORE_EXACT };
  }

  const orbit = parseOrbit(text);
  if (orbit) return orbitHit(orbit);

  const fly = parseFlyTo(text);
  if (fly) return flyHit(fly.query, fly.tilt3d);

  const timeIn = parseTimeInCity(text);
  if (timeIn) return timeIn;
  if (normalized !== text) {
    const fullTime = parseTimeInCity(normalized);
    if (fullTime) return fullTime;
  }

  // Exact everyday lines win over a trailing map word. "Deep snow" is
  // snow water, not snow cover over a place called Deep.
  const full = PHRASE_TO_ENTRY.get(normalized);
  if (full) return entryToHit(full, SCORE_EXACT);

  const exact = PHRASE_TO_ENTRY.get(text);
  if (exact) return entryToHit(exact, SCORE_EXACT);

  const placed = parsePlacedAsk(text, clock);
  if (placed) return placed;

  // "where is it night right now" is the dark side, not a place called
  // "It Night Right Now", and not the green night look.

  const showLayer = text.match(/^show\s+(.+)$/);
  if (showLayer) {
    const layerKey = showLayer[1];
    const layerId = LAYER_PHRASES[layerKey] ?? layerKey;
    const match = REGISTRY.find(
      (entry) =>
        entry.action.type === "layer" &&
        entry.action.layerId === (layerId as LayerId)
    );
    if (match) return entryToHit(match, SCORE_EXACT);
  }

  if (stripped) {
    const remainder = flyableAskRemainder(text);
    // "show me fi" is still the fires command, not a flight to "fi".
    if (remainder && prefixCommandHits(text).length === 0) {
      return flyHit(remainder, asksFor3d(text));
    }
  }

  return null;
}

function prefixCommandHits(normalized: string): SearchHit[] {
  const hits: SearchHit[] = [];
  for (const entry of REGISTRY) {
    for (const phrase of entry.phrases) {
      const key = normalizeCommandQuery(phrase);
      if (key.startsWith(normalized) && key !== normalized) {
        hits.push(
          entryToHit(entry, SCORE_PREFIX - (key.length - normalized.length))
        );
        break;
      }
      // "wind o" and "fires in" are still the wind and fires commands.
      // "hurricane ian" is an event name, so a longer remainder is left alone.
      if (normalized.startsWith(`${key} `)) {
        const rest = normalized.slice(key.length + 1);
        if (
          rest.length <= 2 ||
          /^(?:in|over|across|near|around|for|last|this)\b/.test(rest)
        ) {
          hits.push(entryToHit(entry, SCORE_PREFIX));
          break;
        }
      }
    }
  }
  const issPhrases = [
    "where is the iss",
    "the iss",
    "iss",
    "space station",
    "the space station",
    "where is the space station",
  ];
  if (
    issPhrases.some(
      (phrase) => phrase.startsWith(normalized) && phrase !== normalized
    )
  ) {
    const iss = issEntryHit("where is the ISS");
    if (iss) hits.push({ ...iss, group: GROUP, score: SCORE_PREFIX });
  }
  hits.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
  const seen = new Set<string>();
  return hits.filter((hit) => {
    if (seen.has(hit.id)) return false;
    seen.add(hit.id);
    return true;
  });
}

/** Command rows while typing: exact matches and safe prefix hints. */
export function matchCommandIntents(
  query: string,
  clock?: AskClock
): SearchHit[] {
  if (readPlanetQuestion(query)) return [];
  const exact = parseIntent(query, clock);
  const normalized = normalizeCommandQuery(query);
  const stripped = stripAskLead(normalized).text;
  const prefixes = prefixCommandHits(normalized);
  if (stripped !== normalized) {
    for (const hit of prefixCommandHits(stripped)) {
      if (!prefixes.some((row) => row.id === hit.id)) prefixes.push(hit);
    }
  }
  const extra = prefixes.filter((hit) => hit.id !== exact?.id);
  const timePrefix =
    /^(?:what time is it in|time in)\s+/.test(stripped) ||
    stripped === "time in" ||
    stripped === "what time is it in";
  const timeHit = parseTimeInCity(stripped);
  if (exact) return [exact, ...extra];
  if (timeHit) return [timeHit, ...extra];
  if (timePrefix) {
    return [
      {
        id: "world-clocks",
        group: GROUP,
        title: "World clocks",
        subtitle: "See local times and find a time to meet",
        score: SCORE_PREFIX,
        data: { type: "world-clocks" },
      },
      ...extra,
    ];
  }
  if (normalized.length < 2 && stripped.length < 2) return [];
  return extra;
}

const UNHANDLED_LEAD =
  /^(?:please )?(?:make|turn|switch|open|give|draw|paint|change|activate|enable|disable)\b/;

const DANGLING_WORD =
  /\b(?:rain|rainfall|radar|wind|fires|fire|wildfires|earthquakes|earthquake|quakes|cyclones|hurricanes|monsoon|weather|tilt|orbit)\b/;

/**
 * A sentence that tried to be a command and was not one.
 * Plain places, dates, and year comparisons return null.
 */
export function askHint(query: string): string | null {
  const normalized = normalizeCommandQuery(query);
  if (normalized.length < 12) return null;
  if (deferAskToCompare(normalized)) return null;
  if (parseIntent(query)) return null;
  const { text, stripped } = stripAskLead(normalized);
  const cue =
    stripped ||
    UNHANDLED_LEAD.test(normalized) ||
    DANGLING_WORD.test(normalized);
  if (!cue) return null;
  if (text.length >= 2 && prefixCommandHits(text).length > 0) return null;
  return "I didn't understand that. Try a city, or ask about rain, earthquakes, or fires.";
}

const CHIP_PHRASES = [
  "green night",
  "where is the ISS",
  "fires",
  "show wind",
  "earthquakes",
  "go to Everest",
  "tilt",
  "orbit here",
  "show rain",
  "radar",
  "cyclones",
  "noir",
] as const;

/** Plain-language chips for an empty search field. */
export function suggestCommandChips(): SearchHit[] {
  const picks: SearchHit[] = [];
  for (const phrase of CHIP_PHRASES) {
    const hit = parseIntent(phrase);
    if (hit) picks.push(hit);
  }
  const seen = new Set<string>();
  return picks.filter((hit) => {
    if (seen.has(hit.id)) return false;
    seen.add(hit.id);
    return true;
  });
}

export function isCommandHit(hit: SearchHit): boolean {
  return hit.group === GROUP;
}

/** Short label for a command chip beside the search field. */
export function commandChipLabel(hit: SearchHit): string {
  if (!isCommandHit(hit)) return hit.title;
  if (hit.data.type === "fly-query") {
    const place =
      hit.data.query.charAt(0).toUpperCase() + hit.data.query.slice(1);
    return hit.data.tilt3d ? `${place} in 3D` : `Go to ${place}`;
  }
  return hit.title;
}
