import { pickFire } from "../explore/pick";
import type { Earthquake } from "../lib/earthquakes";
import type { FireDetection, FirePerimeter } from "../live/fires/types";
import type { Wonder } from "./deck";

export interface LiveFireLoad {
  detections: readonly FireDetection[];
  perimeters: readonly FirePerimeter[];
}

export interface LiveShowcaseLoaders {
  loadFires: () => Promise<LiveFireLoad>;
  loadQuakes: () => Promise<readonly Earthquake[]>;
}

let cachedLive: Wonder[] = [];

export function liveShowcaseSpots(): readonly Wonder[] {
  return cachedLive;
}

export function liveShowcaseById(id: string): Wonder | undefined {
  return cachedLive.find((spot) => spot.id === id);
}

/** Test hook. Production rebuilds this list when Surprise me opens. */
export function setLiveShowcaseForTest(spots: readonly Wonder[]): void {
  cachedLive = [...spots];
}

function fireSpot(lat: number, lon: number, name: string | null): Wonder {
  return {
    id: "live-fires",
    name: name?.trim() ? name.trim() : "Fires burning now",
    region: "Live Earth",
    blurb: "Hot spots mark fires burning on the ground right now.",
    lat,
    lon,
    distance: 1.74,
    pitch: 20,
    heading: 0,
    layer: "photo",
    overlays: ["fires"],
  };
}

function quakeSpot(quake: Earthquake): Wonder {
  return {
    id: "live-quakes",
    name: "Recent earthquakes",
    region: quake.place?.trim() ? quake.place.trim() : "Live Earth",
    blurb: "Marks show earthquakes from the last month.",
    lat: quake.lat,
    lon: quake.lon,
    distance: 1.62,
    pitch: 18,
    heading: 0,
    layer: "photo",
    overlays: ["quakes"],
  };
}

function strongestQuake(quakes: readonly Earthquake[]): Earthquake | undefined {
  let best: Earthquake | undefined;
  for (const quake of quakes) {
    if (!Number.isFinite(quake.lat) || !Number.isFinite(quake.lon)) continue;
    if (!Number.isFinite(quake.magnitude)) continue;
    if (!best || quake.magnitude > best.magnitude) best = quake;
  }
  return best;
}

async function defaultLoaders(): Promise<LiveShowcaseLoaders> {
  const [{ loadActiveFires }, { loadEarthquakeFeed, parseEarthquakeFeed }] =
    await Promise.all([
      import("../live/fires/load"),
      import("../lib/earthquakes"),
    ]);
  return {
    loadFires: () => loadActiveFires(),
    loadQuakes: async () => parseEarthquakeFeed(await loadEarthquakeFeed()),
  };
}

/**
 * Live fire and earthquake spots, only when the feeds actually have data.
 * A failed load leaves that spot out of the reel.
 */
export async function loadLiveShowcase(
  loaders?: LiveShowcaseLoaders
): Promise<Wonder[]> {
  const source = loaders ?? (await defaultLoaders());
  const spots: Wonder[] = [];
  try {
    const fires = await source.loadFires();
    const pick = pickFire(
      fires.detections.map((fire) => ({ lat: fire.lat, lon: fire.lon })),
      fires.perimeters.map((fire) => ({
        name: fire.name,
        lat: fire.lat,
        lon: fire.lon,
        acres: fire.acres,
      }))
    );
    if (pick) spots.push(fireSpot(pick.lat, pick.lon, pick.name));
  } catch {
    // A quiet or failed fire feed should not block the rest of the reel.
  }
  try {
    const quake = strongestQuake(await source.loadQuakes());
    if (quake) spots.push(quakeSpot(quake));
  } catch {
    // Same for earthquakes: skip the live spot and keep the curated views.
  }
  cachedLive = spots;
  return spots;
}
