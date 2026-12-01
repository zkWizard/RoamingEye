import { geocode, type GeoResult } from "../lib/geocoding";
import type { GeoGeometry } from "../lib/geojson";
import type { PlaceComparePick, ThenNowPick } from "../lib/openComparisons";
import { parsePlaceCompare } from "../lib/thenNow";
import type { LookId } from "../fx/looks";
import { isLookId } from "../fx/looks";
import { cityFrameForQuery } from "../lib/search/cityFrames";
import { loadPlaceCatalog, matchPlaces } from "../lib/search/catalog";
import { recentSearchProvider } from "../lib/search/recent";
import type { SearchHit } from "../lib/search/provider";
import { searchProviders } from "../lib/search/providers";
import type { RecentSearch } from "../lib/sessionState";
import { LAYERS, type LayerId } from "../lib/timeline";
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
  onPlaceCompare: (pick: PlaceComparePick) => void;
  /** A chosen hit, before the branch that flies or opens it. */
  onSearch?: () => void;
  /** The layer on the globe, so "Houston vs Austin" keeps the map the user is on. */
  layer?: () => LayerId;
  onLook?: (lookId: LookId) => void;
  onOverlay?: (overlayId: string) => void;
  onTilt?: () => void;
  /** "go to X in 3D": pitch the view on, without toggling an existing tilt off. */
  onTilt3d?: () => void;
  /** Circle the place already in view. */
  onOrbit?: () => void;
  /** The next fly-to should circle that place once the camera arrives. */
  onArmOrbit?: () => void;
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
      if (!hit || hit.data.type !== "place") return;
      const { geometry, lat, lon } = hit.data;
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
  const data = hit.data;
  switch (data.type) {
    case "place":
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
      return;
    case "layer":
      if (isLayerId(data.layerId)) handlers.onLayer(data.layerId);
      return;
    case "month":
      handlers.onMonth(data.year, data.month);
      return;
    case "story":
      handlers.onStory(data.storyId);
      return;
    case "hotspot":
      handlers.onHotspot(data);
      return;
    case "event":
      handlers.onEvent(data.eventId);
      return;
    case "satellite":
      handlers.onSatellite?.(data.noradId, data.name);
      return;
    case "then-now":
      handlers.onThenNow({
        place: data.place,
        layerId: data.layerId,
        earlierYear: data.earlierYear,
        earlierMonth: data.earlierMonth,
        laterYear: data.laterYear,
        laterMonth: data.laterMonth,
      });
      return;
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
      return;
    case "look":
      if (isLookId(data.lookId)) handlers.onLook?.(data.lookId);
      return;
    case "overlay":
      handlers.onOverlay?.(data.overlayId);
      if (data.flyQuery) void runFlyQuery(data.flyQuery, false, handlers);
      return;
    case "tilt":
      handlers.onTilt?.();
      return;
    case "fly-query":
      void runFlyQuery(data.query, data.tilt3d === true, handlers);
      return;
    case "orbit":
      if (!data.query) {
        handlers.onOrbit?.();
        return;
      }
      void runOrbitQuery(data.query, handlers, announce ?? (() => undefined));
      return;
  }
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
): Promise<void> {
  const frame = cityFrameForQuery(query);
  if (frame) {
    if (tilt3d) handlers.onTilt3d?.();
    handlers.onPlace(placeFromFrame(frame));
    return;
  }
  const found = await lookupPlace(query);
  if (!found) return;
  if (tilt3d) handlers.onTilt3d?.();
  if (found.kind === "hit") applyHit(found.hit, handlers);
  else handlers.onPlace(found.place);
}

async function runOrbitQuery(
  query: string,
  handlers: SearchHandlers,
  announce: (message: string) => void
): Promise<void> {
  const frame = cityFrameForQuery(query);
  if (frame) {
    handlers.onArmOrbit?.();
    handlers.onPlace(placeFromFrame(frame));
    return;
  }
  const found = await lookupPlace(query);
  if (!found) {
    announce(`Couldn't find ${query}.`);
    return;
  }
  if (found.kind === "hit" && found.hit.data.type !== "place") return;
  handlers.onArmOrbit?.();
  if (found.kind === "hit") applyHit(found.hit, handlers);
  else handlers.onPlace(found.place);
}
