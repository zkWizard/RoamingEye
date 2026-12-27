/**
 * Turn live feed rows into a scannable pulse. Pure: loaders pass the
 * rows they already fetched. A quiet feed stays quiet. A failed feed
 * stays unavailable. Nothing here invents an event.
 */

import {
  fireDistance,
  stormDistance,
  cameraDistanceForSpan,
} from "../explore/frame";
import {
  categoryForFilter,
  fireHeadline,
  firePill,
  quakeHeadline,
  quakePill,
  quietMessage,
  stationHeadline,
  stationPill,
  stormHeadline,
  stormPill,
  unavailableMessage,
  volcanoHeadline,
  volcanoPill,
  type PulseCategory,
  type PulseFilter,
} from "./copy";
import type { VolcanoSeed } from "./volcanoes";

export type FeedStatus = "ok" | "quiet" | "unavailable";

export type PulseOverlayId =
  "quakes" | "cyclones" | "fires" | "volcanoes" | "sat-stations";

export type PulseOverTimeLayer = "aerosol" | "precip" | "terrain";

export interface PulseItem {
  id: string;
  category: PulseCategory;
  headline: string;
  pill: string;
  place: string;
  lat: number;
  lon: number;
  overlayId: PulseOverlayId;
  overTimeLayer: PulseOverTimeLayer | null;
  distance: number;
  photo: boolean;
  at: number | null;
  impact: number;
}

export interface FeedReport {
  category: PulseCategory;
  status: FeedStatus;
  message: string | null;
  items: PulseItem[];
}

export interface PulseSnapshot {
  updatedAt: number;
  feeds: FeedReport[];
  items: PulseItem[];
}

export interface NamedPlace {
  place: string;
  onLand: boolean;
}

export interface QuakeSeed {
  lat: number;
  lon: number;
  magnitude: number;
  time: number;
  place: string | null;
}

export interface StormSeed {
  id: string;
  name: string;
  kind: string;
  lat: number;
  lon: number;
  place: NamedPlace;
}

export interface FireSeed {
  id: string;
  name: string | null;
  lat: number;
  lon: number;
  place: string;
  count: number;
}

export interface StationSeed {
  lat: number;
  lon: number;
  place: string;
}

export interface FirePoint {
  lat: number;
  lon: number;
}

export interface NamedFire {
  id: string;
  name: string;
  lat: number;
  lon: number;
  acres: number | null;
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const QUAKE_CAP = 10;
const FIRE_CAP = 6;

function finitePoint(lat: number, lon: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lon);
}

function usableFireName(name: string): boolean {
  const trimmed = name.trim();
  if (trimmed.length < 3) return false;
  if (/^(unknown|unk|n\/a|none)$/i.test(trimmed)) return false;
  if (!/[A-Za-z]{3,}/.test(trimmed)) return false;
  if (/^\d/.test(trimmed)) return false;
  return true;
}

function wrapLon(lon: number): number {
  const wrapped = ((((lon + 180) % 360) + 360) % 360) - 180;
  return Object.is(wrapped, -0) ? 0 : wrapped;
}

function report(
  category: PulseCategory,
  status: FeedStatus,
  items: PulseItem[]
): FeedReport {
  if (status === "unavailable") {
    return {
      category,
      status,
      message: unavailableMessage(category),
      items: [],
    };
  }
  if (items.length === 0) {
    return {
      category,
      status: "quiet",
      message: quietMessage(category),
      items: [],
    };
  }
  return { category, status: "ok", message: null, items };
}

function quakeImpact(magnitude: number): number {
  if (!Number.isFinite(magnitude)) return 40;
  return 40 + magnitude * 8;
}

function stormImpact(kind: string): number {
  const word = kind.trim().toLowerCase();
  if (word.includes("hurricane") || word.includes("typhoon")) return 90;
  if (word.includes("tropical storm") || word.includes("subtropical storm")) {
    return 74;
  }
  if (word.includes("depression")) return 62;
  return 68;
}

function fireImpact(seed: FireSeed): number {
  if (seed.name) return 72;
  return 54 + Math.min(20, seed.count / 10);
}

function volcanoImpact(time: number | null, now: number): number {
  if (time === null || !Number.isFinite(time)) return 50;
  const days = Math.max(0, now - time) / DAY_MS;
  if (days <= 7) return 70;
  if (days <= 21) return 58;
  return 46;
}

/** Recent strong quakes. Last day first, then the rest of the week. */
export function quakeItems(
  events: readonly QuakeSeed[],
  now: number,
  nameAt: (lat: number, lon: number) => string
): PulseItem[] {
  const usable = events.filter(
    (event) =>
      finitePoint(event.lat, event.lon) &&
      Number.isFinite(event.magnitude) &&
      Number.isFinite(event.time) &&
      event.time <= now &&
      now - event.time <= WEEK_MS
  );
  const day = usable.filter((event) => now - event.time <= DAY_MS);
  const pool = day.length > 0 ? day : usable;
  pool.sort((a, b) => b.magnitude - a.magnitude || b.time - a.time);
  return pool.slice(0, QUAKE_CAP).map((event, index) => {
    const fallback = nameAt(event.lat, event.lon);
    const place = event.place?.trim() || fallback;
    return {
      id: `quake-${event.time}-${index}`,
      category: "quake" as const,
      headline: quakeHeadline({
        magnitude: event.magnitude,
        place: event.place,
        fallbackPlace: fallback,
        time: event.time,
        now,
      }),
      pill: quakePill(event.magnitude),
      place,
      lat: event.lat,
      lon: event.lon,
      overlayId: "quakes" as const,
      overTimeLayer: "terrain" as const,
      distance: cameraDistanceForSpan(16),
      photo: false,
      at: event.time,
      impact: quakeImpact(event.magnitude),
    };
  });
}

export function stormItems(storms: readonly StormSeed[]): PulseItem[] {
  const items: PulseItem[] = [];
  for (const storm of storms) {
    if (!finitePoint(storm.lat, storm.lon)) continue;
    items.push({
      id: `storm-${storm.id}`,
      category: "storm",
      headline: stormHeadline({
        name: storm.name,
        kind: storm.kind,
        place: storm.place.place,
        onLand: storm.place.onLand,
      }),
      pill: stormPill(storm.kind),
      place: storm.place.place,
      lat: storm.lat,
      lon: storm.lon,
      overlayId: "cyclones",
      overTimeLayer: "precip",
      distance: stormDistance(storm.lat, storm.lon, []),
      photo: true,
      at: null,
      impact: stormImpact(storm.kind),
    });
  }
  return items;
}

/**
 * Hottest cells of satellite hot spots. A handful of pixels is not a
 * fire a visitor would notice from orbit.
 */
export function topFireClusters(
  points: readonly FirePoint[],
  cellDeg = 12,
  minCount = 40,
  limit = 4
): { lat: number; lon: number; count: number }[] {
  const cells = new Map<string, { count: number; lat: number; lon: number }>();
  for (const point of points) {
    if (!finitePoint(point.lat, point.lon)) continue;
    const lon = wrapLon(point.lon);
    const col = Math.floor((lon + 180) / cellDeg);
    const row = Math.floor((point.lat + 90) / cellDeg);
    const key = `${col}:${row}`;
    const current = cells.get(key);
    if (current) {
      current.count += 1;
      current.lat += point.lat;
      current.lon += wrapLon(point.lon);
    } else {
      cells.set(key, {
        count: 1,
        lat: point.lat,
        lon: wrapLon(point.lon),
      });
    }
  }
  const ranked = [...cells.values()]
    .filter((cell) => cell.count >= minCount)
    .sort((a, b) => b.count - a.count)
    .slice(0, limit)
    .map((cell) => ({
      lat: cell.lat / cell.count,
      lon: wrapLon(cell.lon / cell.count),
      count: cell.count,
    }));
  if (ranked.length > 0 || points.length === 0) return ranked;
  // The map has hot spots, just not a dense cell. Keep the busiest one
  // so a quiet-looking threshold does not hide a real fire day.
  const fallback = [...cells.values()].sort((a, b) => b.count - a.count)[0];
  if (!fallback) return [];
  return [
    {
      lat: fallback.lat / fallback.count,
      lon: wrapLon(fallback.lon / fallback.count),
      count: fallback.count,
    },
  ];
}

export function fireSeedsFromLoad(input: {
  detections: readonly FirePoint[];
  perimeters: readonly NamedFire[];
  nameAt: (lat: number, lon: number) => string;
}): FireSeed[] {
  const seeds: FireSeed[] = [];
  const named = [...input.perimeters]
    .filter(
      (fire) => usableFireName(fire.name) && finitePoint(fire.lat, fire.lon)
    )
    .sort((a, b) => (b.acres ?? 0) - (a.acres ?? 0))
    .slice(0, 4);
  for (const fire of named) {
    seeds.push({
      id: `named-${fire.id}`,
      name: fire.name.trim(),
      lat: fire.lat,
      lon: fire.lon,
      place: input.nameAt(fire.lat, fire.lon),
      count: 0,
    });
  }
  const clusters = topFireClusters(input.detections);
  for (const [index, cluster] of clusters.entries()) {
    const nearNamed = seeds.some(
      (seed) =>
        Math.abs(seed.lat - cluster.lat) < 6 &&
        Math.abs(wrapLon(seed.lon - cluster.lon)) < 6
    );
    if (nearNamed) continue;
    seeds.push({
      id: `cluster-${index}`,
      name: null,
      lat: cluster.lat,
      lon: cluster.lon,
      place: input.nameAt(cluster.lat, cluster.lon),
      count: cluster.count,
    });
  }
  return seeds.slice(0, FIRE_CAP);
}

export function fireItems(fires: readonly FireSeed[]): PulseItem[] {
  return fires
    .filter((fire) => finitePoint(fire.lat, fire.lon) && fire.place.trim())
    .map((fire) => ({
      id: `fire-${fire.id}`,
      category: "fire" as const,
      headline: fireHeadline({ name: fire.name, place: fire.place }),
      pill: firePill(),
      place: fire.place,
      lat: fire.lat,
      lon: fire.lon,
      overlayId: "fires" as const,
      overTimeLayer: "aerosol" as const,
      distance: fireDistance(fire.count > 0 ? 12 : 8),
      photo: true,
      at: null,
      impact: fireImpact(fire),
    }));
}

export function volcanoItems(
  volcanoes: readonly VolcanoSeed[],
  now: number
): PulseItem[] {
  return volcanoes
    .filter((volcano) => finitePoint(volcano.lat, volcano.lon))
    .map((volcano) => ({
      id: `volcano-${volcano.id}`,
      category: "volcano" as const,
      headline: volcanoHeadline({
        name: volcano.name,
        place: volcano.place,
        time: volcano.time,
        now,
      }),
      pill: volcanoPill(),
      place: volcano.place || volcano.name,
      lat: volcano.lat,
      lon: volcano.lon,
      overlayId: "volcanoes" as const,
      overTimeLayer: "aerosol" as const,
      distance: cameraDistanceForSpan(10),
      photo: true,
      at: volcano.time,
      impact: volcanoImpact(volcano.time, now),
    }));
}

export function stationItems(station: StationSeed | null): PulseItem[] {
  if (!station || !finitePoint(station.lat, station.lon)) return [];
  if (!station.place.trim()) return [];
  return [
    {
      id: "station-iss",
      category: "station",
      headline: stationHeadline(station.place),
      pill: stationPill(),
      place: station.place,
      lat: station.lat,
      lon: station.lon,
      overlayId: "sat-stations",
      overTimeLayer: null,
      distance: cameraDistanceForSpan(18),
      photo: false,
      at: null,
      impact: 28,
    },
  ];
}

export function sortPulseItems(items: readonly PulseItem[]): PulseItem[] {
  return [...items].sort((a, b) => {
    if (b.impact !== a.impact) return b.impact - a.impact;
    return (b.at ?? 0) - (a.at ?? 0);
  });
}

export function filterPulseItems(
  items: readonly PulseItem[],
  filter: PulseFilter
): PulseItem[] {
  const category = categoryForFilter(filter);
  if (!category) return sortPulseItems(items);
  return sortPulseItems(items.filter((item) => item.category === category));
}

export function countPulseItems(
  items: readonly PulseItem[]
): Record<PulseFilter, number> {
  const counts: Record<PulseFilter, number> = {
    all: items.length,
    quakes: 0,
    fires: 0,
    storms: 0,
    volcanoes: 0,
    station: 0,
  };
  for (const item of items) {
    counts[filterForCategorySafe(item.category)] += 1;
  }
  return counts;
}

function filterForCategorySafe(category: PulseCategory): PulseFilter {
  if (category === "quake") return "quakes";
  if (category === "fire") return "fires";
  if (category === "storm") return "storms";
  if (category === "volcano") return "volcanoes";
  return "station";
}

const PULSE_CATEGORIES = [
  "quake",
  "storm",
  "fire",
  "volcano",
  "station",
] as const;

/** True when every live feed failed and nothing live is on the drawer. */
export function pulseFeedsAllFailed(snapshot: PulseSnapshot): boolean {
  if (snapshot.items.length > 0) return false;
  return PULSE_CATEGORIES.every(
    (category) =>
      snapshot.feeds.find((feed) => feed.category === category)?.status ===
      "unavailable"
  );
}

export function notesForFilter(
  feeds: readonly FeedReport[],
  filter: PulseFilter,
  hasItems = false
): string[] {
  const category = categoryForFilter(filter);
  const notes: string[] = [];
  for (const feed of feeds) {
    if (category && feed.category !== category) continue;
    if (feed.status === "ok") continue;
    // On All, a quiet feed stays silent while other live rows are showing.
    if (feed.status === "quiet" && filter === "all" && hasItems) continue;
    if (feed.message) notes.push(feed.message);
  }
  return notes;
}

export function quakeFeed(
  events: readonly QuakeSeed[] | null,
  now: number,
  nameAt: (lat: number, lon: number) => string
): FeedReport {
  if (events === null) return report("quake", "unavailable", []);
  return report("quake", "ok", quakeItems(events, now, nameAt));
}

export function stormFeed(storms: readonly StormSeed[] | null): FeedReport {
  if (storms === null) return report("storm", "unavailable", []);
  return report("storm", "ok", stormItems(storms));
}

export function fireFeed(fires: readonly FireSeed[] | null): FeedReport {
  if (fires === null) return report("fire", "unavailable", []);
  return report("fire", "ok", fireItems(fires));
}

export function volcanoFeed(
  volcanoes: readonly VolcanoSeed[] | null,
  now: number
): FeedReport {
  if (volcanoes === null) return report("volcano", "unavailable", []);
  return report("volcano", "ok", volcanoItems(volcanoes, now));
}

export function stationFeed(
  station: StationSeed | null | undefined
): FeedReport {
  if (station === undefined) return report("station", "unavailable", []);
  return report("station", "ok", stationItems(station));
}

export function buildPulseSnapshot(
  feeds: readonly FeedReport[],
  updatedAt: number
): PulseSnapshot {
  const items = sortPulseItems(feeds.flatMap((feed) => feed.items));
  return { updatedAt, feeds: [...feeds], items };
}
