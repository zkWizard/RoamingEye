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
const ICE_CITY_KM = 80;

const SHORT_COUNTRY: Record<string, string> = {
  "United States of America": "United States",
  "Russian Federation": "Russia",
};

const THE_COUNTRY = new Set([
  "United States",
  "United Kingdom",
  "Netherlands",
  "Philippines",
  "Bahamas",
  "Maldives",
  "Gambia",
  "Czech Republic",
  "Dominican Republic",
  "United Arab Emirates",
]);

/** Local or formal names that are a poor everyday title for the ice. */
const ICE_ALIASES = new Set(["kalaallit nunaat", "greenland", "antarctica"]);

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

interface RangeBox {
  name: string;
  south: number;
  north: number;
  west: number;
  east: number;
  /** Lowest height that still counts as these mountains, in metres. */
  minElevationM: number;
}

/**
 * Mountain cores only. A city in the same country, or a low valley beside
 * the range, stays outside. Height is checked before the name is used.
 */
const RANGES: readonly RangeBox[] = [
  {
    name: "the Alps",
    south: 45.6,
    north: 47.6,
    west: 6.0,
    east: 13.8,
    minElevationM: 900,
  },
  {
    name: "the Rockies",
    south: 36.5,
    north: 54.5,
    west: -116.8,
    east: -105.0,
    minElevationM: 1600,
  },
  {
    name: "the Himalayas",
    south: 27.4,
    north: 34.8,
    west: 76.0,
    east: 95.0,
    minElevationM: 2000,
  },
  {
    name: "the Andes",
    south: -52.0,
    north: 8.0,
    west: -78.8,
    east: -68.2,
    minElevationM: 2000,
  },
  {
    name: "the Cascades",
    south: 41.4,
    north: 49.0,
    west: -122.0,
    east: -120.7,
    minElevationM: 900,
  },
  {
    name: "the Pyrenees",
    south: 42.4,
    north: 43.1,
    west: -1.2,
    east: 2.6,
    minElevationM: 900,
  },
];

export type DayPart = "morning" | "afternoon" | "evening" | "night";

export interface WhatsHerePlaceInput {
  lat: number;
  lon: number;
  country: string | null;
  region: string | null;
  nearest: NearestCity | null;
  reverseName?: string | null;
  elevationM?: number | null;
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

export function countryInSentence(name: string): string {
  const plain = plainCountry(name) ?? name;
  return THE_COUNTRY.has(plain) ? `the ${plain}` : plain;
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
  // The Sea of Japan box reaches the Pacific coast east of Honshu.
  if (
    sea === "Sea of Japan" &&
    lon >= 140.2 &&
    lon <= 146 &&
    lat >= 33.5 &&
    lat <= 41.6
  ) {
    return "North Pacific Ocean";
  }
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

export function rangeAt(
  lat: number,
  lon: number,
  elevationM: number | null | undefined
): string | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (
    elevationM === null ||
    elevationM === undefined ||
    !Number.isFinite(elevationM)
  ) {
    return null;
  }
  for (const range of RANGES) {
    if (
      lat >= range.south &&
      lat <= range.north &&
      lon >= range.west &&
      lon <= range.east &&
      elevationM >= range.minElevationM
    ) {
      return range.name;
    }
  }
  return null;
}

export function iceTitle(
  country: string | null,
  lat: number,
  nearestKm: number | null
): string | null {
  const plain = plainCountry(country);
  const far = nearestKm === null || nearestKm >= ICE_CITY_KM;
  if (!far) return null;
  if (plain === "Antarctica" || lat <= -66.5) return "Antarctic ice";
  if (plain === "Greenland" && lat >= 66) return "Ice in Greenland";
  if (lat >= 75 && plain) return `Polar ice in ${countryInSentence(plain)}`;
  return null;
}

export function everydayPlaceName(name: string | null): string | null {
  if (!name) return null;
  const trimmed = name.trim();
  if (!trimmed) return null;
  if (ICE_ALIASES.has(trimmed.toLowerCase())) return null;
  return trimmed;
}

export function whatsHereTitle(input: WhatsHerePlaceInput): string {
  const country = plainCountry(input.country);
  const city = input.nearest;
  const reverse = everydayPlaceName(input.reverseName ?? null);
  const region = everydayPlaceName(input.region);

  if (country) {
    if (city && city.distanceKm < AT_CITY_KM) {
      const home = plainCountry(city.city.country) ?? country;
      return `${city.city.name}, ${home}`;
    }
    const ice = iceTitle(country, input.lat, city?.distanceKm ?? null);
    if (ice) return ice;
    if (city && city.distanceKm <= NEAR_CITY_KM) {
      const home = plainCountry(city.city.country) ?? country;
      return `Near ${city.city.name}, ${home}`;
    }
    const range = rangeAt(input.lat, input.lon, input.elevationM);
    if (range) return `${capitalize(range)}, ${country}`;
    if (reverse && isPlainPlaceName(reverse)) return `${reverse}, ${country}`;
    if (region && isPlainPlaceName(region)) {
      return `${region}, ${country}`;
    }
    if (city && city.distanceKm < 180) {
      const home = plainCountry(city.city.country) ?? country;
      return `Near ${city.city.name}, ${home}`;
    }
    return country;
  }

  return oceanDisplayName(input.lat, input.lon);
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

export function polarSunLine(lat: number, date: Date): string | null {
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) return null;
  const declination = solarDeclination(date) * DEG;
  const latitude = lat * DEG;
  const cosHour =
    Math.cos(SUN_ZENITH * DEG) / (Math.cos(latitude) * Math.cos(declination)) -
    Math.tan(latitude) * Math.tan(declination);
  if (cosHour > 1) return "The sun stays down here today.";
  if (cosHour < -1) return "The sun stays up here today.";
  return null;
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
  if (rise !== null && set !== null && rise === set) {
    return (
      polarSunLine(lat, now) ?? "The sun stays up or stays down here today."
    );
  }
  if (rise === null && set === null) {
    return (
      polarSunLine(lat, now) ??
      "Sunrise and sunset times are not available right now."
    );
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

export function tempWord(celsius: number): string {
  if (celsius < 0) return "Freezing";
  if (celsius < 8) return "Cold";
  if (celsius < 16) return "Cool";
  if (celsius < 23) return "Mild";
  if (celsius < 29) return "Warm";
  return "Hot";
}

export function instantSummary(
  lat: number,
  month: number,
  dayPart: DayPart | null
): string {
  const part = dayPart ?? "day";
  const season = seasonWord(lat, month);
  if (season === "Warm season") return `${capitalize(part)} here.`;
  return `${season} ${part} here.`;
}

export function whatsHereSummary(input: {
  title: string;
  onLand: boolean;
  landKnown: boolean;
  nearestKm: number | null;
  nearestName?: string | null;
  nearestLat?: number | null;
  nearestLon?: number | null;
  dayPart: DayPart | null;
  tempC: number | null;
  month: number;
  lat: number;
  lon: number;
  elevationM?: number | null;
}): string {
  const part = input.dayPart ?? "day";
  if (!input.landKnown) {
    return instantSummary(input.lat, input.month, input.dayPart);
  }
  if (!input.onLand) {
    return waterSummary(input);
  }
  if (
    input.title === "Antarctic ice" ||
    input.title === "Ice in Greenland" ||
    input.title.startsWith("Polar ice")
  ) {
    const cold =
      input.tempC !== null ? `${tempWord(input.tempC)} ${part}. ` : "";
    return `${cold}Ice and snow, far from any town.`.trim();
  }
  const place = shortPlace(input.title);
  const head =
    input.tempC !== null
      ? `${tempWord(input.tempC)} ${part} in ${place}.`
      : seasonPlaceLine(input.lat, input.month, part, place);
  const high = elevationNote(input.elevationM ?? null);
  return high ? `${head} ${high}` : head;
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

function waterSummary(input: {
  nearestKm: number | null;
  nearestName?: string | null;
  nearestLat?: number | null;
  nearestLon?: number | null;
  lat: number;
  lon: number;
  dayPart: DayPart | null;
  tempC: number | null;
}): string {
  const part = input.dayPart ?? "day";
  const weather =
    input.tempC !== null
      ? `${tempWord(input.tempC)} ${part} on the water. `
      : "";
  if (
    input.nearestKm === null ||
    !input.nearestName ||
    input.nearestLat === null ||
    input.nearestLat === undefined ||
    input.nearestLon === null ||
    input.nearestLon === undefined
  ) {
    return `${weather}Open water, far from any town.`.trim();
  }
  const miles = milesFromKm(input.nearestKm);
  const dir = compassFrom(
    input.nearestLat,
    input.nearestLon,
    input.lat,
    input.lon
  );
  const mileWord = miles === 1 ? "mile" : "miles";
  return `${weather}Open water, about ${miles} ${mileWord} ${dir} of ${input.nearestName}.`.trim();
}

function seasonPlaceLine(
  lat: number,
  month: number,
  part: string,
  place: string
): string {
  const season = seasonWord(lat, month);
  if (season === "Warm season") return `${capitalize(part)} in ${place}.`;
  return `${season} ${part} in ${place}.`;
}

function elevationNote(elevationM: number | null): string | null {
  if (
    elevationM === null ||
    !Number.isFinite(elevationM) ||
    elevationM < 1500
  ) {
    return null;
  }
  const feet = Math.round((elevationM * 3.28084) / 100) * 100;
  return `About ${feet.toLocaleString("en-US")} ft up.`;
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
  const first = title.split(",")[0]?.trim() || title;
  if (THE_COUNTRY.has(first)) return `the ${first}`;
  return first;
}

function capitalize(value: string): string {
  if (!value) return value;
  return `${value[0].toUpperCase()}${value.slice(1)}`;
}
