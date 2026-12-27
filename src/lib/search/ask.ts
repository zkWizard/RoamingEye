import { plainLayerName } from "../plainLanguage";
import { LAYERS, type LayerId, type YearMonth } from "../timeline";
import type { SearchHit } from "./provider";

/**
 * Plain-English commands for the search box. Pattern matching only:
 * no model, no network, no keys. A phrase that is just a place name
 * returns null so the place lists keep that query.
 */

const GROUP = "Show on the map";
const SCORE = 1200;

export interface AskClock {
  now: Date;
  latestFor(layerId: string): YearMonth | null;
}

export function defaultAskClock(): AskClock {
  return {
    now: new Date(),
    latestFor(layerId) {
      if (!Object.hasOwn(LAYERS, layerId)) return null;
      return LAYERS[layerId as LayerId].latest ?? null;
    },
  };
}

/** A year or a versus mark belongs to the compare grammar, not this one. */
export function deferAskToCompare(normalized: string): boolean {
  return (
    /\b(?:vs|versus)\b/.test(normalized) ||
    /\b(?:19|20)\d{2}\b/.test(normalized)
  );
}

const LEADS = [
  "i want to see",
  "let me see",
  "where are the",
  "where is the",
  "could you",
  "would you",
  "can you",
  "show me",
  "find me",
  "where are",
  "where is",
  "display",
  "please",
  "show",
];

/** Drop polite openers, repeatedly. "Please show me rain" becomes "rain". */
export function stripAskLead(normalized: string): {
  text: string;
  stripped: boolean;
} {
  let text = normalized;
  let stripped = false;
  let again = true;
  while (again) {
    again = false;
    for (const lead of LEADS) {
      if (text === lead || text.startsWith(`${lead} `)) {
        text = text.slice(lead.length).trim();
        stripped = true;
        again = true;
        break;
      }
    }
  }
  // "the" only comes off after a real opener, so "the amazon" stays a place.
  if (stripped) text = text.replace(/^(?:the|a|an)\s+/, "");
  return { text, stripped };
}

interface LivePhrase {
  phrase: string;
  overlayId: string;
  title: string;
  /** Word used in "Fires in California" and "Wind over Texas". */
  short: string;
  subtitle: string;
}

const LIVE: readonly LivePhrase[] = [
  {
    phrase: "active fires",
    overlayId: "fires",
    title: "Active fires",
    short: "Fires",
    subtitle: "Hot spots and US fire outlines",
  },
  {
    phrase: "wildfires",
    overlayId: "fires",
    title: "Active fires",
    short: "Fires",
    subtitle: "Hot spots and US fire outlines",
  },
  {
    phrase: "wildfire",
    overlayId: "fires",
    title: "Active fires",
    short: "Fires",
    subtitle: "Hot spots and US fire outlines",
  },
  {
    phrase: "fires",
    overlayId: "fires",
    title: "Active fires",
    short: "Fires",
    subtitle: "Hot spots and US fire outlines",
  },
  {
    phrase: "fire",
    overlayId: "fires",
    title: "Active fires",
    short: "Fires",
    subtitle: "Hot spots and US fire outlines",
  },
  {
    phrase: "earthquakes",
    overlayId: "quakes",
    title: "Earthquakes",
    short: "Earthquakes",
    subtitle: "Quakes from the last 30 days",
  },
  {
    phrase: "earthquake",
    overlayId: "quakes",
    title: "Earthquakes",
    short: "Earthquakes",
    subtitle: "Quakes from the last 30 days",
  },
  {
    phrase: "quakes",
    overlayId: "quakes",
    title: "Earthquakes",
    short: "Earthquakes",
    subtitle: "Quakes from the last 30 days",
  },
  {
    phrase: "quake",
    overlayId: "quakes",
    title: "Earthquakes",
    short: "Earthquakes",
    subtitle: "Quakes from the last 30 days",
  },
  {
    phrase: "tropical storms",
    overlayId: "cyclones",
    title: "Cyclones",
    short: "Cyclones",
    subtitle: "Active tropical storms",
  },
  {
    phrase: "cyclones",
    overlayId: "cyclones",
    title: "Cyclones",
    short: "Cyclones",
    subtitle: "Active tropical storms",
  },
  {
    phrase: "cyclone",
    overlayId: "cyclones",
    title: "Cyclones",
    short: "Cyclones",
    subtitle: "Active tropical storms",
  },
  {
    phrase: "hurricanes",
    overlayId: "cyclones",
    title: "Cyclones",
    short: "Cyclones",
    subtitle: "Active tropical storms",
  },
  {
    phrase: "hurricane",
    overlayId: "cyclones",
    title: "Cyclones",
    short: "Cyclones",
    subtitle: "Active tropical storms",
  },
  {
    phrase: "typhoons",
    overlayId: "cyclones",
    title: "Cyclones",
    short: "Cyclones",
    subtitle: "Active tropical storms",
  },
  {
    phrase: "typhoon",
    overlayId: "cyclones",
    title: "Cyclones",
    short: "Cyclones",
    subtitle: "Active tropical storms",
  },
  {
    phrase: "rain radar",
    overlayId: "weather",
    title: "Rain radar",
    short: "Rain radar",
    subtitle: "Live rain radar and wind",
  },
  {
    phrase: "weather radar",
    overlayId: "weather",
    title: "Rain radar",
    short: "Rain radar",
    subtitle: "Live rain radar and wind",
  },
  {
    phrase: "radar",
    overlayId: "weather",
    title: "Rain radar",
    short: "Rain radar",
    subtitle: "Live rain radar and wind",
  },
  {
    phrase: "animated wind",
    overlayId: "weather",
    title: "Weather now",
    short: "Wind",
    subtitle: "Animated wind over the globe",
  },
  {
    phrase: "live wind",
    overlayId: "weather",
    title: "Weather now",
    short: "Wind",
    subtitle: "Animated wind over the globe",
  },
  {
    phrase: "wind",
    overlayId: "weather",
    title: "Weather now",
    short: "Wind",
    subtitle: "Animated wind over the globe",
  },
  {
    phrase: "weather now",
    overlayId: "weather",
    title: "Weather now",
    short: "Weather",
    subtitle: "Animated wind over the globe",
  },
  {
    phrase: "weather",
    overlayId: "weather",
    title: "Weather now",
    short: "Weather",
    subtitle: "Animated wind over the globe",
  },
];

const LAYER_WORDS: Readonly<Record<string, LayerId>> = {
  rain: "precip",
  rainfall: "precip",
  precipitation: "precip",
  "rain today": "precip",
  "raining today": "precip",
  greenness: "ndvi",
  vegetation: "ndvi",
  greenery: "ndvi",
  snow: "snow",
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
  "ground moisture": "soil",
  "soil moisture": "soil",
  "lush vegetation": "evi",
};

const WHEN_PHRASES = [
  "last monsoon",
  "this monsoon",
  "last month",
  "this month",
  "last year",
  "this year",
  "last week",
  "this week",
] as const;

type WhenKind = (typeof WHEN_PHRASES)[number];

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function titleCase(value: string): string {
  return value.replace(
    /(^|\s)([a-z])/g,
    (_match, space: string, letter: string) => space + letter.toUpperCase()
  );
}

function peelWhen(text: string): { rest: string; kind: WhenKind | null } {
  const kinds = [...WHEN_PHRASES].sort((a, b) => b.length - a.length);
  for (const kind of kinds) {
    const at = text.indexOf(kind);
    if (at < 0) continue;
    const beforeOk = at === 0 || text[at - 1] === " ";
    const end = at + kind.length;
    const afterOk = end === text.length || text[end] === " ";
    if (!beforeOk || !afterOk) continue;
    const rest = `${text.slice(0, at)} ${text.slice(end)}`
      .replace(/\s+/g, " ")
      .trim();
    return { rest, kind };
  }
  return { rest: text, kind: null };
}

function peelPlace(
  text: string
): { what: string; place: string; prep: string } | null {
  const match = /^(.*?)\s+(in|over|across|near|around|for)\s+(.+)$/.exec(text);
  if (!match) return null;
  const what = match[1]?.trim() ?? "";
  const prep = match[2] ?? "in";
  const place = match[3]?.trim() ?? "";
  if (what.length < 2 || place.length < 2) return null;
  return { what, place, prep };
}

function liveByPhrase(what: string): LivePhrase | null {
  return LIVE.find((entry) => entry.phrase === what) ?? null;
}

function layerByPhrase(what: string): LayerId | null {
  return LAYER_WORDS[what] ?? null;
}

/** "California fires" and "India rain": the phenomenon sits at the end. */
function usablePlace(place: string): boolean {
  if (/^(?:it|me|us|them|this|that|here|there)$/.test(place)) return false;
  return !/^(?:make|turn|switch|open|give|draw|paint|change)\b/.test(place);
}

function peelTrailing(
  text: string
): { what: string; place: string; prep: string } | null {
  const keys = [
    ...LIVE.map((entry) => entry.phrase),
    ...Object.keys(LAYER_WORDS),
  ].sort((a, b) => b.length - a.length);
  for (const key of keys) {
    if (!text.endsWith(` ${key}`)) continue;
    const place = text.slice(0, -key.length).trim();
    if (place.length < 2) continue;
    if (liveByPhrase(place) || layerByPhrase(place)) continue;
    return { what: key, place, prep: "in" };
  }
  return null;
}

/**
 * The month a phrase names, clamped to the newest month that layer publishes.
 * "This week" is not a month. The live feeds already cover recent days.
 */
export function monthForWhen(
  kind: WhenKind,
  now: Date,
  latest: YearMonth | null
): YearMonth | null {
  if (kind === "this week" || kind === "last week") return null;
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth() + 1;
  let target: YearMonth;
  if (kind === "last monsoon") {
    target = { year: month >= 9 ? year : year - 1, month: 9 };
  } else if (kind === "this monsoon") {
    target = { year: month >= 6 ? year : year - 1, month: 9 };
  } else if (kind === "this month") {
    target = { year, month };
  } else if (kind === "last month") {
    const index = year * 12 + month - 2;
    target = { year: Math.floor(index / 12), month: (index % 12) + 1 };
  } else if (kind === "this year") {
    target = { year, month: 1 };
  } else {
    target = { year: year - 1, month: 1 };
  }
  if (!latest) return target;
  const targetIndex = target.year * 12 + target.month;
  const latestIndex = latest.year * 12 + latest.month;
  if (targetIndex <= latestIndex) return target;
  if (kind === "last monsoon" || kind === "this monsoon") {
    return {
      year: latest.month >= 9 ? latest.year : latest.year - 1,
      month: 9,
    };
  }
  return { year: latest.year, month: latest.month };
}

function liveHit(
  live: LivePhrase,
  place: string | undefined,
  prep: string,
  when: WhenKind | null
): SearchHit {
  const where = place ? titleCase(place) : "";
  let title = live.title;
  if (place && (when === "this week" || when === "last week")) {
    title = `${live.short} ${prep} ${where} ${when}`;
  } else if (place) {
    title = `${live.short} ${prep} ${where}`;
  } else if (when === "this week" || when === "last week") {
    title = `${live.title} ${when}`;
  }
  return {
    id: place
      ? `overlay:${live.overlayId}:${place}`
      : `overlay:${live.overlayId}:${when ?? "now"}`,
    group: GROUP,
    title,
    subtitle: place ? `${live.subtitle}. Then go there.` : live.subtitle,
    score: SCORE,
    data: {
      type: "overlay",
      overlayId: live.overlayId,
      ...(place ? { flyQuery: place } : {}),
    },
  };
}

function layerHit(
  layerId: LayerId,
  place: string | undefined,
  prep: string,
  when: WhenKind | null,
  clock: AskClock
): SearchHit {
  const plain = plainLayerName(layerId);
  const where = place ? titleCase(place) : "";
  const dated = when
    ? monthForWhen(when, clock.now, clock.latestFor(layerId))
    : null;
  const monthLabel = dated
    ? `${MONTH_NAMES[dated.month - 1]} ${dated.year}`
    : "";
  let title = plain;
  if (place) title = `${plain} ${prep} ${where}`;
  let subtitle = "Switch map layer";
  if (monthLabel && place) subtitle = `${monthLabel}. Then go there.`;
  else if (monthLabel) subtitle = monthLabel;
  else if (when === "this week" || when === "last week") {
    subtitle = place
      ? "A monthly map, not a single week. Then go there."
      : "A monthly map, not a single week.";
  } else if (place) subtitle = "Show this map and go there";
  return {
    id: `layer:${layerId}:${place ?? "here"}:${dated ? `${dated.year}-${dated.month}` : "now"}`,
    group: GROUP,
    title,
    subtitle,
    score: SCORE,
    data: {
      type: "layer",
      layerId,
      ...(place ? { flyQuery: place } : {}),
      ...(dated ? { year: dated.year, month: dated.month } : {}),
    },
  };
}

/**
 * A phrase with a place, a time, or both. Exact one-word commands stay in
 * the phrase table. Null when this grammar does not own the text.
 */
export function parsePlacedAsk(
  text: string,
  clock: AskClock = defaultAskClock()
): SearchHit | null {
  if (text.length < 2 || deferAskToCompare(text)) return null;
  const peeled = peelWhen(text);
  const when = peeled.kind;
  const body = peeled.rest;
  if (body.length < 2) return null;
  const placedRaw = peelPlace(body) ?? peelTrailing(body);
  const placed = placedRaw && usablePlace(placedRaw.place) ? placedRaw : null;
  if (!placed && !when) return null;
  const what = (placed?.what ?? body).trim();
  const place = placed?.place;
  const prep = placed?.prep ?? "in";
  if (place && (liveByPhrase(place) || layerByPhrase(place))) return null;
  const live = liveByPhrase(what);
  if (live) return liveHit(live, place, prep, when);
  const layerId = layerByPhrase(what);
  if (layerId) return layerHit(layerId, place, prep, when, clock);
  return null;
}

const FLY_BLOCK =
  /\b(?:rain|rainfall|radar|wind|fires|fire|wildfires|wildfire|earthquakes|earthquake|quakes|quake|cyclones|cyclone|hurricanes|hurricane|typhoons|typhoon|monsoon|weather|tilt|orbit|night|volcanoes|volcano|snow|currents|current)\b/;

/** A leftover after "show me" that should fly, such as "Paris" or "New York". */
export function flyableAskRemainder(text: string): string | null {
  let query = text;
  if (query.endsWith(" in 3d")) {
    query = query.slice(0, -" in 3d".length).trim();
  }
  const words = query.split(" ").filter(Boolean);
  if (words.length < 1 || words.length > 4) return null;
  if (query.length < 2) return null;
  if (FLY_BLOCK.test(query)) return null;
  if (liveByPhrase(query) || layerByPhrase(query)) return null;
  return query;
}

export function asksFor3d(text: string): boolean {
  return text.endsWith(" in 3d");
}
