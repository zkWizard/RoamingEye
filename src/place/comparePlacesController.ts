import { geocode, type GeoResult } from "../lib/geocoding";
import { comparePresetById, type ComparePreset } from "../lib/comparePresets";
import { weatherCompareTakeaway } from "../lib/compareTakeaway";
import {
  clockFromLocalIso,
  distanceFlightWords,
  distanceMiles,
  localClock,
  localTimeLine,
  populationWords,
  regionFromDisplayName,
  skyWords,
  sunLine,
  timeDifferenceWords,
  weatherLine,
} from "../lib/comparePlaces";
import { fetchJson, isAbortError } from "../lib/net";
import { chooseCompareHit, needsNaturalFeature } from "../lib/thenNow";
import { ComparePlacesCard } from "../ui/ComparePlacesCard";
import {
  emptySide,
  type ComparePlaceSide,
  type ComparePlacesModel,
} from "../ui/comparePlacesMarkup";
import {
  dismissComparePlaces,
  onDismissComparePlaces,
} from "../ui/comparePlacesBridge";
import { claimExperience, registerExperience } from "../ui/experienceExclusive";
import {
  parsePlaceFacts,
  parseWikiSummary,
  placeWeatherUrl,
  wikiGeoSearchUrl,
  wikiSummaryUrl,
  wikiTooFar,
  wikidataUrl,
} from "./placeBrief";
import { dismissPlaceCompare } from "../ui/placeCompareBridge";

export interface ComparePlacesHost {
  fly(lat: number, lon: number, distance: number): void;
  frameBoth(
    a: { lat: number; lon: number },
    b: { lat: number; lon: number }
  ): void;
  announce(message: string): void;
  noteQuery?(query: string): void;
  openMetric?(preset: ComparePreset): void;
}

interface LiveSide {
  query: string;
  place: GeoResult | null;
  region: string;
  offsetHours: number | null;
  temperatureC: number | null;
  sky: string | null;
  sunrise: string | null;
  sunset: string | null;
  population: number | null;
  country: string | null;
}

let card: ComparePlacesCard | null = null;
let hostRef: ComparePlacesHost | null = null;
let abort: AbortController | null = null;
let generation = 0;
let tick: ReturnType<typeof setInterval> | undefined;
let left: LiveSide = blankSide("");
let right: LiveSide = blankSide("");
let picking = false;
let status = "";

onDismissComparePlaces(() => closeComparePlaces());

export function openComparePlaces(
  placeA: string | null,
  placeB: string | null,
  host: ComparePlacesHost,
  query?: string
): void {
  hostRef = host;
  registerExperience("compare", closeComparePlaces);
  claimExperience("compare");
  dismissPlaceCompare();
  document
    .querySelector<HTMLButtonElement>(
      "#where-to-go:not([hidden]) [data-close-finder]"
    )
    ?.click();
  document
    .querySelector<HTMLButtonElement>(
      "#world-clocks:not([hidden]) [data-close-clocks]"
    )
    ?.click();
  document
    .querySelector<HTMLButtonElement>(
      ".extremes:not([hidden]) .extremes__close"
    )
    ?.click();
  document
    .querySelector<HTMLButtonElement>(
      "#aurora-panel:not([hidden]) .aurora-panel__close"
    )
    ?.click();
  document
    .querySelector<HTMLButtonElement>(
      ".guess-where:not([hidden]) .guess-where__close"
    )
    ?.click();
  document
    .querySelector<HTMLButtonElement>(
      "#country-explorer:not([hidden]) [data-close-countries]"
    )
    ?.click();
  document
    .querySelector<HTMLButtonElement>('.measure-button[aria-pressed="true"]')
    ?.click();
  document
    .querySelector<HTMLButtonElement>(
      ".whats-here:not([hidden]) .searched-place__close"
    )
    ?.click();
  document.querySelector<HTMLButtonElement>(".astronaut-card__close")?.click();
  window.dispatchEvent(new Event("roamingeye:close-my-places"));
  ensureCard();
  if (query) host.noteQuery?.(query);
  if (!placeA || !placeB) {
    picking = true;
    status = "Tap a pair, or type two cities.";
    left = blankSide("");
    right = blankSide("");
    paint();
    return;
  }
  void loadPair(placeA, placeB);
}

export function closeComparePlaces(): void {
  generation += 1;
  abort?.abort();
  abort = null;
  picking = false;
  status = "";
  stopTick();
  card?.hide();
}

function ensureCard(): void {
  if (card) return;
  const parent = document.getElementById("app") ?? document.body;
  card = new ComparePlacesCard(parent, {
    onClose: () => closeComparePlaces(),
    onFly: (side) => flySide(side),
    onShowBoth: () => showBoth(),
    onSwap: () => swapSides(),
    onPick: (side, query) => replaceSide(side, query),
    onChoose: (placeA, placeB) => {
      void loadPair(placeA, placeB);
    },
    onPreset: (id) => openPreset(id),
  });
}

function blankSide(query: string): LiveSide {
  return {
    query,
    place: null,
    region: "",
    offsetHours: null,
    temperatureC: null,
    sky: null,
    sunrise: null,
    sunset: null,
    population: null,
    country: null,
  };
}

async function loadPair(placeA: string, placeB: string): Promise<void> {
  const token = ++generation;
  abort?.abort();
  const controller = new AbortController();
  abort = controller;
  picking = false;
  status = `Looking up ${placeA} and ${placeB}`;
  left = blankSide(placeA);
  right = blankSide(placeB);
  paint();
  hostRef?.announce(`Comparing ${placeA} and ${placeB}`);
  hostRef?.noteQuery?.(`${placeA} vs ${placeB}`);

  try {
    const [foundA, foundB] = await Promise.all([
      pickPlace(placeA, controller.signal),
      pickPlace(placeB, controller.signal),
    ]);
    if (token !== generation || controller.signal.aborted) return;
    if (!foundA || !foundB) {
      const missing = !foundA ? placeA : placeB;
      status = `No place found for ${missing}.`;
      paint();
      hostRef?.announce(status);
      return;
    }
    left.place = foundA;
    right.place = foundB;
    left.region = regionFromDisplayName(foundA.displayName, foundA.name);
    right.region = regionFromDisplayName(foundB.displayName, foundB.name);
    status = "";
    paint();
    showBoth();
    startTick();
    await Promise.all([
      fillSide(left, controller.signal, token),
      fillSide(right, controller.signal, token),
    ]);
    if (token !== generation || controller.signal.aborted) return;
    paint();
  } catch (error) {
    if (token !== generation || controller.signal.aborted) return;
    if (isAbortError(error)) return;
    console.warn("RoamingEye: compare places failed", error);
    status = "Could not compare those places just now.";
    paint();
  }
}

async function pickPlace(
  name: string,
  signal: AbortSignal
): Promise<GeoResult | undefined> {
  const found = await geocode(name, signal);
  if (signal.aborted) return undefined;
  let natural: GeoResult[] = [];
  if (needsNaturalFeature(found[0])) {
    natural = await geocode(name, signal, "natural");
  }
  return chooseCompareHit(found, natural);
}

async function fillSide(
  side: LiveSide,
  signal: AbortSignal,
  token: number
): Promise<void> {
  if (!side.place) return;
  const place = side.place;
  const weatherTask = fetchJson<unknown>(
    placeWeatherUrl(place.lat, place.lon),
    { signal, retries: 1, timeoutMs: 8000 }
  )
    .then((json) => {
      if (token !== generation || signal.aborted) return;
      readWeather(side, json);
      paint();
    })
    .catch((error: unknown) => {
      if (!isAbortError(error)) {
        console.warn("RoamingEye: compare weather failed", error);
      }
    });

  const factsTask = loadFacts(place, signal)
    .then((facts) => {
      if (token !== generation || signal.aborted || !facts) return;
      side.population = facts.population;
      if (facts.country) {
        side.country = facts.country;
        if (!side.region) side.region = facts.country;
        else if (!side.region.includes(facts.country)) {
          side.region = `${side.region}, ${facts.country}`;
        }
      }
      paint();
    })
    .catch((error: unknown) => {
      if (!isAbortError(error)) {
        console.warn("RoamingEye: compare facts failed", error);
      }
    });

  await Promise.all([weatherTask, factsTask]);
}

function readWeather(side: LiveSide, json: unknown): void {
  if (!json || typeof json !== "object") return;
  const row = json as Record<string, unknown>;
  const current =
    row.current && typeof row.current === "object"
      ? (row.current as Record<string, unknown>)
      : null;
  const daily =
    row.daily && typeof row.daily === "object"
      ? (row.daily as Record<string, unknown>)
      : null;
  const offset = row.utc_offset_seconds;
  side.offsetHours =
    typeof offset === "number" && Number.isFinite(offset)
      ? offset / 3600
      : null;
  const temp = current?.temperature_2m;
  side.temperatureC =
    typeof temp === "number" && Number.isFinite(temp) ? temp : null;
  const code = current?.weather_code;
  side.sky = skyWords(
    typeof code === "number" && Number.isFinite(code) ? code : null
  );
  side.sunrise = clockFromLocalIso(firstString(daily?.sunrise));
  side.sunset = clockFromLocalIso(firstString(daily?.sunset));
}

async function loadFacts(
  place: GeoResult,
  signal: AbortSignal
): Promise<{ population: number | null; country: string | null } | null> {
  const first = parseWikiSummary(
    await fetchJson<unknown>(wikiSummaryUrl(place.name), {
      signal,
      retries: 1,
      timeoutMs: 8000,
    })
  );
  let wiki = first;
  if (!wiki || wiki.disambiguation || wikiTooFar(place.lat, place.lon, wiki)) {
    const titleJson = await fetchJson<unknown>(
      wikiGeoSearchUrl(place.lat, place.lon),
      { signal, retries: 1, timeoutMs: 8000 }
    );
    const title = geoTitle(titleJson);
    if (title) {
      wiki = parseWikiSummary(
        await fetchJson<unknown>(wikiSummaryUrl(title), {
          signal,
          retries: 1,
          timeoutMs: 8000,
        })
      );
    }
  }
  if (!wiki?.wikibase) return null;
  const factsJson = await fetchJson<unknown>(wikidataUrl([wiki.wikibase]), {
    signal,
    retries: 1,
    timeoutMs: 8000,
  });
  const parsed = parsePlaceFacts(factsJson, wiki.wikibase);
  if (parsed.country || !parsed.countryId) {
    return { population: parsed.population, country: parsed.country };
  }
  const withCountry = parsePlaceFacts(
    await fetchJson<unknown>(wikidataUrl([wiki.wikibase, parsed.countryId]), {
      signal,
      retries: 1,
      timeoutMs: 8000,
    }),
    wiki.wikibase
  );
  return {
    population: withCountry.population ?? parsed.population,
    country: withCountry.country,
  };
}

function geoTitle(json: unknown): string | null {
  if (!json || typeof json !== "object") return null;
  const query = (json as Record<string, unknown>).query;
  if (!query || typeof query !== "object") return null;
  const list = (query as Record<string, unknown>).geosearch;
  if (!Array.isArray(list) || list.length === 0) return null;
  const first = list[0];
  if (!first || typeof first !== "object") return null;
  const title = (first as Record<string, unknown>).title;
  return typeof title === "string" && title.trim() ? title.trim() : null;
}

function firstString(value: unknown): string | null {
  if (!Array.isArray(value)) return null;
  const first = value[0];
  return typeof first === "string" && first.trim() ? first.trim() : null;
}

function paint(): void {
  ensureCard();
  card?.show(modelNow());
}

function modelNow(): ComparePlacesModel {
  return {
    left: sideModel(left),
    right: sideModel(right),
    difference: differenceLine(),
    travel: travelLine(),
    takeaway: takeawayLine(),
    status,
    picking,
  };
}

function takeawayLine(): string {
  if (!left.place || !right.place) {
    return "Weather for both cities is on the way.";
  }
  return weatherCompareTakeaway(
    left.place.name,
    left.temperatureC,
    right.place.name,
    right.temperatureC
  );
}

function sideModel(side: LiveSide): ComparePlaceSide {
  if (!side.place) return emptySide(side.query || "City");
  const now = Date.now();
  const time =
    side.offsetHours === null
      ? "Local time is on the way"
      : localTimeLine(localClock(now, side.offsetHours));
  const people =
    side.population === null ? null : populationWords(side.population);
  return {
    name: side.place.name,
    region: side.region || side.country || "Country is on the way",
    time,
    weather: weatherLine(side.temperatureC, side.sky),
    sun: sunLine(side.sunrise, side.sunset),
    population: people ?? "Population is on the way",
    ready: true,
  };
}

function differenceLine(): string {
  if (
    !left.place ||
    !right.place ||
    left.offsetHours === null ||
    right.offsetHours === null
  ) {
    return "Time difference is on the way";
  }
  return timeDifferenceWords(
    left.place.name,
    left.offsetHours,
    right.place.name,
    right.offsetHours
  );
}

function travelLine(): string {
  if (!left.place || !right.place) return "Distance is on the way";
  const miles = distanceMiles(
    left.place.lat,
    left.place.lon,
    right.place.lat,
    right.place.lon
  );
  return distanceFlightWords(miles);
}

function flySide(which: "left" | "right"): void {
  const side = which === "left" ? left : right;
  if (!side.place || !hostRef) return;
  hostRef.fly(side.place.lat, side.place.lon, 1.35);
}

function showBoth(): void {
  if (!left.place || !right.place || !hostRef) return;
  hostRef.frameBoth(
    { lat: left.place.lat, lon: left.place.lon },
    { lat: right.place.lat, lon: right.place.lon }
  );
}

function swapSides(): void {
  const hold = left;
  left = right;
  right = hold;
  if (left.query && right.query) {
    hostRef?.noteQuery?.(`${left.query} vs ${right.query}`);
  }
  paint();
}

function openPreset(id: string): void {
  const preset = comparePresetById(id);
  if (!preset || !hostRef?.openMetric) return;
  closeComparePlaces();
  hostRef.openMetric(preset);
}

function replaceSide(which: "left" | "right", query: string): void {
  const nextLeft = which === "left" ? query : left.query || left.place?.name;
  const nextRight =
    which === "right" ? query : right.query || right.place?.name;
  if (!nextLeft || !nextRight) return;
  void loadPair(nextLeft, nextRight);
}

function startTick(): void {
  stopTick();
  tick = setInterval(() => {
    if (!card?.isOpen()) return;
    paint();
  }, 30_000);
}

function stopTick(): void {
  if (tick !== undefined) {
    clearInterval(tick);
    tick = undefined;
  }
}

export { dismissComparePlaces };
