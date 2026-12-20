import { parsePlaceCompare, parseThenNow } from "../thenNow";
import { parseMeasureQuery } from "../measureSearch";
import { stripAskLead } from "./ask";
import type { SearchHit } from "./provider";

/**
 * Plain questions for the command bar. Pattern matching only:
 * no model, no network, no keys. A phrase that is a command or a place
 * name returns null so those lists keep the query.
 */

export type QuestionWindow = "day" | "week";

export type PlanetQuestion =
  | { kind: "quake-count"; window: QuestionWindow }
  | { kind: "quake-biggest"; window: QuestionWindow }
  | { kind: "iss" }
  | { kind: "fire-count"; place: string }
  | { kind: "rain"; place: string }
  | { kind: "wind"; place: string }
  | { kind: "sunset"; place: string }
  | {
      kind: "greenness";
      place: string;
      earlierYear: number;
      laterYear: number;
    }
  | { kind: "unknown" };

export type AnswerableQuestion = Exclude<PlanetQuestion, { kind: "unknown" }>;

/** Three questions the card offers when it does not understand. */
export const QUESTION_EXAMPLES = [
  "how many earthquakes today",
  "where is the space station now",
  "is it raining in London",
] as const;

const GROUP = "Answers";

/** Wide views the starter rows and the command list share. */
export const HURRICANE_BASIN = { lat: 22, lon: -72, distance: 1.55 };
export const VOLCANO_BELT = { lat: -7.5, lon: 110.4, distance: 0.62 };
export const EVEREST = {
  name: "Mount Everest",
  lat: 27.9881,
  lon: 86.925,
} as const;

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
const SCORE = 1400;

const QUESTION_LEAD = /^(?:how|what|whats|when|why|is it|does|which|can you)\b/;

/** Starts of questions we do answer, so a half-typed one is not a dead end. */
const STILL_TYPING = [
  "how many earthquake",
  "how many quake",
  "biggest quake",
  "biggest earthquake",
  "largest quake",
  "largest earthquake",
  "strongest quake",
  "strongest earthquake",
  "where is the iss",
  "where is the space station",
  "wheres the iss",
  "wheres the space station",
  "how many fire",
  "how many active fire",
  "how many wildfire",
  "is it rain",
  "wind in",
  "what is the wind",
  "whats the wind",
  "when is sunset",
  "when is the sunset",
  "when does the sun set",
  "how green",
];

export function normalizeQuestion(query: string): string {
  return query
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function placeTitle(place: string): string {
  return place.replace(
    /(^|\s)([a-z])/g,
    (_match, space: string, letter: string) => space + letter.toUpperCase()
  );
}

function cleanPlace(value: string): string | null {
  const place = value
    .replace(/\s+(?:today|tonight|now|right now|please)$/g, "")
    .replace(/^(?:the|a|an)\s+/, "")
    .trim();
  if (place.length < 2) return null;
  if (/^(?:it|me|us|them|this|that|here|there)$/.test(place)) return null;
  return place;
}

function dayOrWeek(
  token: string | undefined,
  bare: QuestionWindow
): QuestionWindow {
  if (!token) return bare;
  return token.includes("week") ? "week" : "day";
}

function parseCore(text: string): AnswerableQuestion | null {
  const count =
    /^(?:how many|number of) (?:earthquakes|earthquake|quakes|quake)(?: (today|tonight|now|right now|this week|last week))?$/.exec(
      text
    );
  if (count) {
    return { kind: "quake-count", window: dayOrWeek(count[1], "day") };
  }

  if (/^(?:earthquakes|earthquake|quakes|quake) today$/.test(text)) {
    return { kind: "quake-count", window: "day" };
  }

  const biggest =
    /^(?:biggest|largest|strongest) (?:earthquakes|earthquake|quakes|quake)(?: (today|tonight|now|right now|this week|last week))?$/.exec(
      text
    );
  if (biggest) {
    return { kind: "quake-biggest", window: dayOrWeek(biggest[1], "week") };
  }

  if (
    /^(?:where is|wheres) (?:the )?(?:iss|space station) (?:right )?now$/.test(
      text
    )
  ) {
    return { kind: "iss" };
  }

  const fires =
    /^how many (?:active )?(?:fires|fire|wildfires|wildfire) (?:in|over|across|near|around) (.+)$/.exec(
      text
    );
  if (fires) {
    const place = cleanPlace(fires[1] ?? "");
    if (place) return { kind: "fire-count", place };
  }

  const rain =
    /^(?:is it |s it )?raining (?:in|over|at|near|around) (.+)$/.exec(text);
  if (rain) {
    const place = cleanPlace(rain[1] ?? "");
    if (place) return { kind: "rain", place };
  }

  const wind =
    /^(?:what is the |whats the |the )?wind (?:speed |like )?in (.+)$/.exec(
      text
    );
  if (wind) {
    const place = cleanPlace(wind[1] ?? "");
    if (place) return { kind: "wind", place };
  }

  const sunset =
    /^when (?:is|does) (?:the )?(?:sun set|sunset) (?:in|at|over|near) (.+)$/.exec(
      text
    );
  if (sunset) {
    const place = cleanPlace(sunset[1] ?? "");
    if (place) return { kind: "sunset", place };
  }

  const green =
    /^how green (?:was|is) (.+) ((?:19|20)\d{2}) (?:vs|versus) ((?:19|20)\d{2})$/.exec(
      text
    );
  if (green) {
    const place = cleanPlace((green[1] ?? "").replace(/\s+in$/, ""));
    const yearA = Number(green[2]);
    const yearB = Number(green[3]);
    if (place && yearA !== yearB) {
      return {
        kind: "greenness",
        place,
        earlierYear: Math.min(yearA, yearB),
        laterYear: Math.max(yearA, yearB),
      };
    }
  }

  return null;
}

/** A question this bar can answer, or null when the text is not one. */
export function readPlanetQuestion(query: string): AnswerableQuestion | null {
  const normalized = normalizeQuestion(query);
  if (normalized.length < 2) return null;
  const direct = parseCore(normalized);
  if (direct) return direct;
  const { text, stripped } = stripAskLead(normalized);
  if (!stripped || text.length < 2) return null;
  return parseCore(text);
}

function looksLikeQuestion(text: string): boolean {
  return QUESTION_LEAD.test(text);
}

/**
 * A finished question this bar does not answer.
 * Half-typed questions, commands, places, and year comparisons return false.
 */
export function isUnansweredQuestion(query: string): boolean {
  const normalized = normalizeQuestion(query);
  if (readPlanetQuestion(normalized)) return false;
  const { text } = stripAskLead(normalized);
  const body = text.length >= 2 ? text : normalized;
  if (body.length < 12) return false;
  if (!looksLikeQuestion(body) && !looksLikeQuestion(normalized)) return false;
  if (STILL_TYPING.some((prefix) => prefix.startsWith(body))) return false;
  if (parseThenNow(body) || parsePlaceCompare(body)) return false;
  if (parseThenNow(normalized) || parsePlaceCompare(normalized)) return false;
  if (
    /^(?:what time is it in|time in)\b/.test(body) ||
    /^(?:what time is it in|time in)\b/.test(normalized)
  ) {
    return false;
  }
  if (parseMeasureQuery(query) || parseMeasureQuery(normalized)) return false;
  return true;
}

function questionTitle(question: PlanetQuestion): string {
  switch (question.kind) {
    case "quake-count":
      return question.window === "week"
        ? "How many earthquakes this week"
        : "How many earthquakes today";
    case "quake-biggest":
      return question.window === "week"
        ? "Biggest quake this week"
        : "Biggest quake today";
    case "iss":
      return "Where is the space station now";
    case "fire-count":
      return `How many fires in ${placeTitle(question.place)}`;
    case "rain":
      return `Is it raining in ${placeTitle(question.place)}`;
    case "wind":
      return `Wind in ${placeTitle(question.place)}`;
    case "sunset":
      return `When is sunset in ${placeTitle(question.place)}`;
    case "greenness":
      return `How green was ${placeTitle(question.place)} in ${question.earlierYear} vs ${question.laterYear}`;
    case "unknown":
      return "Try one of these";
  }
}

function questionSubtitle(question: PlanetQuestion): string {
  switch (question.kind) {
    case "quake-count":
    case "quake-biggest":
      return "Count them, then show them";
    case "iss":
      return "Find it and name the place";
    case "fire-count":
      return "Count them and show them";
    case "rain":
    case "wind":
      return "Check the sky, then go there";
    case "sunset":
      return "Work out the time, then go there";
    case "greenness":
      return "Compare two years on the map";
    case "unknown":
      return "A few questions this can answer";
  }
}

/**
 * The first things a new visitor can tap. Short, plain, and in this order.
 * Stories and places that changed still follow these in the empty field.
 */
export function starterHits(): SearchHit[] {
  return [
    {
      id: "starter:hurricanes",
      group: "Try these",
      title: "Hurricanes",
      subtitle: "Storms on the ocean right now",
      score: 50,
      data: {
        type: "overlay",
        overlayId: "cyclones",
        focus: "storm",
        view: HURRICANE_BASIN,
      },
    },
    {
      id: "starter:quakes-today",
      group: "Try these",
      title: "Earthquakes today",
      subtitle: "How many in the last day",
      score: 40,
      data: {
        type: "answer",
        question: { kind: "quake-count", window: "day" },
      },
    },
    {
      id: "starter:night",
      group: "Try these",
      title: "Where is it night",
      subtitle: "The side of Earth in the dark",
      score: 30,
      data: { type: "night" },
    },
    {
      id: "starter:everest",
      group: "Try these",
      title: "Tallest mountains",
      subtitle: "Mount Everest, up close",
      score: 20,
      data: {
        type: "place",
        name: EVEREST.name,
        subtitle: "The tallest mountain",
        lat: EVEREST.lat,
        lon: EVEREST.lon,
        boundingBox: pointBox(EVEREST.lat, EVEREST.lon, 0.08),
        geometry: null,
        tilt3d: true,
      },
    },
    {
      id: "starter:snow",
      group: "Try these",
      title: "Snow right now",
      subtitle: "A snowy place this month",
      score: 10,
      data: { type: "layer", layerId: "snow", focus: "snow" },
    },
  ];
}

function questionId(question: AnswerableQuestion): string {
  switch (question.kind) {
    case "quake-count":
    case "quake-biggest":
      return `answer:${question.kind}:${question.window}`;
    case "iss":
      return "answer:iss";
    case "fire-count":
    case "rain":
    case "wind":
    case "sunset":
      return `answer:${question.kind}:${question.place}`;
    case "greenness":
      return `answer:greenness:${question.place}:${question.earlierYear}:${question.laterYear}`;
  }
}

function hitFor(question: AnswerableQuestion): SearchHit {
  const id = questionId(question);
  return {
    id,
    group: GROUP,
    title: questionTitle(question),
    subtitle: questionSubtitle(question),
    score: SCORE,
    data: { type: "answer", question },
  };
}

/** One search row for a question, or null when the query is not one. */
export function questionSearchHit(query: string): SearchHit | null {
  const question = readPlanetQuestion(query);
  if (question) return hitFor(question);
  if (!isUnansweredQuestion(query)) return null;
  return {
    id: "answer:unknown",
    group: GROUP,
    title: questionTitle({ kind: "unknown" }),
    subtitle: questionSubtitle({ kind: "unknown" }),
    score: 40,
    data: { type: "answer", question: { kind: "unknown" } },
  };
}
