import { equationOfTimeMinutes, solarDeclination } from "../lib/solar";

/**
 * Local sunset from the same NOAA solar calculator the globe already uses.
 * The clock is local sun time at that longitude: no timezone table, no network.
 * https://gml.noaa.gov/grad/solcalc/ (public domain).
 */

const DEG = Math.PI / 180;
/** Official sunrise zenith, refraction included. */
const SUNSET_ZENITH = 90.833;

export interface SunClock {
  /** Minutes after local solar midnight, in [0, 1440). */
  minutes: number;
}

/**
 * Sunset in local sun time, or null when the sun stays up or stays down
 * all day (a polar day or a polar night).
 */
export function sunsetLocal(
  lat: number,
  lon: number,
  date: Date
): SunClock | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < -90 || lat > 90) return null;
  const declination = solarDeclination(date) * DEG;
  const latitude = lat * DEG;
  const cosHour =
    Math.cos(SUNSET_ZENITH * DEG) /
      (Math.cos(latitude) * Math.cos(declination)) -
    Math.tan(latitude) * Math.tan(declination);
  if (cosHour < -1 || cosHour > 1) return null;
  const hourAngle = Math.acos(cosHour) / DEG;
  const utcMinutes =
    720 - 4 * lon - equationOfTimeMinutes(date) + hourAngle * 4;
  const local = utcMinutes + lon * 4;
  const minutes = ((local % 1440) + 1440) % 1440;
  return { minutes };
}

/** "4:32 pm" from minutes after local solar midnight. */
export function formatSunClock(minutes: number): string {
  const rounded = Math.round(minutes) % 1440;
  const safe = rounded < 0 ? rounded + 1440 : rounded;
  const hour24 = Math.floor(safe / 60);
  const mins = safe % 60;
  const suffix = hour24 >= 12 ? "pm" : "am";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${String(mins).padStart(2, "0")} ${suffix}`;
}

export function sunsetSentence(place: string, clock: SunClock | null): string {
  if (!clock) {
    return `The sun does not set in ${place} today.`;
  }
  return `Sunset in ${place} is ${formatSunClock(clock.minutes)} by the sun clock there.`;
}
