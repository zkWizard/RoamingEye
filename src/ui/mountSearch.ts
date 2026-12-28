import {
  actionNote,
  parseActionHash,
  stepMovesCamera,
  type ActionStep,
} from "../lib/actionUrl";
import { geocode, type GeoResult } from "../lib/geocoding";
import type { GeoGeometry } from "../lib/geojson";
import type { PlaceComparePick, ThenNowPick } from "../lib/openComparisons";
import {
  isComparePlacesTrigger,
  parseEverydayPlaces,
} from "../lib/comparePlacesQuery";
import { parsePlaceCompare } from "../lib/thenNow";
import type { LookId } from "../fx/looks";
import { isLookId } from "../fx/looks";
import { cityFrameForQuery } from "../lib/search/cityFrames";
import { loadPlaceCatalog, matchPlaces } from "../lib/search/catalog";
import { recentSearchProvider } from "../lib/search/recent";
import type { SearchAction, SearchHit } from "../lib/search/provider";
import type { PlanetQuestion } from "../lib/search/questions";
import { searchProviders } from "../lib/search/providers";
import type { RecentSearch } from "../lib/sessionState";
import { LAYERS, type LayerId } from "../lib/timeline";
import {
  cancelCityWarm,
  cityLikePlace,
  warmCityPhoto,
} from "../lib/flightTiles";
import { SearchBox } from "./SearchBox";

/**
 * What the app does with a chosen hit. A new hit shape is a new branch here,
 * not a change to {@link SearchBox}.
 */
export interface SearchHandlers {
  onPlace: (result: GeoResult) => void;
  onLayer: (layerId: LayerId) => void;
  onMonth: (year: number, month: number) => void;
  onStory: (storyId: string) => void;
  onHotspot: (hotspot: {
    name: string;
    layerId: string;
    lat: number;
    lon: number;
  }) => void;
  onRemember: (hit: SearchHit) => void;
  recent: () => readonly RecentSearch[] | undefined;
  /**
   * One change line for a highlighted area. The app loads this through the
   * same held place-chunk import as the place panel, so a failed fetch is
   * not requested again. Omitted, the row keeps its ordinary subtitle.
   */
  previewChange?: (
    geometry: GeoGeometry,
    lat: number,
    lon: number,
    signal: AbortSignal
  ) => Promise<{ text: string; values: readonly number[] } | null>;
  onEvent: (eventId: string) => void;
  onSatellite?: (noradId: number, name: string) => void;
  onThenNow: (pick: ThenNowPick) => void;
  onThenNowPicker?: () => void;
  onThenNowPreset?: (presetId: string) => void;
  /** Open Earth's Extremes, optionally at one record. */
  onExtremes?: (extremeId?: string) => void;
  onPlaceCompare: (pick: PlaceComparePick) => void;
  onComparePlaces: (pick: {
    placeA: string | null;
    placeB: string | null;
    query?: string;
  }) => void;
  /** A chosen hit, before the branch that flies or opens it. */
  onSearch?: () => void;
  /** The layer on the globe, so "Houston vs Austin" keeps the map the user is on. */
  layer?: () => LayerId;
  onLook?: (lookId: LookId) => void;
  /** Soft glow, darker corners, and a little grain. */
  onFinish?: (on: boolean) => void;
  onOverlay?: (overlayId: string) => void;
  onTilt?: () => void;
  /** "go to X in 3D": pitch the view on, without toggling an existing tilt off. */
  onTilt3d?: () => void;
  /** Circle the place already in view. */
  onOrbit?: () => void;
  /** Hide the controls and watch a curated Earth playlist. */
  onCinema?: () => void;
  /** The next fly-to should circle that place once the camera arrives. */
  onArmOrbit?: () => void;
  /**
   * Keep this month when the next flight lands. A place flight otherwise
   * jumps to the newest month. Null forgets a month that never flew.
   */
  onHoldMonth?: (month: { year: number; month: number } | null) => void;
  /** A plain question: show a sourced answer and the evidence on the globe. */
  onAnswer?: (question: PlanetQuestion) => void;
  /** Hide the answer card when the next choice is a command or a place. */
  onClearAnswer?: () => void;
  /** Fly the camera for a topic such as night, storms, or snow. */
  onFlyView?: (lat: number, lon: number, distance: number) => void;
  /** Open world clocks, optionally with a city from "time in Tokyo". */
  onWorldClocks?: (city?: string) => void;
  /** Open live Day and Night mode. */
  onDayNight?: () => void;
  /**
   * Pin a plain storm note over the satellite glare line.
   * Null clears it.
   */
  onStormNote?: (note: string | null) => void;
  /**
   * A live feed (fires, quakes, storms, wind, a satellite) should sit on
   * the satellite photo, not on a science colour.
   */
  onLiveFocus?: () => void;
  /**
   * The next place flight should sit in the open part of the window.
   * False cancels that if the place could not be found.
   */
  onLiveFrame?: (on: boolean) => void;
}

/** Feeds whose marks should be the thing on screen. */
const LIVE_FOCUS_OVERLAYS = new Set([
  "fires",
  "quakes",
  "cyclones",
  "weather",
  "volcanoes",
]);

let topicGeneration = 0;
let stormCardOn = false;
let placeCardOn = false;

const NEARBY_OVERLAY = {
  quake: "quakes",
  fire: "fires",
  storm: "cyclones",
} as const;

function openSearchedPlace(
  data: {
    name: string;
    lat: number;
    lon: number;
  },
  handlers: SearchHandlers
): void {
  placeCardOn = true;
  void import("../place/placeCardController").then((card) => {
    card.openPlaceCard(
      { name: data.name, lat: data.lat, lon: data.lon },
      {
        showOnGlobe(kind, lat, lon) {
          handlers.onLiveFocus?.();
          handlers.onOverlay?.(NEARBY_OVERLAY[kind]);
          handlers.onFlyView?.(lat, lon, 0.34);
        },
      }
    );
  });
}

function closeSearchedPlace(): void {
  if (!placeCardOn) return;
  placeCardOn = false;
  void import("../place/placeCardController").then((card) => {
    card.closePlaceCard();
  });
}

/** A place or map search should not leave the extremes card on screen. */
async function closeOpenExtremes(): Promise<void> {
  if (!document.body.classList.contains("extremes-open")) return;
  const { closeExtremes } = await import("../extremes/boot");
  closeExtremes();
}

function keepsExtremesOpen(data: SearchAction): boolean {
  if (data.type === "extremes") return true;
  return data.type === "chrome" && data.control === "extremes";
}

/** A real search should not leave the Guess Where card on screen. */
async function closeOpenGuessWhere(): Promise<void> {
  if (
    document.getElementById("app")?.classList.contains("is-guess-where") !==
    true
  ) {
    return;
  }
  const { closeGuessWhere } = await import("../guessWhere/boot");
  closeGuessWhere();
}

function keepsGuessWhereOpen(data: SearchAction): boolean {
  return data.type === "chrome" && data.control === "guess";
}

function isStormSearch(data: SearchAction): boolean {
  return data.type === "overlay" && data.focus === "storm";
}

function dismissStormCard(handlers: SearchHandlers): void {
  if (!stormCardOn) return;
  stormCardOn = false;
  handlers.onStormNote?.(null);
  void import("./stormSearchCard").then((mod) => mod.hideStormSearchCard());
}

/** Mount the search field and return a way to focus it from a shortcut. */
export function mountSearch(
  container: HTMLElement,
  announce: (message: string) => void,
  handlers: SearchHandlers
): { focus(): void } {
  let previewToken = 0;
  let previewAbort: AbortController | undefined;
  const box = new SearchBox(
    container,
    [recentSearchProvider(handlers.recent), ...searchProviders(handlers.layer)],
    (hit) => {
      handlers.onRemember(hit);
      applyHit(hit, handlers, announce);
    },
    announce,
    (hit) => {
      previewAbort?.abort();
      previewAbort = undefined;
      const token = ++previewToken;
      if (!hit || hit.data.type !== "place") {
        cancelCityWarm();
        return;
      }
      const { geometry, lat, lon } = hit.data;
      if (cityLikePlace(hit.data.boundingBox)) {
        warmCityPhoto(lat, lon, {
          phone: window.innerWidth <= 540,
          highlight: true,
        });
      }
      // Points have no area to sample. Leave the subtitle; do not invent one.
      if (
        !geometry ||
        (geometry.type !== "Polygon" && geometry.type !== "MultiPolygon")
      ) {
        return;
      }
      const abort = new AbortController();
      previewAbort = abort;
      const hitId = hit.id;
      // The sampler stays in the place chunk. The app owns that import so a
      // failed fetch is reused instead of requested again from here.
      void Promise.resolve(
        handlers.previewChange?.(geometry, lat, lon, abort.signal) ?? null
      )
        .then((preview) => {
          if (!preview || token !== previewToken || abort.signal.aborted)
            return;
          box.showChangePreview(hitId, preview);
        })
        .catch((error: unknown) => {
          if (token !== previewToken) return;
          console.warn("RoamingEye: change preview failed", error);
        });
    }
  );
  restoreSharedCompare(handlers);
  return { focus: () => box.focus() };
}

/** A shared link with a place-vs-place query opens that card on the hash month. */
function restoreSharedCompare(handlers: SearchHandlers): void {
  const params = new URLSearchParams(location.hash.replace(/^#/, ""));
  if (params.get("story")) return;
  const query = params.get("q");
  if (!query) return;
  if (isComparePlacesTrigger(query)) {
    handlers.onComparePlaces({ placeA: null, placeB: null, query });
    return;
  }
  const everyday = parseEverydayPlaces(query);
  if (everyday) {
    handlers.onComparePlaces({
      placeA: everyday.placeA,
      placeB: everyday.placeB,
      query,
    });
    return;
  }
  const parsed = parsePlaceCompare(query, handlers.layer?.());
  if (!parsed) return;
  const t = params.get("t")?.match(/^(\d{4})-(\d{2})$/);
  const month = t ? Number(t[2]) : 0;
  const lockedMonth =
    t && month >= 1 && month <= 12 ? { year: Number(t[1]), month } : null;
  handlers.onPlaceCompare({
    placeA: parsed.placeA,
    placeB: parsed.placeB,
    layerId: parsed.layer,
    year: parsed.requested.year,
    month: parsed.requested.month,
    defaultMonth: parsed.defaultMonth,
    query,
    lockedMonth,
  });
}

function applyHit(
  hit: SearchHit,
  handlers: SearchHandlers,
  announce?: (message: string) => void
): void {
  handlers.onSearch?.();
  void performSearchAction(hit.data, handlers, announce);
}

/** Run one command the search box already understands. False when it could not. */
export async function performSearchAction(
  data: SearchAction,
  handlers: SearchHandlers,
  announce?: (message: string) => void
): Promise<boolean> {
  const generation = ++topicGeneration;
  if (!isStormSearch(data)) dismissStormCard(handlers);
  if (data.type !== "answer") handlers.onClearAnswer?.();
  if (data.type !== "place") closeSearchedPlace();
  if (!keepsExtremesOpen(data)) await closeOpenExtremes();
  if (!keepsGuessWhereOpen(data)) await closeOpenGuessWhere();
  if (data.type !== "compare-places") {
    void import("./comparePlacesBridge").then((bridge) => {
      bridge.dismissComparePlaces();
    });
  }
  switch (data.type) {
    case "place":
      if (cityLikePlace(data.boundingBox)) {
        warmCityPhoto(data.lat, data.lon, {
          phone: window.innerWidth <= 540,
        });
      }
      if (data.tilt3d) handlers.onTilt3d?.();
      if (data.subtitle === "Country") {
        closeSearchedPlace();
        void import("./discoverFeatures").then(async ({ ensureCountries }) => {
          await ensureCountries();
          const { openCountryByName } =
            await import("../features/countries/boot");
          const opened = await openCountryByName(data.name);
          if (!opened) openSearchedPlace(data, handlers);
        });
      } else {
        openSearchedPlace(data, handlers);
      }
      handlers.onPlace({
        name: data.name,
        displayName: data.subtitle,
        lat: data.lat,
        lon: data.lon,
        type: "",
        category: "",
        boundingBox: data.boundingBox,
        geometry: data.geometry,
      });
      return true;
    case "layer": {
      if (!isLayerId(data.layerId)) return false;
      handlers.onLayer(data.layerId);
      const year = data.year;
      const month = data.month;
      const dated = typeof year === "number" && typeof month === "number";
      if (dated) handlers.onMonth(year, month);
      if (data.flyQuery) {
        if (dated) handlers.onHoldMonth?.({ year, month });
        const flew = await runFlyQuery(data.flyQuery, false, handlers);
        if (!flew) handlers.onHoldMonth?.(null);
        return flew;
      }
      if (topicFlyAction(data)) await flyTopic(data, handlers, generation);
      return true;
    }
    case "month":
      handlers.onMonth(data.year, data.month);
      return true;
    case "story":
      handlers.onStory(data.storyId);
      return true;
    case "hotspot":
      handlers.onHotspot(data);
      return true;
    case "event":
      handlers.onEvent(data.eventId);
      return true;
    case "satellite":
      if (!handlers.onSatellite) return false;
      handlers.onLiveFocus?.();
      handlers.onSatellite(data.noradId, data.name);
      return true;
    case "then-now":
      handlers.onThenNow({
        place: data.place,
        layerId: data.layerId,
        earlierYear: data.earlierYear,
        earlierMonth: data.earlierMonth,
        laterYear: data.laterYear,
        laterMonth: data.laterMonth,
      });
      return true;
    case "then-now-picker":
      if (!handlers.onThenNowPicker) return false;
      handlers.onThenNowPicker();
      return true;
    case "extremes":
      if (!handlers.onExtremes) return false;
      handlers.onExtremes(data.extremeId);
      return true;
    case "then-now-preset":
      if (!handlers.onThenNowPreset) return false;
      handlers.onThenNowPreset(data.presetId);
      return true;
    case "place-compare":
      handlers.onPlaceCompare({
        placeA: data.placeA,
        placeB: data.placeB,
        layerId: data.layerId,
        year: data.year,
        month: data.month,
        defaultMonth: data.defaultMonth,
        query: data.query,
      });
      return true;
    case "compare-places":
      handlers.onComparePlaces({
        placeA: data.placeA,
        placeB: data.placeB,
        query: data.query,
      });
      return true;
    case "look":
      if (!isLookId(data.lookId)) return false;
      handlers.onLook?.(data.lookId);
      return true;
    case "finish":
      handlers.onFinish?.(data.on);
      return true;
    case "overlay": {
      const focus = LIVE_FOCUS_OVERLAYS.has(data.overlayId);
      // Storms keep the map that is already up. The satellite photo's
      // glare note was the first thing a hurricane search said.
      if (focus && data.focus !== "storm") handlers.onLiveFocus?.();
      handlers.onOverlay?.(data.overlayId);
      if (data.flyQuery) {
        if (focus) handlers.onLiveFrame?.(true);
        const flew = await runFlyQuery(data.flyQuery, false, handlers);
        if (!flew) handlers.onLiveFrame?.(false);
        return flew;
      }
      if (topicFlyAction(data)) await flyTopic(data, handlers, generation);
      return true;
    }
    case "night":
      handlers.onLiveFocus?.();
      await flyTopic(data, handlers, generation);
      return true;
    case "where-to-go":
      await import("./discoverFeatures").then(({ ensureWhereToGo }) =>
        ensureWhereToGo()
      );
      window.dispatchEvent(
        new CustomEvent("roamingeye-where-to-go", {
          detail: { month: data.month, mood: data.mood },
        })
      );
      return true;
    case "day-night":
      if (!handlers.onDayNight) return false;
      handlers.onDayNight();
      return true;
    case "tilt":
      handlers.onTilt?.();
      return true;
    case "fly-query":
      return runFlyQuery(data.query, data.tilt3d === true, handlers);
    case "orbit":
      if (!data.query) {
        handlers.onOrbit?.();
        return true;
      }
      return runOrbitQuery(data.query, handlers, announce);
    case "cinema":
      if (!handlers.onCinema) return false;
      handlers.onCinema();
      return true;
    case "answer":
      if (!handlers.onAnswer) return false;
      handlers.onAnswer(data.question);
      return true;
    case "world-clocks":
      if (!handlers.onWorldClocks) return false;
      handlers.onWorldClocks(data.city);
      return true;
    case "measure": {
      const { startMeasureSearch } = await import("../measure/boot");
      return startMeasureSearch(data.from, data.to);
    }
    case "chrome": {
      const { openDiscoverControl } = await import("./discoverBoot");
      await openDiscoverControl(data.control);
      return true;
    }
  }
}

export interface ActionUrlHost {
  tiltTo(degrees: number): void;
  /** Resolves when the camera has landed, or immediately when it is still. */
  whenFlightDone(): Promise<void>;
  toast(message: string): void;
}

/**
 * Run a `#do=` list after load, through the same handlers as the command bar.
 * A share link with no `do` field does nothing. One toast covers every skip.
 */
export async function runHashActions(
  hash: string,
  handlers: SearchHandlers,
  host: ActionUrlHost
): Promise<void> {
  const steps = parseActionHash(hash);
  if (!steps || steps.length === 0) return;
  const skipped: string[] = [];
  for (const step of steps) {
    const message = await runOneStep(step, handlers, host);
    if (message) skipped.push(message);
  }
  const note = actionNote(skipped);
  if (note) host.toast(note);
}

async function runOneStep(
  step: ActionStep,
  handlers: SearchHandlers,
  host: ActionUrlHost
): Promise<string | null> {
  if (!step.ok) return step.message;
  if (step.verb === "tilt") {
    host.tiltTo(step.degrees);
    return null;
  }
  if (step.verb === "time") {
    handlers.onMonth(step.year, step.month);
    return null;
  }
  const ok = await performSearchAction(step.action, handlers);
  if (!ok) {
    return step.verb === "fly" || step.verb === "orbit"
      ? "Couldn't find that place."
      : "Couldn't do that step.";
  }
  if (stepMovesCamera(step)) await host.whenFlightDone();
  return null;
}

function topicFlyAction(data: SearchAction): boolean {
  if (data.type === "night") return true;
  if (data.type !== "overlay" && data.type !== "layer") return false;
  if ("flyQuery" in data && data.flyQuery) return false;
  return data.focus !== undefined || data.view !== undefined;
}

async function flyTopic(
  data: SearchAction,
  handlers: SearchHandlers,
  generation: number
): Promise<void> {
  const { resolveTopicView } = await import("../lib/search/topicFocus");
  const arrival = await resolveTopicView(data, new Date());
  if (generation !== topicGeneration || !arrival) return;
  if (arrival.card) {
    stormCardOn = true;
    handlers.onLiveFocus?.();
    handlers.onStormNote?.(arrival.card.note);
    const { showStormSearchCard } = await import("./stormSearchCard");
    if (generation !== topicGeneration) return;
    showStormSearchCard(arrival.card);
  }
  handlers.onFlyView?.(arrival.lat, arrival.lon, arrival.distance);
}

function isLayerId(id: string): id is LayerId {
  return Object.prototype.hasOwnProperty.call(LAYERS, id);
}

function placeFromFrame(
  frame: NonNullable<ReturnType<typeof cityFrameForQuery>>
): GeoResult {
  return {
    name: frame.name,
    displayName: frame.name,
    lat: frame.lat,
    lon: frame.lon,
    type: "city",
    category: "place",
    boundingBox: [frame.south, frame.north, frame.west, frame.east],
    geometry: null,
  };
}

async function lookupPlace(
  query: string
): Promise<
  { kind: "hit"; hit: SearchHit } | { kind: "geo"; place: GeoResult } | null
> {
  const catalog = await loadPlaceCatalog();
  const lists = [
    [catalog.cities, "Cities"],
    [catalog.volcanoes, "Volcanoes"],
    [catalog.countries, "Countries"],
    [catalog.states, "States"],
  ] as const;
  let best: SearchHit | null = null;
  for (const [records, group] of lists) {
    const hits = matchPlaces(records, query, group, 1);
    const top = hits[0];
    if (top && (!best || top.score > best.score)) best = top;
  }
  if (best && best.score >= 400) return { kind: "hit", hit: best };
  try {
    const results = await geocode(query);
    const place = results[0];
    if (!place) return null;
    return { kind: "geo", place };
  } catch (err) {
    console.warn("RoamingEye: fly-to command failed", err);
    return null;
  }
}

async function runFlyQuery(
  query: string,
  tilt3d: boolean,
  handlers: SearchHandlers
): Promise<boolean> {
  const frame = cityFrameForQuery(query);
  if (frame) {
    if (tilt3d) handlers.onTilt3d?.();
    handlers.onPlace(placeFromFrame(frame));
    return true;
  }
  const found = await lookupPlace(query);
  if (!found) return false;
  if (tilt3d) handlers.onTilt3d?.();
  if (found.kind === "hit")
    return performSearchAction(found.hit.data, handlers);
  handlers.onPlace(found.place);
  return true;
}

async function runOrbitQuery(
  query: string,
  handlers: SearchHandlers,
  announce?: (message: string) => void
): Promise<boolean> {
  const frame = cityFrameForQuery(query);
  if (frame) {
    handlers.onArmOrbit?.();
    handlers.onPlace(placeFromFrame(frame));
    return true;
  }
  const found = await lookupPlace(query);
  if (!found) {
    announce?.(`Couldn't find ${query}.`);
    return false;
  }
  if (found.kind === "hit" && found.hit.data.type !== "place") return false;
  handlers.onArmOrbit?.();
  if (found.kind === "hit")
    return performSearchAction(found.hit.data, handlers);
  handlers.onPlace(found.place);
  return true;
}
