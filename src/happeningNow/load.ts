/**
 * Pull the live feeds the globe already uses, then name each place.
 * A feed that fails is marked unavailable. A feed that answers with
 * nothing is quiet. No sample events are filled in.
 */

import { placeOver } from "../ask/place";
import { classificationLabel, cyclonesDataUrl } from "../live/cyclones/parse";
import type { CycloneStorm } from "../live/cyclones/types";
import type { FireDetection, FirePerimeter } from "../live/fires/types";
import { ISS_NORAD_ID } from "../lib/search/satellites";
import {
  buildPulseSnapshot,
  fireFeed,
  fireSeedsFromLoad,
  quakeFeed,
  stationFeed,
  stormFeed,
  volcanoFeed,
  type FireSeed,
  type NamedPlace,
  type PulseSnapshot,
  type QuakeSeed,
  type StationSeed,
  type StormSeed,
} from "./aggregate";
import {
  activeVolcanoes,
  EONET_VOLCANOES_URL,
  parseEonetVolcanoes,
  type VolcanoSeed,
} from "./volcanoes";

export interface PulseLoaders {
  now?: () => number;
  loadQuakes?: () => Promise<QuakeSeed[]>;
  loadStorms?: () => Promise<StormSeed[]>;
  loadFires?: () => Promise<FireSeed[]>;
  loadVolcanoes?: () => Promise<VolcanoSeed[]>;
  loadStation?: () => Promise<StationSeed | null>;
  nameAt?: (lat: number, lon: number) => NamedPlace;
}

async function defaultNameAt(): Promise<
  (lat: number, lon: number) => NamedPlace
> {
  try {
    const [{ loadCountryIndex }] = await Promise.all([
      import("../lib/countryIndex"),
    ]);
    const index = await loadCountryIndex();
    return (lat, lon) => ({
      place: placeOver(lat, lon, (la, lo) => index.lookup(la, lo)),
      onLand: index.lookup(lat, lon) !== null,
    });
  } catch (err) {
    console.warn("RoamingEye: happening now places failed", err);
    const { oceanAt } = await import("../ask/ocean");
    return (lat, lon) => ({ place: oceanAt(lat, lon), onLand: false });
  }
}

async function defaultQuakes(): Promise<QuakeSeed[]> {
  const { loadEarthquakeFeed, parseEarthquakeFeed } =
    await import("../lib/earthquakes");
  const body = await loadEarthquakeFeed();
  return parseEarthquakeFeed(body).map((event) => ({
    lat: event.lat,
    lon: event.lon,
    magnitude: event.magnitude,
    time: event.time,
    place: event.place,
  }));
}

async function defaultStorms(
  nameAt: (lat: number, lon: number) => NamedPlace
): Promise<StormSeed[]> {
  const { loadCycloneBundle } = await import("../live/cyclones/fallback");
  const bundle = await loadCycloneBundle(cyclonesDataUrl());
  return bundle.storms
    .filter((storm: CycloneStorm) => Number.isFinite(storm.lat))
    .map((storm: CycloneStorm) => ({
      id: storm.id,
      name: storm.name,
      kind: classificationLabel(storm.classification),
      lat: storm.lat,
      lon: storm.lon,
      place: nameAt(storm.lat, storm.lon),
    }));
}

async function defaultFires(
  nameAt: (lat: number, lon: number) => NamedPlace
): Promise<FireSeed[]> {
  const { loadActiveFires } = await import("../live/fires/load");
  const loaded = await loadActiveFires();
  return fireSeedsFromLoad({
    detections: loaded.detections.map((point: FireDetection) => ({
      lat: point.lat,
      lon: point.lon,
    })),
    perimeters: loaded.perimeters.map((fire: FirePerimeter) => ({
      id: fire.id,
      name: fire.name,
      lat: fire.lat,
      lon: fire.lon,
      acres: fire.acres,
    })),
    nameAt: (lat, lon) => nameAt(lat, lon).place,
  });
}

/**
 * NASA EONET answers JSON with an rss+xml content type, so the shared
 * JSON helper would reject a good body. Read the text and parse it here.
 */
async function defaultVolcanoes(now: number): Promise<VolcanoSeed[]> {
  const { fetchWithRetry } = await import("../lib/net");
  const response = await fetchWithRetry(EONET_VOLCANOES_URL);
  const body: unknown = JSON.parse(await response.text());
  return activeVolcanoes(parseEonetVolcanoes(body), now);
}

const STATION_EPOCH_MAX_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Live station elements only. A weeks-old bundled snapshot would put
 * the station over the wrong ocean, so a stale copy counts as unavailable.
 */
async function defaultStation(
  nameAt: (lat: number, lon: number) => NamedPlace,
  now: number
): Promise<StationSeed | null> {
  const { fetchJson } = await import("../lib/net");
  const { parseGpList } = await import("../live/satellites/elements");
  const { celestrakGroupUrl } = await import("../live/satellites/groups");
  const { cacheFresh, loadGroup } = await import("../live/satellites/cache");
  const { openGroupStore } = await import("../live/satellites/idb");
  const { propagateRecord } = await import("../live/satellites/propagate");

  const store = await openGroupStore();
  let records;
  try {
    records = await loadGroup("stations", {
      now: () => now,
      store,
      fetchRecords: async (group) =>
        parseGpList(await fetchJson(celestrakGroupUrl(group))),
    });
  } catch (err) {
    const cached = await store.read("stations");
    if (!cached || !cacheFresh(cached.fetchedAt, now)) throw err;
    records = cached.records;
  }
  const iss = records.find((record) => record.NORAD_CAT_ID === ISS_NORAD_ID);
  if (!iss) return null;
  const epoch = Date.parse(iss.EPOCH);
  if (!Number.isFinite(epoch) || now - epoch > STATION_EPOCH_MAX_MS) {
    throw new Error("Space station elements are too old");
  }
  const state = propagateRecord(iss, now);
  if (!state) return null;
  return {
    lat: state.lat,
    lon: state.lon,
    place: nameAt(state.lat, state.lon).place,
  };
}

async function settle<T>(
  work: () => Promise<T>
): Promise<{ ok: true; value: T } | { ok: false }> {
  try {
    return { ok: true, value: await work() };
  } catch (err) {
    console.warn("RoamingEye: happening now feed failed", err);
    return { ok: false };
  }
}

/** One snapshot from every live feed. Tests pass their own loaders. */
export async function loadPulseSnapshot(
  loaders: PulseLoaders = {}
): Promise<PulseSnapshot> {
  const now = loaders.now?.() ?? Date.now();
  const namer = loaders.nameAt
    ? async () => loaders.nameAt as (lat: number, lon: number) => NamedPlace
    : defaultNameAt;
  const nameAt = await namer();

  const [quakes, storms, fires, volcanoes, station] = await Promise.all([
    settle(() => (loaders.loadQuakes ?? defaultQuakes)()),
    settle(() =>
      loaders.loadStorms ? loaders.loadStorms() : defaultStorms(nameAt)
    ),
    settle(() =>
      loaders.loadFires ? loaders.loadFires() : defaultFires(nameAt)
    ),
    settle(() =>
      loaders.loadVolcanoes ? loaders.loadVolcanoes() : defaultVolcanoes(now)
    ),
    settle(() =>
      loaders.loadStation ? loaders.loadStation() : defaultStation(nameAt, now)
    ),
  ]);

  return buildPulseSnapshot(
    [
      quakeFeed(
        quakes.ok ? quakes.value : null,
        now,
        (lat, lon) => nameAt(lat, lon).place
      ),
      stormFeed(storms.ok ? storms.value : null),
      fireFeed(fires.ok ? fires.value : null),
      volcanoFeed(volcanoes.ok ? volcanoes.value : null, now),
      stationFeed(station.ok ? station.value : undefined),
    ],
    now
  );
}
