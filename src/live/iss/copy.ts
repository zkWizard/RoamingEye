/**
 * Everyday words for the Astronaut View card.
 * No catalog numbers, no feed names.
 */

const KM_TO_MILES = 0.621371;
const KMH_TO_MPH = 0.621371;

function grouped(value: number): string {
  return Math.round(value).toLocaleString("en-US");
}

function roundTo(value: number, step: number): number {
  if (!Number.isFinite(value)) return Number.NaN;
  return Math.round(value / step) * step;
}

export function formatSpeed(speedKmh: number): string {
  const kmh = roundTo(speedKmh, 100);
  const mph = roundTo(speedKmh * KMH_TO_MPH, 100);
  if (!Number.isFinite(kmh) || !Number.isFinite(mph)) {
    return "About 17,500 mph / 27,600 km/h";
  }
  return `About ${grouped(mph)} mph / ${grouped(kmh)} km/h`;
}

export function formatAltitude(altKm: number): string {
  const km = roundTo(altKm, 1);
  const miles = roundTo(altKm * KM_TO_MILES, 1);
  if (!Number.isFinite(km) || !Number.isFinite(miles)) {
    return "About 254 miles / 408 km";
  }
  return `About ${grouped(miles)} miles / ${grouped(km)} km`;
}

export function formatLight(daylight: boolean): string {
  return daylight ? "In daylight" : "In Earth's night shadow";
}

export function formatWhere(place: string): string {
  const name = place.trim();
  if (!name) return "Flying over Earth";
  if (
    name.startsWith("Near ") ||
    name.startsWith("Flying over ") ||
    name.startsWith("Finding ")
  ) {
    return name;
  }
  return `Flying over ${name}`;
}

export function sparePathNote(live: boolean): string {
  return live ? "" : "Showing the usual path while the live signal catches up.";
}

export const CARD_TITLE = "Astronaut View";
export const FOLLOW_LABEL = "Follow station";
export const FOLLOWING_LABEL = "Following";
export const SNAP_LABEL = "Snap to ISS";
export const CLOSE_LABEL = "Close";
export const ENTRY_LABEL = "ISS Live";
export const ENTRY_LABEL_LONG = "Space Station";
