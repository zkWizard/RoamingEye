import { greatCircleDistance, type LatLng } from "./geo";

/** Mean Earth radius used for everyday distance copy. */
export const MEASURE_EARTH_RADIUS_M = 6_371_000;

/** Statute miles per kilometre. */
export const KM_PER_MILE = 1.609344;

/**
 * Typical commercial cruise speed. Fast enough for a long-haul jet, slow
 * enough that the estimate does not undercut a real timetable.
 */
export const CRUISE_KMH = 850;

/** Minutes added for taxi, climb, and descent on each flown leg. */
export const FLIGHT_BUFFER_MIN = 45;

export interface MeasureSummary {
  meters: number;
  miles: number;
  km: number;
  minutes: number;
  distanceCopy: string;
  flightCopy: string;
  timezoneCopy: string | null;
}

/** Whole kilometres and miles, grouped for everyday reading. */
export function formatGrouped(value: number): string {
  return Math.round(value).toLocaleString("en-US");
}

/** Great-circle length of a path with one or more stops, in metres. */
export function pathDistanceMeters(stops: readonly LatLng[]): number {
  if (stops.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1];
    const b = stops[i];
    total += greatCircleDistance(
      a.lat,
      a.lon,
      b.lat,
      b.lon,
      MEASURE_EARTH_RADIUS_M
    );
  }
  return total;
}

/** "5,570 km (3,461 mi)" */
export function formatDistanceCopy(meters: number): string {
  const km = meters / 1000;
  const miles = km / KM_PER_MILE;
  return `${formatGrouped(km)} km (${formatGrouped(miles)} mi)`;
}

/**
 * Cruise time plus a takeoff and landing buffer on every leg.
 * A two-stop trip is one leg. Each extra stop adds another buffer.
 */
export function estimateFlightMinutes(
  meters: number,
  stopCount: number
): number {
  const km = Math.max(0, meters) / 1000;
  const cruise = (km / CRUISE_KMH) * 60;
  const legs = Math.max(1, stopCount - 1);
  return Math.max(0, Math.round(cruise + legs * FLIGHT_BUFFER_MIN));
}

/** "About 6 hr 30 min by plane" */
export function formatFlightCopy(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  if (safe < 60) return `About ${safe} min by plane`;
  const hours = Math.floor(safe / 60);
  const rest = safe % 60;
  if (rest === 0) return `About ${hours} hr by plane`;
  return `About ${hours} hr ${rest} min by plane`;
}

/** Hour offset from longitude alone. Matches the city-card fallback clock. */
export function hourOffsetFromLongitude(lon: number): number {
  if (!Number.isFinite(lon)) return 0;
  const hours = Math.round(lon / 15);
  if (hours >= 12) return 12;
  if (hours <= -12) return -12;
  return hours;
}

/** Absolute hour gap between two longitudes, 0 to 12. */
export function timezoneHourDifference(lonA: number, lonB: number): number {
  return Math.abs(
    hourOffsetFromLongitude(lonA) - hourOffsetFromLongitude(lonB)
  );
}

/** "About 14 hours apart" */
export function formatTimezoneCopy(hours: number): string {
  const safe = Math.max(0, Math.round(hours));
  if (safe === 0) return "Same time zone";
  if (safe === 1) return "About 1 hour apart";
  return `About ${safe} hours apart`;
}

/** Totals for a finished path. Null until two stops exist. */
export function summarizeMeasure(
  stops: readonly LatLng[]
): MeasureSummary | null {
  if (stops.length < 2) return null;
  const meters = pathDistanceMeters(stops);
  const km = meters / 1000;
  const miles = km / KM_PER_MILE;
  const minutes = estimateFlightMinutes(meters, stops.length);
  const timezoneCopy =
    stops.length === 2
      ? formatTimezoneCopy(timezoneHourDifference(stops[0].lon, stops[1].lon))
      : null;
  return {
    meters,
    miles,
    km,
    minutes,
    distanceCopy: formatDistanceCopy(meters),
    flightCopy: formatFlightCopy(minutes),
    timezoneCopy,
  };
}

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

function latLngToUnit(lat: number, lon: number): Vec3 {
  const phi = (90 - lat) * DEG2RAD;
  const theta = (lon + 180) * DEG2RAD;
  return {
    x: -Math.sin(phi) * Math.cos(theta),
    y: Math.cos(phi),
    z: Math.sin(phi) * Math.sin(theta),
  };
}

function unitToLatLng(v: Vec3): LatLng {
  const r = Math.hypot(v.x, v.y, v.z) || 1;
  const lat = Math.asin(Math.min(1, Math.max(-1, v.y / r))) * RAD2DEG;
  const lon =
    ((((Math.atan2(v.z, -v.x) * RAD2DEG - 180 + 180) % 360) + 360) % 360) - 180;
  return { lat, lon: Object.is(lon, -0) ? 0 : lon };
}

function normalize(v: Vec3): Vec3 {
  const r = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / r, y: v.y / r, z: v.z / r };
}

function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

/**
 * Points along the shorter great circle from `a` to `b`, including both ends.
 * Used to draw a smooth arc on the globe.
 */
export function greatCirclePath(a: LatLng, b: LatLng, segments = 64): LatLng[] {
  const start = latLngToUnit(a.lat, a.lon);
  const end = latLngToUnit(b.lat, b.lon);
  const omega = Math.acos(Math.min(1, Math.max(-1, dot(start, end))));
  const steps = Math.max(2, Math.round(segments));
  if (omega < 1e-8) return [a, b];
  const sinOmega = Math.sin(omega);
  const out: LatLng[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const w0 = Math.sin((1 - t) * omega) / sinOmega;
    const w1 = Math.sin(t * omega) / sinOmega;
    out.push(
      unitToLatLng({
        x: start.x * w0 + end.x * w1,
        y: start.y * w0 + end.y * w1,
        z: start.z * w0 + end.z * w1,
      })
    );
  }
  return out;
}

/**
 * Camera aim that holds every stop. Distance grows with the widest gap so a
 * long flight still fits on screen.
 */
export function measureFrame(
  stops: readonly LatLng[],
  narrow = false
): {
  lat: number;
  lon: number;
  distance: number;
} {
  if (stops.length === 0) return { lat: 20, lon: 0, distance: 2.8 };
  let x = 0;
  let y = 0;
  let z = 0;
  for (const stop of stops) {
    const v = latLngToUnit(stop.lat, stop.lon);
    x += v.x;
    y += v.y;
    z += v.z;
  }
  const mid = unitToLatLng(normalize({ x, y, z }));
  let widest = 0;
  const midVec = latLngToUnit(mid.lat, mid.lon);
  for (const stop of stops) {
    const angle = Math.acos(
      Math.min(1, Math.max(-1, dot(midVec, latLngToUnit(stop.lat, stop.lon))))
    );
    if (angle > widest) widest = angle;
  }
  const pad = narrow ? 2.7 : 1.45;
  const distance = Math.min(3.8, Math.max(1.7, pad + widest * 2.05));
  // On a phone the summary card sits above the timeline, so aim south of
  // the path and leave both cities in the open globe above the card.
  const lat = narrow ? Math.max(-78, mid.lat - 16) : mid.lat;
  return { lat, lon: mid.lon, distance };
}
