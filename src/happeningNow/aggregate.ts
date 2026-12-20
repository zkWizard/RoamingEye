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
  type PulseCategory,
  type PulseFilter,
} from "./copy";

export type FeedStatus = "ok" | "quiet" | "unavailable";

export interface PulseItem {
  id: string;
  category: PulseCategory;
  headline: string;
  pill: string;
  lat: number;
  lon: number;
  overlayId: "quakes" | "cyclones" | "fires" | "sat-stations";
  distance: number;
  photo: boolean;
  at: number | null;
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
  pool.sort((a, b) => b.time - a.time || b.magnitude - a.magnitude);
  return pool.slice(0, QUAKE_CAP).map((event, index) => ({
    id: `quake-${event.time}-${index}`,
    category: "quake" as const,
    headline: quakeHeadline({
      magnitude: event.magnitude,
      place: event.place,
      fallbackPlace: nameAt(event.lat, event.lon),
      time: event.time,
      now,
    }),
    pill: quakePill(event.magnitude),
    lat: event.lat,
    lon: event.lon,
    overlayId: "quakes" as const,
    distance: cameraDistanceForSpan(16),
    photo: false,
    at: event.time,
  }));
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
      lat: storm.lat,
      lon: storm.lon,
      overlayId: "cyclones",
      distance: stormDistance(storm.lat, storm.lon, []),
      photo: true,
      at: null,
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
      (fire) =>
        fire.name.trim().length >= 2 &&
        !/^(unknown|unk|n\/a|none)$/i.test(fire.name.trim()) &&
        finitePoint(fire.lat, fire.lon)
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
      lat: fire.lat,
      lon: fire.lon,
      overlayId: "fires" as const,
      distance: fireDistance(fire.count > 0 ? 12 : 8),
      photo: true,
      at: null,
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
      lat: station.lat,
      lon: station.lon,
      overlayId: "sat-stations",
      distance: cameraDistanceForSpan(18),
      photo: false,
      at: null,
    },
  ];
}

const CATEGORY_ORDER: readonly PulseCategory[] = [
  "station",
  "storm",
  "quake",
  "fire",
];

export function sortPulseItems(items: readonly PulseItem[]): PulseItem[] {
  return [...items].sort((a, b) => {
    const rank =
      CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category);
    if (rank !== 0) return rank;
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
