import type { CycloneStorm } from "../../live/cyclones/types";
import type { SearchAction } from "./provider";
import {
  stormSearchCopy,
  STORM_SEARCH_NOTE,
  type NamedPlace,
  type StormSearchCopy,
} from "./stormBrief";
import {
  fireShowcase,
  nightSideView,
  snowShowcase,
  stormSearchView,
  type StormPoint,
  type TopicView,
} from "./topicFly";
import { HURRICANE_BASIN } from "./questions";

export interface TopicArrival extends TopicView {
  card?: StormSearchCopy;
}

const STORM_WAIT_MS = 2500;

/**
 * Turn a topic the search box already chose into a camera target.
 * Storms use the same hurricane feed as the live layer. Anything else
 * is decided from the calendar, with no network.
 */
export async function resolveTopicView(
  action: SearchAction,
  now: Date,
  loadStorms: () => Promise<readonly LiveStorm[]> = loadLiveStorms,
  loadPlaces: () => Promise<readonly NamedPlace[]> = loadCities
): Promise<TopicArrival | null> {
  if (action.type === "night") return nightSideView(now);
  if (action.type === "layer" && action.focus === "snow") {
    return snowShowcase(now.getUTCMonth());
  }
  if (action.type === "overlay" && action.focus === "fires") {
    return fireShowcase(now.getUTCMonth());
  }
  if (action.type === "overlay" && action.focus === "storm") {
    return stormArrival(action.view ?? HURRICANE_BASIN, loadStorms, loadPlaces);
  }
  if ((action.type === "overlay" || action.type === "layer") && action.view) {
    return action.view;
  }
  return null;
}

export function wantsTopicFly(action: SearchAction): boolean {
  if (action.type === "night") return true;
  if (action.type !== "overlay" && action.type !== "layer") return false;
  if ("flyQuery" in action && action.flyQuery) return false;
  return action.focus !== undefined || action.view !== undefined;
}

interface LiveStorm extends StormPoint {
  classification: string;
  movementDirDeg: number | null;
  movementSpeedMph: number | null;
}

async function stormArrival(
  fallback: TopicView,
  loadStorms: () => Promise<readonly LiveStorm[]>,
  loadPlaces: () => Promise<readonly NamedPlace[]>
): Promise<TopicArrival> {
  try {
    const [storms, places] = await Promise.all([
      Promise.race([
        loadStorms(),
        wait(STORM_WAIT_MS).then(() => [] as readonly LiveStorm[]),
      ]),
      loadPlaces().catch(() => [] as NamedPlace[]),
    ]);
    const framed = stormSearchView(withNearestLand(storms, places));
    if (!framed) {
      return {
        ...fallback,
        card: {
          title: "Storms",
          note: STORM_SEARCH_NOTE,
          lines: ["No hurricane is on the ocean right now."],
        },
      };
    }
    const lead =
      storms.find((storm) => storm.name === framed.names[0]) ?? storms[0];
    if (!lead) return { ...framed.view };
    return {
      ...framed.view,
      card: stormSearchCopy(
        {
          name: lead.name,
          lat: lead.lat,
          lon: lead.lon,
          intensityKnots: lead.intensityKnots,
          classification: lead.classification,
          movementDirDeg: lead.movementDirDeg,
          movementSpeedMph: lead.movementSpeedMph,
        },
        framed.names,
        places
      ),
    };
  } catch (error) {
    console.warn("RoamingEye: storm search failed", error);
    return {
      ...fallback,
      card: {
        title: "Storms",
        note: STORM_SEARCH_NOTE,
        lines: ["No hurricane is on the ocean right now."],
      },
    };
  }
}

/** Pull the nearest city into the frame when it is close enough to matter. */
function withNearestLand(
  storms: readonly LiveStorm[],
  places: readonly NamedPlace[]
): LiveStorm[] {
  if (storms.length === 0 || places.length === 0) return [...storms];
  const lead = storms.reduce((best, storm) =>
    (storm.intensityKnots ?? -1) > (best.intensityKnots ?? -1) ? storm : best
  );
  let nearest: NamedPlace | null = null;
  let gap = Infinity;
  for (const place of places) {
    const apart = separationDeg(lead.lat, lead.lon, place.lat, place.lon);
    if (apart < gap) {
      nearest = place;
      gap = apart;
    }
  }
  if (!nearest || gap > 16) return [...storms];
  const land = { lat: nearest.lat, lon: nearest.lon };
  return storms.map((storm) =>
    storm === lead
      ? { ...storm, samples: [...(storm.samples ?? []), land] }
      : storm
  );
}

function separationDeg(
  latA: number,
  lonA: number,
  latB: number,
  lonB: number
): number {
  const p1 = (latA * Math.PI) / 180;
  const p2 = (latB * Math.PI) / 180;
  const dLat = ((latB - latA) * Math.PI) / 180;
  const dLon = ((lonB - lonA) * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(p1) * Math.cos(p2) * Math.sin(dLon / 2) ** 2;
  return (2 * Math.asin(Math.min(1, Math.sqrt(h))) * 180) / Math.PI;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function samplesOf(storm: CycloneStorm): { lat: number; lon: number }[] {
  const out: { lat: number; lon: number }[] = [];
  for (const pair of storm.track?.coordinates ?? []) {
    const lon = pair[0];
    const lat = pair[1];
    if (lat === undefined || lon === undefined) continue;
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    out.push({ lat, lon });
  }
  for (const pair of storm.cone?.coordinates[0] ?? []) {
    const lon = pair[0];
    const lat = pair[1];
    if (lat === undefined || lon === undefined) continue;
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    out.push({ lat, lon });
  }
  return out;
}

async function loadLiveStorms(): Promise<LiveStorm[]> {
  const [{ loadCycloneBundle }, { cyclonesDataUrl }] = await Promise.all([
    import("../../live/cyclones/fallback"),
    import("../../live/cyclones/parse"),
  ]);
  const bundle = await loadCycloneBundle(cyclonesDataUrl());
  return bundle.storms.map((storm) => ({
    name: storm.name,
    lat: storm.lat,
    lon: storm.lon,
    intensityKnots: storm.intensityKnots,
    classification: storm.classification,
    movementDirDeg: storm.movementDirDeg,
    movementSpeedMph: storm.movementSpeedMph,
    samples: samplesOf(storm),
  }));
}

async function loadCities(): Promise<NamedPlace[]> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/cities.json`);
  if (!response.ok) return [];
  const data: unknown = await response.json();
  if (!Array.isArray(data)) return [];
  const places: NamedPlace[] = [];
  for (const row of data) {
    if (!row || typeof row !== "object") continue;
    const record = row as Record<string, unknown>;
    if (typeof record.name !== "string") continue;
    if (typeof record.lat !== "number" || typeof record.lon !== "number")
      continue;
    places.push({ name: record.name, lat: record.lat, lon: record.lon });
  }
  return places;
}
