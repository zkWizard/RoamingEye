import { flyToDistance } from "../placeFrame";
import {
  SNOW_WATER_SHOWCASE_DISTANCE,
  SNOW_WATER_SHOWCASE_LAT,
  SNOW_WATER_SHOWCASE_LON,
} from "../snowWaterTimeline";
import {
  SNOW_COVER_SHOWCASE_DISTANCE,
  SNOW_COVER_SHOWCASE_LAT,
  SNOW_COVER_SHOWCASE_LON,
} from "../snowCoverTimeline";
import {
  SMOKE_DUST_PHONE_DISTANCE,
  SMOKE_DUST_PHONE_LAT,
  SMOKE_DUST_PHONE_LON,
  SMOKE_DUST_SHOWCASE_DISTANCE,
  SMOKE_DUST_SHOWCASE_LAT,
  SMOKE_DUST_SHOWCASE_LON,
} from "../smokeDustTimeline";
import { subsolarPoint } from "../solar";
import {
  WATER_MEAD_DISTANCE,
  WATER_MEAD_LAT,
  WATER_MEAD_LON,
  WATER_SHOWCASE_DISTANCE,
  WATER_SHOWCASE_LAT,
  WATER_SHOWCASE_LON,
} from "../waterTimeline";

/** Where a topic search should look. Distances are from the centre of Earth. */
export interface TopicView {
  lat: number;
  lon: number;
  distance: number;
}

/** The middle of the night side, opposite the sun. */
export function nightSideView(date: Date): TopicView {
  const sun = subsolarPoint(date);
  let lon = sun.lon + 180;
  if (lon > 180) lon -= 360;
  if (lon <= -180) lon += 360;
  return {
    lat: round2(-sun.lat),
    lon: round2(lon),
    distance: 2.05,
  };
}

/**
 * A place that often has fires in that month.
 * `month` is 0 for January through 11 for December.
 */
export function fireShowcase(month: number): TopicView {
  const m = wrapMonth(month);
  if (m === 11 || m <= 1) return { lat: -33.8, lon: 149.2, distance: 0.58 };
  if (m >= 5 && m <= 8) return { lat: 39.2, lon: -121.5, distance: 0.55 };
  return { lat: -6.5, lon: -60, distance: 0.85 };
}

/** Whole Earth, so rain bands and city lights both read at a glance. */
export function wholeEarthView(): TopicView {
  return { lat: 18, lon: 12, distance: 2.35 };
}

/** Northern winter snow, where the water in the snow is easiest to see. */
export function snowWaterView(): TopicView {
  return {
    lat: SNOW_WATER_SHOWCASE_LAT,
    lon: SNOW_WATER_SHOWCASE_LON,
    distance: SNOW_WATER_SHOWCASE_DISTANCE,
  };
}

/** Winter snow line over Canada and the northern United States. */
export function snowCoverView(): TopicView {
  return {
    lat: SNOW_COVER_SHOWCASE_LAT,
    lon: SNOW_COVER_SHOWCASE_LON,
    distance: SNOW_COVER_SHOWCASE_DISTANCE,
  };
}

/** Summer dust stream over the tropical Atlantic. */
export function smokeDustView(phone = false): TopicView {
  if (phone) {
    return {
      lat: SMOKE_DUST_PHONE_LAT,
      lon: SMOKE_DUST_PHONE_LON,
      distance: SMOKE_DUST_PHONE_DISTANCE,
    };
  }
  return {
    lat: SMOKE_DUST_SHOWCASE_LAT,
    lon: SMOKE_DUST_SHOWCASE_LON,
    distance: SMOKE_DUST_SHOWCASE_DISTANCE,
  };
}

/** Lake Michigan, close enough that the lake reads in the open map. */
export function surfaceWaterView(): TopicView {
  return {
    lat: WATER_SHOWCASE_LAT,
    lon: WATER_SHOWCASE_LON,
    distance: WATER_SHOWCASE_DISTANCE,
  };
}

/** Lake Mead, at the height the Lake Mead water search used before. */
export function lakeMeadWaterView(): TopicView {
  return {
    lat: WATER_MEAD_LAT,
    lon: WATER_MEAD_LON,
    distance: WATER_MEAD_DISTANCE,
  };
}

/** A snowy landscape for that month. `month` is 0 for January. */
export function snowShowcase(month: number): TopicView {
  const m = wrapMonth(month);
  if (m >= 10 || m <= 2) return { lat: 46.6, lon: 10.4, distance: 0.36 };
  if (m >= 5 && m <= 7) return { lat: -46.5, lon: -72.5, distance: 0.48 };
  return { lat: 63.1, lon: -151.2, distance: 0.42 };
}

export interface StormPoint {
  name: string;
  lat: number;
  lon: number;
  intensityKnots: number | null;
  /** Track and the pale cone, so the frame can hold the whole storm. */
  samples?: readonly { lat: number; lon: number }[];
}

export interface StormFrame {
  view: TopicView;
  /** Strongest storm first, then any others in the same view. */
  names: string[];
}

/** Storms farther apart than this are different oceans. Frame the strongest. */
const CLUSTER_DEG = 50;
/** Pad so nearby land and the cloud field sit inside the frame. */
const PAD_DEG = 5;
const MIN_SPAN_DEG = 28;
/** Closer than this the ocean fills the screen and the swirl is gone. */
const MIN_STORM_DISTANCE = 1.4;
const MAX_STORM_DISTANCE = 2.15;

/**
 * A wide view of the active storms. Several storms in one ocean share
 * the frame. Storms an ocean apart keep the strongest one.
 */
export function stormSearchView(
  storms: readonly StormPoint[]
): StormFrame | null {
  const usable = storms.filter(isUsableStorm);
  if (usable.length === 0) return null;
  const lead = usable.reduce((best, storm) =>
    windOf(storm) > windOf(best) ? storm : best
  );
  const framed = usable.filter(
    (storm) => separationDeg(storm, lead) <= CLUSTER_DEG
  );
  const group = framed.length > 0 ? framed : [lead];
  const samples: { lat: number; lon: number }[] = [];
  for (const storm of group) {
    samples.push({ lat: storm.lat, lon: storm.lon });
    for (const sample of storm.samples ?? []) {
      if (isUsableSample(sample)) samples.push(sample);
    }
  }
  const box = frameBox(samples);
  const names = [
    lead.name,
    ...group.filter((storm) => storm !== lead).map((storm) => storm.name),
  ];
  return {
    view: {
      lat: round2((box[0] + box[1]) / 2),
      lon: round2(midLon(box[2], box[3])),
      distance: round2(
        Math.min(
          MAX_STORM_DISTANCE,
          Math.max(MIN_STORM_DISTANCE, flyToDistance(box))
        )
      ),
    },
    names,
  };
}

function wrapMonth(month: number): number {
  if (!Number.isFinite(month)) return 0;
  return ((Math.trunc(month) % 12) + 12) % 12;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function isUsableStorm(storm: StormPoint): boolean {
  return isUsableSample(storm);
}

function isUsableSample(sample: { lat: number; lon: number }): boolean {
  return (
    Number.isFinite(sample.lat) &&
    Number.isFinite(sample.lon) &&
    Math.abs(sample.lat) <= 90 &&
    Math.abs(sample.lon) <= 180
  );
}

function windOf(storm: StormPoint): number {
  return storm.intensityKnots ?? -1;
}

function separationDeg(a: StormPoint, b: StormPoint): number {
  const p1 = (a.lat * Math.PI) / 180;
  const p2 = (b.lat * Math.PI) / 180;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(p1) * Math.cos(p2) * Math.sin(dLon / 2) ** 2;
  return (2 * Math.asin(Math.min(1, Math.sqrt(h))) * 180) / Math.PI;
}

function wrapLon(lon: number): number {
  const wrapped = ((((lon + 180) % 360) + 360) % 360) - 180;
  return wrapped === -180 ? 180 : wrapped;
}

/** West edge and eastward span of the short arc that holds every longitude. */
function lonArc(lons: readonly number[]): { start: number; span: number } {
  const wrapped = lons.map(wrapLon);
  const min = Math.min(...wrapped);
  const max = Math.max(...wrapped);
  if (max - min <= 180) return { start: min, span: max - min };
  const sorted = [...wrapped].sort((a, b) => a - b);
  let gap = -1;
  let at = 0;
  for (let i = 0; i < sorted.length; i += 1) {
    const next = i + 1 < sorted.length ? sorted[i + 1]! : sorted[0]! + 360;
    const size = next - sorted[i]!;
    if (size > gap) {
      gap = size;
      at = i;
    }
  }
  const start = sorted[(at + 1) % sorted.length]!;
  const end = sorted[at]!;
  const span = end >= start ? end - start : end + 360 - start;
  return { start, span };
}

function midLon(west: number, east: number): number {
  const span = east >= west ? east - west : east + 360 - west;
  return wrapLon(west + span / 2);
}

/** South, north, west, east. Wide enough for the swirl, the path, and land. */
function frameBox(
  samples: readonly { lat: number; lon: number }[]
): [number, number, number, number] {
  const lats = samples.map((sample) => sample.lat);
  let south = Math.min(...lats) - PAD_DEG;
  let north = Math.max(...lats) + PAD_DEG;
  if (north - south < MIN_SPAN_DEG) {
    const mid = (south + north) / 2;
    south = mid - MIN_SPAN_DEG / 2;
    north = mid + MIN_SPAN_DEG / 2;
  }
  south = Math.max(-75, south);
  north = Math.min(75, north);
  let { start, span } = lonArc(samples.map((sample) => sample.lon));
  start -= PAD_DEG;
  span += PAD_DEG * 2;
  if (span < MIN_SPAN_DEG) {
    start -= (MIN_SPAN_DEG - span) / 2;
    span = MIN_SPAN_DEG;
  }
  return [south, north, wrapLon(start), wrapLon(start + span)];
}
