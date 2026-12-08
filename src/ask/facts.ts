/**
 * Short sentences built only from numbers the feeds already gave us.
 * Nothing here fetches, and nothing here guesses a missing number.
 */

export interface QuakeFact {
  lat: number;
  lon: number;
  magnitude: number;
  time: number;
  place: string | null;
}

export type FactWindow = "day" | "week";

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;

export function quakesInWindow(
  events: readonly QuakeFact[],
  now: number,
  window: FactWindow
): QuakeFact[] {
  const span = window === "week" ? WEEK_MS : DAY_MS;
  const start = now - span;
  return events.filter(
    (event) =>
      Number.isFinite(event.time) && event.time >= start && event.time <= now
  );
}

export function biggestQuake(events: readonly QuakeFact[]): QuakeFact | null {
  let best: QuakeFact | null = null;
  for (const event of events) {
    if (!Number.isFinite(event.magnitude)) continue;
    if (!best || event.magnitude > best.magnitude) best = event;
  }
  return best;
}

export function latestQuake(events: readonly QuakeFact[]): QuakeFact | null {
  let best: QuakeFact | null = null;
  for (const event of events) {
    if (!best || event.time > best.time) best = event;
  }
  return best;
}

function windowWords(window: FactWindow): string {
  return window === "week" ? "in the last 7 days" : "in the last 24 hours";
}

function magnitudeWords(value: number): string {
  return value.toFixed(1);
}

export function quakeCountSentence(count: number, window: FactWindow): string {
  const when = windowWords(window);
  if (count === 0) {
    return `No earthquakes of magnitude 4.5 or larger ${when}.`;
  }
  const noun = count === 1 ? "earthquake" : "earthquakes";
  return `${count} ${noun} of magnitude 4.5 or larger ${when}.`;
}

export function quakeBiggestSentence(
  quake: QuakeFact | null,
  window: FactWindow
): string {
  const when = windowWords(window);
  if (!quake) {
    return `No earthquakes of magnitude 4.5 or larger ${when}.`;
  }
  const size = magnitudeWords(quake.magnitude);
  const where = quake.place?.trim();
  if (where) {
    return `The biggest quake ${when} is magnitude ${size}, ${where}.`;
  }
  return `The biggest quake ${when} is magnitude ${size}.`;
}

export function fireCountSentence(
  count: number,
  place: string,
  boxed: boolean
): string {
  const where = boxed ? `in the map box for ${place}` : `in ${place}`;
  if (count === 0) return `No fire hot spots ${where} in this pass.`;
  const noun = count === 1 ? "fire hot spot" : "fire hot spots";
  return `${count.toLocaleString("en-US")} ${noun} ${where}.`;
}

const RAIN_WORDS: Record<number, string> = {
  51: "light drizzle",
  53: "drizzle",
  55: "heavy drizzle",
  56: "freezing drizzle",
  57: "freezing drizzle",
  61: "light rain",
  63: "rain",
  65: "heavy rain",
  66: "freezing rain",
  67: "freezing rain",
  80: "light showers",
  81: "showers",
  82: "heavy showers",
  95: "a thunderstorm",
  96: "a thunderstorm with hail",
  99: "a thunderstorm with hail",
};

const SKY_WORDS: Record<number, string> = {
  0: "clear",
  1: "mainly clear",
  2: "partly cloudy",
  3: "overcast",
  45: "fog",
  48: "fog",
  71: "light snow",
  73: "snow",
  75: "heavy snow",
  77: "snow grains",
  85: "light snow showers",
  86: "snow showers",
};

export interface CurrentWeather {
  temperatureC: number | null;
  code: number | null;
  precipitationMm: number | null;
  windKmh: number | null;
  windFromDeg: number | null;
  timeMs: number | null;
}

export function currentWeatherUrl(lat: number, lon: number): string {
  const coord = (value: number) => (Math.round(value * 1000) / 1000).toFixed(3);
  return (
    "https://api.open-meteo.com/v1/forecast" +
    `?latitude=${coord(lat)}&longitude=${coord(lon)}` +
    "&current=temperature_2m,weather_code,precipitation,wind_speed_10m,wind_direction_10m" +
    "&wind_speed_unit=kmh&timezone=auto"
  );
}

function asNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/**
 * Open-Meteo `current.time` is local when the request asked for `timezone=auto`.
 * `utc_offset_seconds` turns that clock into UTC.
 */
export function weatherTimeMs(
  time: unknown,
  offsetSeconds: number | null
): number | null {
  if (typeof time !== "string" || !time.trim()) return null;
  const trimmed = time.trim();
  if (/[zZ]$|[+-]\d{2}:?\d{2}$/.test(trimmed)) {
    const parsed = Date.parse(trimmed);
    return Number.isFinite(parsed) ? parsed : null;
  }
  const parsed = Date.parse(`${trimmed}Z`);
  if (!Number.isFinite(parsed)) return null;
  return parsed - (offsetSeconds ?? 0) * 1000;
}

export function parseCurrentWeather(json: unknown): CurrentWeather | null {
  if (!json || typeof json !== "object") return null;
  const row = json as Record<string, unknown>;
  const current = row.current;
  if (!current || typeof current !== "object") return null;
  const block = current as Record<string, unknown>;
  const weather: CurrentWeather = {
    temperatureC: asNumber(block.temperature_2m),
    code: asNumber(block.weather_code),
    precipitationMm: asNumber(block.precipitation),
    windKmh: asNumber(block.wind_speed_10m),
    windFromDeg: asNumber(block.wind_direction_10m),
    timeMs: weatherTimeMs(block.time, asNumber(row.utc_offset_seconds)),
  };
  if (
    weather.temperatureC === null &&
    weather.code === null &&
    weather.windKmh === null
  ) {
    return null;
  }
  return weather;
}

function tempWords(temperatureC: number | null): string {
  if (temperatureC === null) return "";
  return `, ${Math.round(temperatureC)}°C`;
}

export function rainSentence(
  place: string,
  weather: CurrentWeather
): string | null {
  const code = weather.code;
  const rainWord = code === null ? null : (RAIN_WORDS[code] ?? null);
  const wet =
    rainWord !== null ||
    (weather.precipitationMm !== null && weather.precipitationMm > 0);
  if (code === null && weather.precipitationMm === null) return null;
  if (wet) {
    const sky = rainWord ?? "rain";
    return `Yes. ${place} has ${sky}${tempWords(weather.temperatureC)}.`;
  }
  const sky = code === null ? "dry" : (SKY_WORDS[code] ?? "dry");
  return `No. ${place} is ${sky}${tempWords(weather.temperatureC)}.`;
}

const COMPASS = [
  "the north",
  "the northeast",
  "the east",
  "the southeast",
  "the south",
  "the southwest",
  "the west",
  "the northwest",
] as const;

export function windFromWords(degrees: number): string {
  const index = Math.round(degrees / 45) % 8;
  const slot = index < 0 ? index + 8 : index;
  return COMPASS[slot] ?? "the north";
}

export function windSentence(
  place: string,
  weather: CurrentWeather
): string | null {
  if (weather.windKmh === null) return null;
  const speed = Math.round(weather.windKmh);
  if (weather.windFromDeg === null) {
    return `${place} wind is ${speed} km/h.`;
  }
  return `${place} wind is ${speed} km/h from ${windFromWords(weather.windFromDeg)}.`;
}

export function issSentence(where: string): string {
  const place = where.endsWith("Ocean") ? `the ${where}` : where;
  return `The space station is over ${place}.`;
}

const SHORT_COUNTRY: Record<string, string> = {
  "United States of America": "the United States",
  "United Kingdom": "the United Kingdom",
  "Russian Federation": "Russia",
  "Democratic Republic of the Congo": "the Democratic Republic of the Congo",
};

export function countryWords(name: string): string {
  return SHORT_COUNTRY[name] ?? name;
}

export interface GreennessSide {
  label: string;
  value: string | null;
}

export function greennessSentence(
  place: string,
  earlier: GreennessSide,
  later: GreennessSide
): string {
  if (earlier.value && later.value) {
    return `${place} greenness was ${earlier.value} in ${earlier.label} and ${later.value} in ${later.label}.`;
  }
  if (earlier.value) {
    return `${place} greenness was ${earlier.value} in ${earlier.label}. ${later.label} has no reading.`;
  }
  if (later.value) {
    return `${place} greenness was ${later.value} in ${later.label}. ${earlier.label} has no reading.`;
  }
  return `No greenness reading for ${place} in ${earlier.label} or ${later.label}.`;
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function monthLabel(year: number, month: number): string {
  const name = MONTHS[month - 1] ?? "that month";
  return `${name} ${year}`;
}

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** "7 Dec 2026" from YYYY-MM-DD, or null when the text is not a day. */
export function dayPhrase(iso: string | null): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? "");
  if (!match) return null;
  const name = SHORT_MONTHS[Number(match[2]) - 1];
  if (!name) return null;
  return `${Number(match[3])} ${name} ${match[1]}`;
}

/** "USGS, last hour" from a feed timestamp. */
export function sourceAge(
  source: string,
  now: number,
  at: number | null
): string {
  if (at === null || !Number.isFinite(at)) return source;
  const minutes = Math.round((now - at) / 60000);
  if (!Number.isFinite(minutes) || minutes < 0) return source;
  if (minutes <= 70) return `${source}, last hour`;
  if (minutes < 60 * 24) {
    const hours = Math.max(2, Math.round(minutes / 60));
    return `${source}, ${hours} hours ago`;
  }
  const days = Math.round(minutes / (60 * 24));
  if (days <= 1) return `${source}, yesterday`;
  return `${source}, ${days} days ago`;
}
