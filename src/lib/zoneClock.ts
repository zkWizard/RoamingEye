import { greatCircleDistance } from "./geo";
import { fetchJson } from "./net";
import { parseTimeZones } from "./timeZones";

export interface ZoneAnchor {
  offset: number;
  lat: number;
  lon: number;
}

/** Hour offset from longitude alone, before the time-zone map has loaded. */
export function offsetFromLongitude(lon: number): number {
  if (!Number.isFinite(lon)) return 0;
  const hours = Math.round(lon / 15);
  if (hours >= 12) return 12;
  if (hours <= -12) return -12;
  return hours;
}

export function formatUtcOffsetHours(hours: number): string {
  if (!Number.isFinite(hours) || hours === 0) return "UTC";
  const sign = hours > 0 ? "+" : "-";
  const abs = Math.abs(hours);
  let whole = Math.trunc(abs);
  let minutes = Math.round((abs - whole) * 60);
  if (minutes === 60) {
    whole += 1;
    minutes = 0;
  }
  if (minutes === 0) return `UTC${sign}${whole}`;
  return `UTC${sign}${whole}:${String(minutes).padStart(2, "0")}`;
}

function clockFace(nowMs: number, offsetHours: number): string | null {
  if (!Number.isFinite(nowMs) || !Number.isFinite(offsetHours)) return null;
  const shifted = new Date(nowMs + offsetHours * 3_600_000);
  let hour = shifted.getUTCHours();
  const suffix = hour >= 12 ? "pm" : "am";
  hour %= 12;
  if (hour === 0) hour = 12;
  const minute = String(shifted.getUTCMinutes()).padStart(2, "0");
  return `${hour}:${minute} ${suffix}`;
}

/** "9:00 pm (UTC+9)". The clock is the city's, not the viewer's. */
export function formatLocalClock(nowMs: number, offsetHours: number): string {
  const face = clockFace(nowMs, offsetHours);
  if (!face) return "Not available";
  return `${face} (${formatUtcOffsetHours(offsetHours)})`;
}

/** City card clock, without the UTC code. "9:00 pm". */
export function formatCityClock(nowMs: number, offsetHours: number): string {
  return clockFace(nowMs, offsetHours) ?? "Not available";
}

/**
 * How close a time-zone label has to be before it replaces the longitude
 * estimate. The bundled labels are sparse (Japan's nearest label is a
 * different offset, almost 2,000 km away), so a distant label is ignored.
 */
export const ZONE_LABEL_NEAR_M = 500_000;

/**
 * Offset of the time-zone label closest to the point. Natural Earth stores
 * a label point per zone, not a filled polygon, so this is the nearest
 * labeled zone rather than a boundary test.
 */
export function nearestZoneOffset(
  lat: number,
  lon: number,
  zones: readonly ZoneAnchor[]
): number | null {
  const nearest = nearestZone(lat, lon, zones);
  return nearest ? nearest.offset : null;
}

/**
 * The nearest label only when it is close enough to trust. Otherwise the
 * caller should keep the longitude estimate.
 */
export function nearbyZoneOffset(
  lat: number,
  lon: number,
  zones: readonly ZoneAnchor[]
): number | null {
  const nearest = nearestZone(lat, lon, zones);
  if (!nearest || nearest.distance > ZONE_LABEL_NEAR_M) return null;
  return nearest.offset;
}

function nearestZone(
  lat: number,
  lon: number,
  zones: readonly ZoneAnchor[]
): { offset: number; distance: number } | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || zones.length === 0) {
    return null;
  }
  let best: { offset: number; distance: number } | null = null;
  for (const zone of zones) {
    if (!Number.isFinite(zone.offset)) continue;
    const distance = greatCircleDistance(lat, lon, zone.lat, zone.lon);
    if (!best || distance < best.distance) {
      best = { offset: zone.offset, distance };
    }
  }
  return best;
}

let pending: Promise<ZoneAnchor[] | null> | undefined;

/** One fetch of the bundled time-zone labels, shared by every city card. */
export function loadZoneAnchors(
  url = `${import.meta.env.BASE_URL}data/time-zones.json`
): Promise<ZoneAnchor[] | null> {
  pending ??= fetchJson<unknown>(url)
    .then((json) =>
      parseTimeZones(json).map((zone) => ({
        offset: zone.offset,
        lat: zone.label[1],
        lon: zone.label[0],
      }))
    )
    .catch(() => null);
  return pending;
}
