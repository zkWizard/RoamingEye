import type { SearchAction } from "./provider";
import {
  fireShowcase,
  HURRICANE_BASIN,
  nightSideView,
  snowShowcase,
  strongestStormView,
  type StormPoint,
  type TopicView,
} from "./topicFly";

const STORM_WAIT_MS = 2500;

/**
 * Turn a topic the search box already chose into a camera target.
 * Storms use the same hurricane feed as the live layer. Anything else
 * is decided from the calendar, with no network.
 */
export async function resolveTopicView(
  action: SearchAction,
  now: Date,
  loadStorms: () => Promise<readonly StormPoint[]> = loadLiveStorms
): Promise<TopicView | null> {
  if (action.type === "night") return nightSideView(now);
  if (action.type === "layer" && action.focus === "snow") {
    return snowShowcase(now.getUTCMonth());
  }
  if (action.type === "overlay" && action.focus === "fires") {
    return fireShowcase(now.getUTCMonth());
  }
  if (action.type === "overlay" && action.focus === "storm") {
    return stormView(action.view ?? HURRICANE_BASIN, loadStorms);
  }
  if (
    (action.type === "overlay" || action.type === "layer") &&
    action.view
  ) {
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

async function stormView(
  fallback: TopicView,
  loadStorms: () => Promise<readonly StormPoint[]>
): Promise<TopicView> {
  try {
    const storms = await Promise.race([
      loadStorms(),
      wait(STORM_WAIT_MS).then(() => [] as readonly StormPoint[]),
    ]);
    return strongestStormView(storms) ?? fallback;
  } catch (error) {
    console.warn("RoamingEye: storm search failed", error);
    return fallback;
  }
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function loadLiveStorms(): Promise<StormPoint[]> {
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
  }));
}
