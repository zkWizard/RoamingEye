import { geometryContains } from "../lib/geojson";
import type { GeoGeometry } from "../lib/geojson";

/** [south, north, west, east]. west > east crosses the date line. */
export type LonLatBox = readonly [number, number, number, number];

export function inLonLatBox(lat: number, lon: number, box: LonLatBox): boolean {
  const [south, north, west, east] = box;
  if (lat < south || lat > north) return false;
  if (west <= east) return lon >= west && lon <= east;
  return lon >= west || lon <= east;
}

export function namesMatch(found: string, wanted: string): boolean {
  const left = found.trim().toLowerCase();
  const right = wanted.trim().toLowerCase();
  if (!left || !right) return false;
  return left === right || left.startsWith(`${right} `);
}

export interface DatedPoint {
  lat: number;
  lon: number;
  date: string | null;
}

export interface PointCount {
  count: number;
  date: string | null;
}

function commonDate(dates: readonly (string | null)[]): string | null {
  const counts = new Map<string, number>();
  for (const date of dates) {
    if (!date) continue;
    counts.set(date, (counts.get(date) ?? 0) + 1);
  }
  let best: string | null = null;
  let seen = 0;
  for (const [date, count] of counts) {
    if (count > seen) {
      best = date;
      seen = count;
    }
  }
  return best;
}

export function countWhere(
  points: readonly DatedPoint[],
  inside: (lat: number, lon: number) => boolean
): PointCount {
  const dates: (string | null)[] = [];
  for (const point of points) {
    if (!inside(point.lat, point.lon)) continue;
    dates.push(point.date);
  }
  return { count: dates.length, date: commonDate(dates) };
}

export function countInGeometry(
  points: readonly DatedPoint[],
  geometry: GeoGeometry
): PointCount {
  return countWhere(points, (lat, lon) => geometryContains(geometry, lat, lon));
}
