import {
  biggestQuake,
  currentWeatherUrl,
  dayPhrase,
  fireCountSentence,
  greennessSentence,
  monthLabel,
  parseCurrentWeather,
  quakeBiggestSentence,
  quakeCountSentence,
  quakesInWindow,
  rainSentence,
  sourceAge,
  windSentence,
  type QuakeFact,
} from "./facts";
import { sunsetLocal, sunsetSentence } from "./sunset";
import { issFollowUpdate } from "./place";
import {
  countInGeometry,
  countWhere,
  inLonLatBox,
  namesMatch,
  type DatedPoint,
} from "./count";
import type { GeoResult } from "../lib/geocoding";
import type { GeoGeometry } from "../lib/geojson";
import {
  readPlanetQuestion,
  QUESTION_EXAMPLES,
  type PlanetQuestion,
} from "../lib/search/questions";
import type { LayerId, YearMonth } from "../lib/timeline";
import type { ThenNowPick } from "../lib/openComparisons";
import { showAnswerCard } from "../ui/AnswerCard";
import {
  clusterPhrase,
  measureQuakeView,
  membersNamedByPhrase,
  quakeAnswerCluster,
  quakeFacing,
} from "./quakeFrame";

/**
 * Turn a parsed question into a short card and point the globe at the evidence.
 * Loaded here, not in the first paint, so the entry chunk stays the same size.
 *
 * An answer changes only what it is about. A live event (quakes, fires,
 * storms, the station) borrows the plain true-colour Earth until Close.
 * Greenness keeps its own layer. A chart of some other layer closes,
 * because that chart is not the answer.
 */

/** The globe changes that belong to one answer. */
export interface AnswerSubject {
  /** Live marks to turn on. Null when the answer is not about a feed. */
  overlay: string | null;
  /**
   * Science layer the answer is about. Null when it is not about one,
   * so a chart of the layer on screen is about something else.
   */
  layer: LayerId | null;
}

/** What this answer may change. The base picture is never in the list. */
export function answerSubject(question: PlanetQuestion): AnswerSubject {
  switch (question.kind) {
    case "quake-count":
    case "quake-biggest":
      return { overlay: "quakes", layer: null };
    case "fire-count":
      return { overlay: "fires", layer: null };
    case "rain":
    case "wind":
      return { overlay: "weather", layer: null };
    case "greenness":
      return { overlay: null, layer: "ndvi" };
    case "iss":
    case "sunset":
    case "unknown":
      return { overlay: null, layer: null };
  }
}

/**
 * Live events read on a plain photo. Rain and wind are the storm questions
 * this app answers. Greenness, sunset, and an unknown question stay put.
 */
export function answerShowsPlainEarth(question: PlanetQuestion): boolean {
  switch (question.kind) {
    case "quake-count":
    case "quake-biggest":
    case "fire-count":
    case "rain":
    case "wind":
    case "iss":
      return true;
    default:
      return false;
  }
}

/** The phone sheet folds at the same width the dock already calls a phone. */
export function answerFoldsPhoneSheet(widthPx: number): boolean {
  return widthPx <= 540;
}

/** True when an open chart of `openLayer` is not what this answer is about. */
export function answerClosesChart(
  openLayer: LayerId,
  question: PlanetQuestion
): boolean {
  const about = answerSubject(question).layer;
  return about === null || about !== openLayer;
}

export interface PlanetAnswerHost {
  now(): number;
  announce(message: string): void;
  /** The science layer on the globe right now. */
  layer(): LayerId;
  /** Hide a chart the new answer is not about. */
  closeChart(): void;
  pressOverlay(id: string): void;
  quakes(): Promise<{
    events: readonly QuakeFact[];
    generatedAt: number | null;
  }>;
  fires(): Promise<unknown>;
  followIss(): Promise<{
    /** Ground position the marker is using at this instant. */
    now(): { lat: number; lon: number; at: number } | null;
  } | null>;
  goTo(result: GeoResult): void;
  /**
   * Draw only these quakes and frame them. The rest of the month stays off
   * while this answer is up, so the dots match the sentence.
   */
  focusQuakes(
    events: readonly QuakeFact[],
    focus?: { lat: number; lon: number } | null
  ): void;
  /** Put the full month of quake marks back. */
  restoreQuakes(): void;
  /** Show the plain true-colour Earth while this live answer is open. */
  holdPlainEarth(): void;
  /** Put the previous picture back, if this answer borrowed it. */
  releasePlainEarth(): void;
  /** Fold the phone sheet to one line while the card is up. */
  holdAnswerSheet(): void;
  /** Open the sheet again if this answer folded it. */
  releaseAnswerSheet(): void;
  months(): readonly YearMonth[];
  openThenNow(pick: ThenNowPick): void;
}

let generation = 0;
let inflight: AbortController | undefined;

/** Drop an answer that is still loading, so a story does not inherit its marks. */
export function cancelPlanetAnswer(): void {
  stopIssWatch();
  inflight?.abort();
  inflight = undefined;
  generation += 1;
}

let issWatch: ReturnType<typeof setInterval> | undefined;

function stopIssWatch(): void {
  if (issWatch === undefined) return;
  clearInterval(issWatch);
  issWatch = undefined;
}

function titlePlace(place: string): string {
  return place.replace(
    /(^|\s)([a-z])/g,
    (_match, space: string, letter: string) => space + letter.toUpperCase()
  );
}

function say(
  host: PlanetAnswerHost,
  text: string,
  source: string,
  examples?: readonly string[]
): void {
  showAnswerCard(
    { text, source, examples },
    (question) => {
      const input = document.querySelector<HTMLInputElement>(".search__input");
      if (input) input.value = question;
      const next = readPlanetQuestion(question);
      if (next) void runPlanetAnswer(next, host);
    },
    () => {
      host.restoreQuakes();
      host.releasePlainEarth();
      host.releaseAnswerSheet();
    }
  );
  host.holdAnswerSheet();
  host.announce(source ? `${text} ${source}` : text);
}

function readDetections(bundle: unknown): DatedPoint[] {
  if (!bundle || typeof bundle !== "object") return [];
  const detections = (bundle as { detections?: unknown }).detections;
  if (!Array.isArray(detections)) return [];
  const out: DatedPoint[] = [];
  for (const row of detections) {
    if (!row || typeof row !== "object") continue;
    const rec = row as {
      lat?: unknown;
      lon?: unknown;
      acquiredDate?: unknown;
    };
    if (typeof rec.lat !== "number" || typeof rec.lon !== "number") continue;
    out.push({
      lat: rec.lat,
      lon: rec.lon,
      date: typeof rec.acquiredDate === "string" ? rec.acquiredDate : null,
    });
  }
  return out;
}

async function locatePlace(
  query: string,
  signal: AbortSignal,
  preferOutline: boolean
): Promise<GeoResult | null> {
  const { loadPlaceCatalog, matchPlaces } =
    await import("../lib/search/catalog");
  const catalog = await loadPlaceCatalog();
  const wanted = query.toLowerCase();
  const groups = preferOutline
    ? ([
        ["countries", "Countries"],
        ["states", "States"],
      ] as const)
    : ([
        ["cities", "Cities"],
        ["countries", "Countries"],
        ["states", "States"],
      ] as const);
  for (const [key, group] of groups) {
    for (const hit of matchPlaces(catalog[key], query, group, 6)) {
      if (hit.data.type !== "place") continue;
      if (hit.title.toLowerCase() !== wanted) continue;
      return {
        name: hit.data.name,
        displayName: hit.data.subtitle,
        lat: hit.data.lat,
        lon: hit.data.lon,
        type: key,
        category: key === "cities" ? "place" : "boundary",
        boundingBox: hit.data.boundingBox,
        geometry: hit.data.geometry,
      };
    }
  }
  const { geocode } = await import("../lib/geocoding");
  const { chooseCompareHit, needsNaturalFeature } =
    await import("../lib/thenNow");
  const found = await geocode(query, signal);
  if (signal.aborted) return null;
  let natural: GeoResult[] = [];
  if (needsNaturalFeature(found[0])) {
    natural = await geocode(query, signal, "natural");
  }
  return chooseCompareHit(found, natural) ?? null;
}

function areaGeometry(geometry: GeoGeometry | null): GeoGeometry | null {
  if (!geometry) return null;
  if (geometry.type !== "Polygon" && geometry.type !== "MultiPolygon")
    return null;
  return geometry;
}

function boxGeometry(box: GeoResult["boundingBox"]): GeoGeometry | null {
  if (!box) return null;
  const [south, north, west, east] = box;
  return {
    type: "Polygon",
    coordinates: [
      [
        [west, south],
        [east, south],
        [east, north],
        [west, north],
        [west, south],
      ],
    ],
  };
}

async function answerQuakes(
  question: Extract<PlanetQuestion, { kind: "quake-count" | "quake-biggest" }>,
  host: PlanetAnswerHost,
  still: () => boolean
): Promise<void> {
  say(host, "Checking the USGS feed…", "");
  let feed: { events: readonly QuakeFact[]; generatedAt: number | null };
  try {
    feed = await host.quakes();
  } catch (error) {
    console.warn("RoamingEye: earthquake answer failed", error);
    if (!still()) return;
    host.restoreQuakes();
    say(host, "The USGS feed did not load.", "USGS");
    return;
  }
  if (!still()) return;
  const windowed = quakesInWindow(feed.events, host.now(), question.window);
  const source = `${sourceAge("USGS", host.now(), feed.generatedAt)}. Magnitude 4.5 and up.`;
  const big = biggestQuake(windowed);
  const focus = question.kind === "quake-biggest" ? big : null;
  const view = measureQuakeView(host.layer());
  const facing = view
    ? quakeAnswerCluster(windowed, view, focus)
    : quakeFacing(windowed, focus);
  const clustered = facing ? namedCluster(facing.members, windowed) : null;
  // The biggest-quake card names that one event. A count names the
  // shared place, and the globe should show those quakes, not the
  // wider set whose middle can sit in open water.
  const named = !clustered
    ? null
    : focus
      ? clustered
      : membersNamedByPhrase(clustered);
  const shown = named?.length ?? 0;
  const where = named ? clusterPhrase(named) : null;
  // The card covers the top of a phone. Show it before the flight so the
  // camera measures the same band the sentence just described.
  if (question.kind === "quake-count") {
    say(
      host,
      quakeCountSentence(windowed.length, question.window, shown, where),
      source
    );
  } else {
    say(host, quakeBiggestSentence(big, question.window), source);
  }
  // Marks outside the framed group land on the limb and get cut off.
  // The sentence still counts every quake. The globe shows the group.
  const marked = quakesOnScreen(windowed, named ? { members: named } : null);
  host.focusQuakes(marked.length > 0 ? marked : windowed, focus);
}

function quakesOnScreen(
  windowed: readonly QuakeFact[],
  facing: { members: readonly { lat: number; lon: number }[] } | null
): QuakeFact[] {
  if (!facing) return [...windowed];
  return windowed.filter((event) =>
    facing.members.some(
      (member) =>
        Math.abs(member.lat - event.lat) < 1e-4 &&
        Math.abs(member.lon - event.lon) < 1e-4
    )
  );
}

function namedCluster(
  members: readonly { lat: number; lon: number }[],
  events: readonly QuakeFact[]
): { lat: number; lon: number; place: string | null }[] {
  return members.map((member) => {
    const hit = events.find(
      (event) =>
        Math.abs(event.lat - member.lat) < 1e-4 &&
        Math.abs(event.lon - member.lon) < 1e-4
    );
    return { lat: member.lat, lon: member.lon, place: hit?.place ?? null };
  });
}

async function answerIss(
  host: PlanetAnswerHost,
  still: () => boolean
): Promise<void> {
  say(host, "Finding the space station…", "");
  const indexPromise = import("../lib/countryIndex")
    .then(({ loadCountryIndex }) => loadCountryIndex())
    .catch((error: unknown) => {
      console.warn("RoamingEye: country index failed", error);
      return null;
    });
  const tracked = await host.followIss();
  if (!still()) return;
  if (!tracked) {
    say(host, "I couldn't find the space station just now.", "CelesTrak");
    return;
  }
  const index = await indexPromise;
  if (!still()) return;
  const fix = tracked.now();
  if (!fix) {
    say(host, "I couldn't find the space station just now.", "CelesTrak");
    return;
  }
  // The marker keeps moving. Name the place under it now, then again
  // whenever that place changes, so the card cannot keep an earlier ocean.
  const lookup = (lat: number, lon: number): string | null =>
    index ? index.lookup(lat, lon) : null;
  let spoken: string | null = null;
  const publish = (): void => {
    if (!still()) {
      stopIssWatch();
      return;
    }
    const live = tracked.now();
    if (!live) return;
    const update = issFollowUpdate(spoken, live, host.now(), lookup);
    if (!update) return;
    spoken = update.place;
    say(host, update.text, update.source);
  };
  publish();
  stopIssWatch();
  issWatch = setInterval(publish, 1000);
}

async function answerFires(
  place: string,
  host: PlanetAnswerHost,
  signal: AbortSignal,
  still: () => boolean
): Promise<void> {
  say(host, `Counting fire hot spots in ${titlePlace(place)}…`, "");
  let found: GeoResult | null;
  try {
    found = await locatePlace(place, signal, true);
  } catch (error) {
    if (!still() || signal.aborted) return;
    console.warn("RoamingEye: fire place lookup failed", error);
    say(host, "The place lookup did not answer.", "OpenStreetMap");
    return;
  }
  if (!still()) return;
  if (!found) {
    say(host, `I couldn't find ${titlePlace(place)}.`, "");
    return;
  }
  host.goTo(found);
  let bundle: unknown;
  try {
    bundle = await host.fires();
  } catch (error) {
    if (!still()) return;
    console.warn("RoamingEye: fire answer failed", error);
    say(host, "The fire map did not load.", "NASA fires");
    return;
  }
  if (!still()) return;
  if (!bundle) {
    say(host, "The fire map did not load.", "NASA fires");
    return;
  }
  const points = readDetections(bundle);
  const pool = found.boundingBox
    ? points.filter((point) =>
        inLonLatBox(point.lat, point.lon, found.boundingBox!)
      )
    : points;
  const { loadCountryIndex } = await import("../lib/countryIndex");
  const index = await loadCountryIndex();
  if (!still()) return;
  const named = index.lookup(found.lat, found.lon);
  const outline = areaGeometry(found.geometry);
  let counted;
  let boxed = false;
  if (named && (namesMatch(named, place) || namesMatch(named, found.name))) {
    counted = countWhere(pool, (lat, lon) => {
      const hit = index.lookup(lat, lon);
      return hit !== null && namesMatch(hit, named);
    });
  } else if (outline) {
    counted = countInGeometry(pool, outline);
  } else if (found.boundingBox) {
    boxed = true;
    counted = countWhere(pool, (lat, lon) =>
      inLonLatBox(lat, lon, found.boundingBox!)
    );
  } else {
    say(host, `I couldn't match ${found.name} on the map.`, "");
    return;
  }
  const day = dayPhrase(counted.date);
  const source = day ? `NASA fires, ${day}` : "NASA fires, latest pass";
  say(host, fireCountSentence(counted.count, found.name, boxed), source);
}

async function answerWeather(
  kind: "rain" | "wind",
  place: string,
  host: PlanetAnswerHost,
  signal: AbortSignal,
  still: () => boolean
): Promise<void> {
  const label = titlePlace(place);
  say(
    host,
    kind === "rain"
      ? `Checking the rain in ${label}…`
      : `Checking the wind in ${label}…`,
    ""
  );
  let found: GeoResult | null;
  try {
    found = await locatePlace(place, signal, false);
  } catch (error) {
    if (!still() || signal.aborted) return;
    console.warn("RoamingEye: weather place lookup failed", error);
    say(host, "The place lookup did not answer.", "OpenStreetMap");
    return;
  }
  if (!still()) return;
  if (!found) {
    say(host, `I couldn't find ${label}.`, "");
    return;
  }
  host.goTo(found);
  try {
    const { fetchJson } = await import("../lib/net");
    const json = await fetchJson(currentWeatherUrl(found.lat, found.lon), {
      signal,
    });
    if (!still()) return;
    const weather = parseCurrentWeather(json);
    const sentence = !weather
      ? null
      : kind === "rain"
        ? rainSentence(found.name, weather)
        : windSentence(found.name, weather);
    if (!sentence) {
      say(
        host,
        `Open-Meteo did not send a reading for ${found.name}.`,
        "Open-Meteo"
      );
      return;
    }
    say(
      host,
      sentence,
      sourceAge("Open-Meteo", host.now(), weather?.timeMs ?? null)
    );
  } catch (error) {
    if (!still() || signal.aborted) return;
    console.warn("RoamingEye: weather answer failed", error);
    say(host, `Open-Meteo did not answer for ${found.name}.`, "Open-Meteo");
  }
}

async function answerSunset(
  place: string,
  host: PlanetAnswerHost,
  signal: AbortSignal,
  still: () => boolean
): Promise<void> {
  const label = titlePlace(place);
  say(host, `Working out sunset in ${label}…`, "");
  let found: GeoResult | null;
  try {
    found = await locatePlace(place, signal, false);
  } catch (error) {
    if (!still() || signal.aborted) return;
    console.warn("RoamingEye: sunset place lookup failed", error);
    say(host, "The place lookup did not answer.", "OpenStreetMap");
    return;
  }
  if (!still()) return;
  if (!found) {
    say(host, `I couldn't find ${label}.`, "");
    return;
  }
  host.goTo(found);
  const clock = sunsetLocal(found.lat, found.lon, new Date(host.now()));
  say(host, sunsetSentence(found.name, clock), "Computed here, today.");
}

async function answerGreenness(
  question: Extract<PlanetQuestion, { kind: "greenness" }>,
  host: PlanetAnswerHost,
  signal: AbortSignal,
  still: () => boolean
): Promise<void> {
  const label = titlePlace(question.place);
  say(host, `Reading greenness for ${label}…`, "");
  const { resolveCompareMonths } = await import("../lib/thenNow");
  const pair = resolveCompareMonths(host.months(), {
    place: question.place,
    layer: "ndvi",
    earlier: { year: question.earlierYear, month: 8 },
    later: { year: question.laterYear, month: 8 },
  });
  if (!pair) {
    say(
      host,
      `Those months are not in the greenness record for ${label}.`,
      "NASA greenness"
    );
    return;
  }
  let found: GeoResult | null;
  try {
    found = await locatePlace(question.place, signal, true);
  } catch (error) {
    if (!still() || signal.aborted) return;
    console.warn("RoamingEye: greenness place lookup failed", error);
    say(host, "The place lookup did not answer.", "OpenStreetMap");
    return;
  }
  if (!still()) return;
  if (!found) {
    say(host, `I couldn't find ${label}.`, "");
    return;
  }
  host.openThenNow({
    place: found.name,
    layerId: "ndvi",
    earlierYear: pair.earlier.year,
    earlierMonth: pair.earlier.month,
    laterYear: pair.later.year,
    laterMonth: pair.later.month,
  });
  const earlierLabel = monthLabel(pair.earlier.year, pair.earlier.month);
  const laterLabel = monthLabel(pair.later.year, pair.later.month);
  const source = `NASA greenness, ${earlierLabel} and ${laterLabel}.`;
  const outline =
    areaGeometry(found.geometry) ?? boxGeometry(found.boundingBox);
  if (!outline) {
    say(
      host,
      `The map is open for ${found.name}. I don't have an outline to measure.`,
      source
    );
    return;
  }
  try {
    const { ProbeSampler } = await import("../probe/ProbeSampler");
    const { LAYERS } = await import("../lib/timeline");
    const { formatProbeValue, PROBE_SCALES } = await import("../lib/probe");
    const sampled = await new ProbeSampler().sampleGeometry(
      LAYERS.ndvi,
      [pair.earlier, pair.later],
      outline,
      { lat: found.lat, lon: found.lon }
    );
    if (!still()) return;
    const scale = PROBE_SCALES.ndvi;
    const text = (value: number | null | undefined): string | null =>
      typeof value === "number" && Number.isFinite(value)
        ? formatProbeValue(value, scale)
        : null;
    say(
      host,
      greennessSentence(
        found.name,
        { label: earlierLabel, value: text(sampled.values[0]) },
        { label: laterLabel, value: text(sampled.values[1]) }
      ),
      source
    );
  } catch (error) {
    if (!still()) return;
    console.warn("RoamingEye: greenness sample failed", error);
    say(
      host,
      `The map is open for ${found.name}, but the greenness number did not come back.`,
      source
    );
  }
}

/** Turn on this answer's evidence and drop a chart about something else. */
function focusAnswer(question: PlanetQuestion, host: PlanetAnswerHost): void {
  if (answerClosesChart(host.layer(), question)) host.closeChart();
  const overlay = answerSubject(question).overlay;
  if (overlay) host.pressOverlay(overlay);
  // A quake answer replaces the month with its own dots. Anything else
  // puts that month back, including while the previous card is still up.
  if (overlay !== "quakes") host.restoreQuakes();
  if (answerShowsPlainEarth(question)) host.holdPlainEarth();
  else host.releasePlainEarth();
}

/** Answer one question and show it on the card. */
export async function runPlanetAnswer(
  question: PlanetQuestion,
  host: PlanetAnswerHost
): Promise<void> {
  stopIssWatch();
  inflight?.abort();
  const controller = new AbortController();
  inflight = controller;
  const token = ++generation;
  const still = () => token === generation && !controller.signal.aborted;
  focusAnswer(question, host);

  if (question.kind === "unknown") {
    say(
      host,
      "I don't know that question. Try one of these.",
      "",
      QUESTION_EXAMPLES
    );
    return;
  }
  if (question.kind === "quake-count" || question.kind === "quake-biggest") {
    await answerQuakes(question, host, still);
    return;
  }
  if (question.kind === "iss") {
    await answerIss(host, still);
    return;
  }
  if (question.kind === "fire-count") {
    await answerFires(question.place, host, controller.signal, still);
    return;
  }
  if (question.kind === "rain" || question.kind === "wind") {
    await answerWeather(
      question.kind,
      question.place,
      host,
      controller.signal,
      still
    );
    return;
  }
  if (question.kind === "sunset") {
    await answerSunset(question.place, host, controller.signal, still);
    return;
  }
  await answerGreenness(question, host, controller.signal, still);
}
