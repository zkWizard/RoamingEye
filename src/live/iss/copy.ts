/**
 * Everyday words for the Space Station live card.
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
  const mph = roundTo(speedKmh * KMH_TO_MPH, 10);
  if (!Number.isFinite(kmh) || !Number.isFinite(mph)) {
    return "27,600 km/h (17,150 mph)";
  }
  return `${grouped(kmh)} km/h (${grouped(mph)} mph)`;
}

export function formatAltitude(altKm: number): string {
  const km = roundTo(altKm, 1);
  const miles = roundTo(altKm * KM_TO_MILES, 1);
  if (!Number.isFinite(km) || !Number.isFinite(miles)) {
    return "420 km (261 mi) high";
  }
  return `${grouped(km)} km (${grouped(miles)} mi) high`;
}

export function formatLight(daylight: boolean): string {
  return daylight ? "Daylight" : "Earth's shadow (night)";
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
  return live ? "" : "Live position is slow. Showing the usual path for now.";
}

export const CARD_TITLE = "Space Station live";
export const FOLLOW_LABEL = "Follow station";
export const FOLLOWING_LABEL = "Following";
export const SNAP_LABEL = "Snap to station";
export const SHARE_LABEL = "Share this view";
export const CLOSE_LABEL = "Close";
export const RETRY_LABEL = "Try again";
export const FINDING_WHERE = "Finding the space station";
export const ORBIT_NOTE = "Circles Earth every 93 minutes";
export const ENTRY_LABEL = "ISS Live";
export const ENTRY_LABEL_LONG = "Space Station";
