import { indefiniteArticle } from "./placeWords";
import { oceanAt, seaAt } from "../ask/ocean";
import { formatSunClock, sunsetLocal, type SunClock } from "../ask/sunset";
import { formatLatLng, greatCircleDistance } from "../lib/geo";
import { offsetFromLongitude } from "../lib/zoneClock";
import { equationOfTimeMinutes, solarDeclination } from "../lib/solar";
import type { CityPoint, NearestCity } from "../lib/nearestCity";
import { nearestCity } from "../lib/nearestCity";

/**
 * Plain words for a spot someone just tapped. Naming, clocks, daylight,
 * and the one-line summary live here. The card and the network do not.
 */

const DEG = Math.PI / 180;
const SUN_ZENITH = 90.833;
const KM_TO_MILES = 0.621371;
const NEAR_CITY_KM = 40;
const AT_CITY_KM = 8;
const FAR_FROM_LAND_MILES = 400;

const SHORT_COUNTRY: Record<string, string> = {
  "United States of America": "United States",
  "Russian Federation": "Russia",
};

/** Island and coastal cities the bundled list skips, used to name nearby water. */
export const OCEAN_MARKS: readonly CityPoint[] = [
  { name: "Honolulu", lat: 21.3069, lon: -157.8583, country: "United States" },
  { name: "Hilo", lat: 19.7297, lon: -155.09, country: "United States" },
  {
    name: "Papeete",
    lat: -17.5516,
    lon: -149.5585,
    country: "French Polynesia",
  },
  { name: "Suva", lat: -18.1416, lon: 178.4419, country: "Fiji" },
  { name: "Reykjavik", lat: 64.1466, lon: -21.9426, country: "Iceland" },
  { name: "Male", lat: 4.1755, lon: 73.5093, country: "Maldives" },
];

export type DayPart = "morning" | "afternoon" | "evening" | "night";

export interface WhatsHerePlaceInput {
  lat: number;
  lon: number;
  country: string | null;
  region: string | null;
  nearest: NearestCity | null;
  reverseName?: string | null;
}

export interface WhatsHereClock {
  hour24: number;
  minute: number;
  dayPart: DayPart;
  clock: string;
  offsetHours: number;
}

export interface WhatsHereView {
  kicker: string;
  title: string;
  summary: string;
  time: string;
  weather: string;
  sun: string;
  coords: string;
  zoomLabel: string;
  compareLabel: string;
  historyLabel: string;
}

export function plainCountry(name: string | null): string | null {
  if (!name) return null;
  return SHORT_COUNTRY[name] ?? name;
}

export function milesFromKm(km: number): number {
  if (!Number.isFinite(km) || km < 0) return 0;
  const miles = km * KM_TO_MILES;
  if (miles >= 100) return Math.round(miles / 10) * 10;
  if (miles >= 10) return Math.round(miles);
  return Math.round(miles * 10) / 10;
}

export function compassFrom(
  fromLat: number,
  fromLon: number,
  toLat: number,
  toLon: number
): string {
  const lat1 = fromLat * DEG;
  const lat2 = toLat * DEG;
  const dLon = (toLon - fromLon) * DEG;
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  const bearing = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  const dirs = [
    "north",
    "northeast",
    "east",
    "southeast",
    "south",
    "southwest",
    "west",
    "northwest",
  ];
  return dirs[Math.round(bearing / 45) % 8] ?? "north";
}

export function oceanDisplayName(lat: number, lon: number): string {
  const sea = seaAt(lat, lon);
  if (sea) return sea;
  const ocean = oceanAt(lat, lon);
  if (
    ocean === "Pacific Ocean" ||
    ocean === "Atlantic Ocean" ||
    ocean === "Indian Ocean"
  ) {
    if (lat >= 0) return `North ${ocean}`;
    return `South ${ocean}`;
  }
  return ocean;
}

export function nearestNamedCity(
  lat: number,
  lon: number,
  cities: readonly CityPoint[]
): NearestCity | null {
  return nearestCity(lat, lon, [...cities, ...OCEAN_MARKS]);
}

export function whatsHereTitle(input: WhatsHerePlaceInput): string {
  const country = plainCountry(input.country);
  const city = input.nearest;
  const reverse = input.reverseName?.trim() || null;

  if (country) {
    if (city && city.distanceKm < AT_CITY_KM) {
      const home = plainCountry(city.city.country) ?? country;
      return `${city.city.name}, ${home}`;
    }
    if (city && city.distanceKm <= NEAR_CITY_KM) {
      const home = plainCountry(city.city.country) ?? country;
      return `Near ${city.city.name}, ${home}`;
    }
    if (reverse && isPlainPlaceName(reverse)) return `${reverse}, ${country}`;
    if (input.region && isPlainPlaceName(input.region)) {
      return `${input.region}, ${country}`;
    }
    if (city && city.distanceKm < 180) {
      const home = plainCountry(city.city.country) ?? country;
      return `Near ${city.city.name}, ${home}`;
    }
    return country;
  }

  const water = oceanDisplayName(input.lat, input.lon);
  if (!city) return water;
  const miles = milesFromKm(city.distanceKm);
  if (city.distanceKm < 40) return `${water}, just off ${city.city.name}`;
  const dir = compassFrom(city.city.lat, city.city.lon, input.lat, input.lon);
  const mileWord = miles === 1 ? "mile" : "miles";
  return `${water}, ${miles} ${mileWord} ${dir} of ${city.city.name}`;
}

export function dayPartOf(hour24: number): DayPart {
  if (hour24 < 5) return "night";
  if (hour24 < 12) return "morning";
  if (hour24 < 17) return "afternoon";
  if (hour24 < 21) return "evening";
  return "night";
}

export function clockAt(
  nowMs: number,
  offsetHours: number
): WhatsHereClock | null {
  if (!Number.isFinite(nowMs) || !Number.isFinite(offsetHours)) return null;
  const shifted = new Date(nowMs + offsetHours * 3_600_000);
  const hour24 = shifted.getUTCHours();
  const minute = shifted.getUTCMinutes();
  let hour = hour24 % 12;
  if (hour === 0) hour = 12;
  return {
    hour24,
    minute,
    dayPart: dayPartOf(hour24),
    clock: `${hour}:${String(minute).padStart(2, "0")}`,
    offsetHours,
  };
}

export function localTimeLine(clock: WhatsHereClock): string {
  if (clock.hour24 === 0 && clock.minute === 0) {
    return "It's midnight here, night time.";
  }
  if (clock.hour24 === 12 && clock.minute === 0) {
    return "It's noon here, afternoon.";
  }
  if (clock.dayPart === "night") {
    return `It's ${clock.clock} at night.`;
  }
  return `It's ${clock.clock} in the ${clock.dayPart}.`;
}

export function sunriseLocal(
  lat: number,
  lon: number,
  date: Date
): SunClock | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < -90 || lat > 90) return null;
  const declination = solarDeclination(date) * DEG;
  const latitude = lat * DEG;
  const cosHour =
    Math.cos(SUN_ZENITH * DEG) / (Math.cos(latitude) * Math.cos(declination)) -
    Math.tan(latitude) * Math.tan(declination);
  if (cosHour < -1 || cosHour > 1) return null;
  const hourAngle = Math.acos(cosHour) / DEG;
  const utcMinutes =
    720 - 4 * lon - equationOfTimeMinutes(date) - hourAngle * 4;
  const local = utcMinutes + lon * 4;
  const minutes = ((local % 1440) + 1440) % 1440;
  return { minutes };
}

export function daylightLine(
  lat: number,
  lon: number,
  now: Date,
  clock: WhatsHereClock | null,
  sunriseIso?: string | null,
  sunsetIso?: string | null
): string {
  const rise =
    minutesFromIso(sunriseIso) ?? sunriseLocal(lat, lon, now)?.minutes ?? null;
  const set =
    minutesFromIso(sunsetIso) ?? sunsetLocal(lat, lon, now)?.minutes ?? null;
  if (rise === null && set === null) {
    if (lat >= 66.5 || lat <= -66.5) {
      return "The sun stays up or stays down for a long stretch here today.";
    }
    return "Sunrise and sunset times are not available right now.";
  }
  const up = rise === null ? null : formatSunClock(rise);
  const down = set === null ? null : formatSunClock(set);
  const nowMin = clock ? clock.hour24 * 60 + clock.minute : null;
  let sky = "";
  if (nowMin !== null && rise !== null && set !== null) {
    if (nowMin >= rise && nowMin < set) sky = "Daylight right now. ";
    else if (nowMin < rise) sky = "Still dark. ";
    else sky = "After sunset. ";
  }
  if (up && down) return `${sky}Sun up at ${up}, down at ${down}.`;
  if (up) return `${sky}Sun up at ${up}.`;
  return `${sky}Sun down at ${down}.`;
}

export function seasonWord(lat: number, month: number): string {
  const north = lat >= 0;
  const m = ((month - 1 + 12) % 12) + 1;
  if (Math.abs(lat) < 18) return "Warm season";
  const winter = north ? m === 12 || m <= 2 : m >= 6 && m <= 8;
  const spring = north ? m >= 3 && m <= 5 : m >= 9 && m <= 11;
  const summer = north ? m >= 6 && m <= 8 : m === 12 || m <= 2;
  if (winter) return "Winter";
  if (spring) return "Spring";
  if (summer) return "Summer";
  return "Autumn";
}

export function weatherFallback(
  lat: number,
  month: number,
  clock: WhatsHereClock | null
): string {
  const season = seasonWord(lat, month);
  const part = clock?.dayPart ?? "day";
  if (season === "Warm season") {
    return `Live weather is unavailable. ${indefiniteArticle(part)} ${part} in the warm belt, with the usual tropical daylight.`;
  }
  return `Live weather is unavailable. ${season} ${part} here, going by the season and the sun.`;
}

export function tempWord(celsius: number): string {
  if (celsius < 0) return "Freezing";
  if (celsius < 8) return "Cold";
  if (celsius < 16) return "Cool";
  if (celsius < 23) return "Mild";
  if (celsius < 29) return "Warm";
  return "Hot";
}

export function whatsHereSummary(input: {
  title: string;
  onLand: boolean;
  nearestKm: number | null;
  dayPart: DayPart | null;
  tempC: number | null;
  month: number;
  lat: number;
}): string {
  const part = input.dayPart ?? "day";
  if (!input.onLand) {
    const miles =
      input.nearestKm === null ? null : milesFromKm(input.nearestKm);
    if (miles === null || miles >= FAR_FROM_LAND_MILES) {
      return "Open ocean, far from land.";
    }
    return `${capitalize(part)} on the water, with land not far away.`;
  }
  const place = shortPlace(input.title);
  if (input.tempC !== null) {
    return `${tempWord(input.tempC)} ${part} in ${place}.`;
  }
  const season = seasonWord(input.lat, input.month);
  if (season === "Warm season") return `${capitalize(part)} in ${place}.`;
  return `${season} ${part} in ${place}.`;
}

export function quietCoords(lat: number, lon: number): string {
  return formatLatLng({ lat, lon });
}

export function instantOffsetHours(lon: number): number {
  return offsetFromLongitude(lon);
}

export function whatsHereView(input: {
  title: string;
  summary: string;
  time: string;
  weather: string;
  sun: string;
  lat: number;
  lon: number;
}): WhatsHereView {
  return {
    kicker: "What's here?",
    title: input.title,
    summary: input.summary,
    time: input.time,
    weather: input.weather,
    sun: input.sun,
    coords: quietCoords(input.lat, input.lon),
    zoomLabel: "Look closer",
    compareLabel: "Compare over time",
    historyLabel: "See history chart",
  };
}

export function distanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  return greatCircleDistance(lat1, lon1, lat2, lon2) / 1000;
}

function minutesFromIso(value: string | null | undefined): number | null {
  if (!value) return null;
  const match = /T(\d{2}):(\d{2})/.exec(value);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return hour * 60 + minute;
}

function isPlainPlaceName(name: string): boolean {
  return /^[\x20-\x7E]+$/.test(name);
}

function shortPlace(title: string): string {
  const near = /^Near ([^,]+)/.exec(title);
  if (near) return near[1];
  const first = title.split(",")[0]?.trim();
  return first || title;
}

function capitalize(value: string): string {
  if (!value) return value;
  return `${value[0].toUpperCase()}${value.slice(1)}`;
}
