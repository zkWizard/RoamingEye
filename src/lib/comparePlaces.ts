import { greatCircleDistance } from "./geo";

/**
 * Wording and math for the everyday side-by-side place card.
 * Network and the card live elsewhere.
 */

const KM_PER_MILE = 1.609344;
/** Typical airliner cruise, used only for the plain flight-time estimate. */
const CRUISE_KMH = 800;

export type DayPart = "morning" | "afternoon" | "evening" | "night";

export interface LocalClock {
  clock: string;
  dayPart: DayPart;
  hour24: number;
  minute: number;
}

export function localClock(nowMs: number, offsetHours: number): LocalClock {
  const shifted = new Date(nowMs + offsetHours * 3_600_000);
  const hour24 = shifted.getUTCHours();
  const minute = shifted.getUTCMinutes();
  let hour = hour24 % 12;
  if (hour === 0) hour = 12;
  const suffix = hour24 >= 12 ? "pm" : "am";
  return {
    clock: `${hour}:${String(minute).padStart(2, "0")} ${suffix}`,
    dayPart: dayPartForHour(hour24),
    hour24,
    minute,
  };
}

export function dayPartForHour(hour24: number): DayPart {
  if (hour24 >= 5 && hour24 < 12) return "morning";
  if (hour24 >= 12 && hour24 < 17) return "afternoon";
  if (hour24 >= 17 && hour24 < 21) return "evening";
  return "night";
}

export function localTimeLine(clock: LocalClock): string {
  return `${clock.clock}, ${clock.dayPart}`;
}

function hourWords(hours: number): string {
  const abs = Math.abs(hours);
  let whole = Math.trunc(abs);
  let minutes = Math.round((abs - whole) * 60);
  if (minutes === 60) {
    whole += 1;
    minutes = 0;
  }
  if (minutes === 0) {
    return whole === 1 ? "1 hour" : `${whole} hours`;
  }
  if (minutes === 30) {
    if (whole === 0) return "half an hour";
    if (whole === 1) return "1 and a half hours";
    return `${whole} and a half hours`;
  }
  if (whole === 0) {
    return minutes === 1 ? "1 minute" : `${minutes} minutes`;
  }
  const hourWord = whole === 1 ? "hour" : "hours";
  const minuteWord = minutes === 1 ? "minute" : "minutes";
  return `${whole} ${hourWord} and ${minutes} ${minuteWord}`;
}

/**
 * "Tokyo is 8 hours ahead of Paris". Same clocks stay a same-time sentence.
 */
export function timeDifferenceWords(
  nameA: string,
  offsetA: number,
  nameB: string,
  offsetB: number
): string {
  const delta = offsetB - offsetA;
  if (Math.abs(delta) < 1 / 60) {
    return `${nameA} and ${nameB} keep the same time`;
  }
  const gap = hourWords(delta);
  if (delta > 0) return `${nameB} is ${gap} ahead of ${nameA}`;
  return `${nameB} is ${gap} behind ${nameA}`;
}

export function distanceMiles(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  return greatCircleDistance(lat1, lon1, lat2, lon2) / 1000 / KM_PER_MILE;
}

export function flightMinutes(miles: number): number {
  const km = miles * KM_PER_MILE;
  return Math.max(0, Math.round((km / CRUISE_KMH) * 60));
}

export function formatMiles(miles: number): string {
  return Math.round(miles).toLocaleString("en-US");
}

export function formatFlightTime(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

/** "6,030 miles, about 12h 10m by plane" */
export function distanceFlightWords(miles: number): string {
  const rounded = Math.round(miles);
  if (rounded < 1) return "These two places are right next to each other";
  return `${formatMiles(rounded)} miles, about ${formatFlightTime(flightMinutes(rounded))} by plane`;
}

export function populationWords(count: number): string | null {
  if (!Number.isFinite(count) || count < 1) return null;
  const rounded = Math.round(count);
  if (rounded >= 1_000_000) {
    const millions = Math.round((rounded / 1_000_000) * 10) / 10;
    const text =
      millions >= 10 || Number.isInteger(millions)
        ? String(Math.round(millions * 10) / 10).replace(/\.0$/, "")
        : millions.toFixed(1);
    return `${text} million`;
  }
  if (rounded >= 10_000) {
    return `${Math.round(rounded / 1000).toLocaleString("en-US")} thousand`;
  }
  return rounded.toLocaleString("en-US");
}

export function regionFromDisplayName(
  displayName: string,
  placeName: string
): string {
  const parts = displayName
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) return "";
  const rest =
    parts[0].toLowerCase() === placeName.trim().toLowerCase()
      ? parts.slice(1)
      : parts;
  if (rest.length === 0) return "";
  if (rest.length === 1) return rest[0];
  const country = rest[rest.length - 1];
  const region = rest[rest.length - 2];
  if (!region || region.toLowerCase() === country.toLowerCase()) return country;
  return `${region}, ${country}`;
}

export function weatherLine(
  temperatureC: number | null,
  sky: string | null
): string {
  if (temperatureC === null && !sky) return "Weather is not in yet";
  const temp =
    temperatureC === null
      ? null
      : `${Math.round(temperatureC)}\u00b0C (${Math.round((temperatureC * 9) / 5 + 32)}\u00b0F)`;
  if (temp && sky) return `${temp}, ${sky}`;
  return temp ?? sky ?? "Weather is not in yet";
}

export function sunLine(sunrise: string | null, sunset: string | null): string {
  if (sunrise && sunset) return `Sunrise ${sunrise}, sunset ${sunset}`;
  if (sunrise) return `Sunrise ${sunrise}`;
  if (sunset) return `Sunset ${sunset}`;
  return "Sunrise and sunset are not in yet";
}

const SKY: Record<number, string> = {
  0: "clear skies",
  1: "mainly clear",
  2: "partly cloudy",
  3: "overcast",
  45: "foggy",
  48: "foggy",
  51: "light drizzle",
  53: "drizzle",
  55: "heavy drizzle",
  61: "light rain",
  63: "rain",
  65: "heavy rain",
  71: "light snow",
  73: "snow",
  75: "heavy snow",
  80: "light showers",
  81: "showers",
  82: "heavy showers",
  95: "a thunderstorm",
  96: "a thunderstorm with hail",
  99: "a thunderstorm with hail",
};

export function skyWords(code: number | null): string | null {
  if (code === null || !Number.isFinite(code)) return null;
  return SKY[code] ?? null;
}

export function clockFromLocalIso(value: string | null): string | null {
  if (!value) return null;
  const match = /T(\d{2}):(\d{2})/.exec(value);
  if (!match) return null;
  const hour24 = Number(match[1]);
  const minute = Number(match[2]);
  if (hour24 > 23 || minute > 59) return null;
  const suffix = hour24 >= 12 ? "pm" : "am";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${String(minute).padStart(2, "0")} ${suffix}`;
}
