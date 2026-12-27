/**
 * Pull the live feeds the globe already uses, then name each place.
 * A feed that fails is marked unavailable. A feed that answers with
 * nothing is quiet. No sample events are filled in.
 *
 * Each source has its own timeout. Results paint as soon as one feed
 * answers, so a hung request cannot leave the drawer on Checking.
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

export const PULSE_FEED_TIMEOUT_MS = 8000;

export interface PulseLoaders {
  now?: () => number;
  timeoutMs?: number;
  loadQuakes?: () => Promise<QuakeSeed[]>;
  loadStorms?: () => Promise<StormSeed[]>;
  loadFires?: () => Promise<FireSeed[]>;
  loadVolcanoes?: () => Promise<VolcanoSeed[]>;
  loadStation?: () => Promise<StationSeed | null>;
  nameAt?: (lat: number, lon: number) => NamedPlace;
}

export interface PulseLoadOptions {
  onPartial?: (snapshot: PulseSnapshot) => void;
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

function withTimeout<T>(work: Promise<T>, timeoutMs: number): Promise<T> {
  const signal = AbortSignal.timeout(timeoutMs);
  return new Promise<T>((resolve, reject) => {
    const fail = (): void => {
      reject(
        signal.reason instanceof Error
          ? signal.reason
          : new Error("Live feed timed out")
      );
    };
    if (signal.aborted) {
      fail();
      return;
    }
    signal.addEventListener("abort", fail, { once: true });
    work.then(
      (value) => {
        signal.removeEventListener("abort", fail);
        resolve(value);
      },
      (err: unknown) => {
        signal.removeEventListener("abort", fail);
        reject(err);
      }
    );
  });
}

async function settle<T>(
  work: () => Promise<T>,
  timeoutMs: number
): Promise<{ ok: true; value: T } | { ok: false }> {
  try {
    return { ok: true, value: await withTimeout(work(), timeoutMs) };
  } catch (err) {
    console.warn("RoamingEye: happening now feed failed", err);
    return { ok: false };
  }
}

type FeedSlot<T> = { ok: true; value: T } | { ok: false } | null;

function knownPlace(
  place: string,
  lat: number,
  lon: number,
  nameAt: (lat: number, lon: number) => NamedPlace
): string {
  const trimmed = place.trim();
  if (trimmed && trimmed !== "Earth") return trimmed;
  return nameAt(lat, lon).place;
}

function snapshotFromSlots(
  now: number,
  nameAt: (lat: number, lon: number) => NamedPlace,
  slots: {
    quakes: FeedSlot<QuakeSeed[]>;
    storms: FeedSlot<StormSeed[]>;
    fires: FeedSlot<FireSeed[]>;
    volcanoes: FeedSlot<VolcanoSeed[]>;
    station: FeedSlot<StationSeed | null>;
  }
): PulseSnapshot {
  const feeds = [];
  if (slots.quakes) {
    feeds.push(
      quakeFeed(
        slots.quakes.ok ? slots.quakes.value : null,
        now,
        (lat, lon) => nameAt(lat, lon).place
      )
    );
  }
  if (slots.storms) {
    const storms = slots.storms.ok
      ? slots.storms.value.map((storm) => ({
          ...storm,
          place: {
            place: knownPlace(storm.place.place, storm.lat, storm.lon, nameAt),
            onLand:
              storm.place.place.trim() && storm.place.place !== "Earth"
                ? storm.place.onLand
                : nameAt(storm.lat, storm.lon).onLand,
          },
        }))
      : null;
    feeds.push(stormFeed(storms));
  }
  if (slots.fires) {
    const fires = slots.fires.ok
      ? slots.fires.value.map((fire) => ({
          ...fire,
          place: knownPlace(fire.place, fire.lat, fire.lon, nameAt),
        }))
      : null;
    feeds.push(fireFeed(fires));
  }
  if (slots.volcanoes) {
    feeds.push(
      volcanoFeed(slots.volcanoes.ok ? slots.volcanoes.value : null, now)
    );
  }
  if (slots.station) {
    const station =
      slots.station.ok && slots.station.value
        ? {
            ...slots.station.value,
            place: knownPlace(
              slots.station.value.place,
              slots.station.value.lat,
              slots.station.value.lon,
              nameAt
            ),
          }
        : slots.station.ok
          ? slots.station.value
          : undefined;
    feeds.push(stationFeed(station));
  }
  return buildPulseSnapshot(feeds, now);
}

/** One snapshot from every live feed. Tests pass their own loaders. */
export async function loadPulseSnapshot(
  loaders: PulseLoaders = {},
  options: PulseLoadOptions = {}
): Promise<PulseSnapshot> {
  const now = loaders.now?.() ?? Date.now();
  const timeoutMs = loaders.timeoutMs ?? PULSE_FEED_TIMEOUT_MS;
  let nameAt: (lat: number, lon: number) => NamedPlace =
    loaders.nameAt ??
    (() => ({
      place: "Earth",
      onLand: false,
    }));

  const slots: {
    quakes: FeedSlot<QuakeSeed[]>;
    storms: FeedSlot<StormSeed[]>;
    fires: FeedSlot<FireSeed[]>;
    volcanoes: FeedSlot<VolcanoSeed[]>;
    station: FeedSlot<StationSeed | null>;
  } = {
    quakes: null,
    storms: null,
    fires: null,
    volcanoes: null,
    station: null,
  };

  const publish = (): PulseSnapshot => {
    const snapshot = snapshotFromSlots(now, nameAt, slots);
    options.onPartial?.(snapshot);
    return snapshot;
  };

  const namesReady = loaders.nameAt
    ? Promise.resolve()
    : withTimeout(defaultNameAt(), timeoutMs)
        .then((resolved) => {
          nameAt = resolved;
        })
        .catch(async (err: unknown) => {
          console.warn("RoamingEye: happening now places failed", err);
          try {
            const { oceanAt } = await import("../ask/ocean");
            nameAt = (lat, lon) => ({
              place: oceanAt(lat, lon),
              onLand: false,
            });
          } catch {
            // Keep the Earth fallback. Feeds still name a place.
          }
        });

  const quakes = settle(
    () => (loaders.loadQuakes ?? defaultQuakes)(),
    timeoutMs
  ).then((result) => {
    slots.quakes = result;
    publish();
    return result;
  });
  const storms = settle(
    () => (loaders.loadStorms ? loaders.loadStorms() : defaultStorms(nameAt)),
    timeoutMs
  ).then((result) => {
    slots.storms = result;
    publish();
    return result;
  });
  const fires = settle(
    () => (loaders.loadFires ? loaders.loadFires() : defaultFires(nameAt)),
    timeoutMs
  ).then((result) => {
    slots.fires = result;
    publish();
    return result;
  });
  const volcanoes = settle(
    () =>
      loaders.loadVolcanoes ? loaders.loadVolcanoes() : defaultVolcanoes(now),
    timeoutMs
  ).then((result) => {
    slots.volcanoes = result;
    publish();
    return result;
  });
  const station = settle(
    () =>
      loaders.loadStation ? loaders.loadStation() : defaultStation(nameAt, now),
    timeoutMs
  ).then((result) => {
    slots.station = result;
    publish();
    return result;
  });

  void namesReady.then(() => {
    if (
      slots.quakes ||
      slots.storms ||
      slots.fires ||
      slots.volcanoes ||
      slots.station
    ) {
      publish();
    }
  });

  await Promise.allSettled([
    namesReady,
    quakes,
    storms,
    fires,
    volcanoes,
    station,
  ]);

  return snapshotFromSlots(now, nameAt, slots);
}
