import { subsolarPoint } from "../solar";

/**
 * Where a topic search should look. Distances are camera distances from
 * the centre of the Earth, in the same units as a place flight.
 */
export interface TopicView {
  lat: number;
  lon: number;
  distance: number;
}

/** A wide view of the tropical Atlantic when no storm is on the map. */
export const HURRICANE_BASIN: TopicView = {
  lat: 22,
  lon: -72,
  distance: 1.55,
};

/** Java and the islands around it, where many volcanoes sit close together. */
export const VOLCANO_BELT: TopicView = {
  lat: -7.5,
  lon: 110.4,
  distance: 0.62,
};

export const EVEREST = {
  name: "Mount Everest",
  lat: 27.9881,
  lon: 86.925,
} as const;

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
}

/** The strongest named storm, close enough to read its path. */
export function strongestStormView(
  storms: readonly StormPoint[]
): TopicView | null {
  let best: StormPoint | null = null;
  for (const storm of storms) {
    if (!Number.isFinite(storm.lat) || !Number.isFinite(storm.lon)) continue;
    if (Math.abs(storm.lat) > 90 || Math.abs(storm.lon) > 180) continue;
    if (!best) {
      best = storm;
      continue;
    }
    const knots = storm.intensityKnots ?? -1;
    const bestKnots = best.intensityKnots ?? -1;
    if (knots > bestKnots) best = storm;
  }
  if (!best) return null;
  return { lat: best.lat, lon: best.lon, distance: 0.48 };
}

function wrapMonth(month: number): number {
  if (!Number.isFinite(month)) return 0;
  return ((Math.trunc(month) % 12) + 12) % 12;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
