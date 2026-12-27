/**
 * Live current weather for a searched or tapped place.
 * Open-Meteo is keyless and CORS-open. A failed lookup returns null so the
 * place card stays quiet.
 */

export const PLACE_WEATHER_TTL_MS = 10 * 60 * 1000;
export const PLACE_WEATHER_TIMEOUT_MS = 4000;
/** Wind at or above this speed is worth a short note on the card. */
export const PLACE_WEATHER_WIND_NOTE_KMH = 8;

const OPEN_METEO_FORECAST = "https://api.open-meteo.com/v1/forecast";

export interface LivePlaceWeather {
  temperatureC: number;
  weatherCode: number;
  windKmh: number | null;
  apparentC: number | null;
  isDay: boolean | null;
}

export interface PlaceWeatherFetchOptions {
  signal?: AbortSignal;
  now?: number;
  timeoutMs?: number;
  fetchJson?: (url: string, signal: AbortSignal) => Promise<unknown>;
}

interface CacheEntry {
  at: number;
  line: string;
}

const cache = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<string | null>>();
let active: AbortController | null = null;
let activeKey: string | null = null;
let activeToken: object | null = null;

/** Everyday sky words for WMO weather codes. Unknown codes stay unlabeled. */
const WEATHER_LABELS: Record<number, string> = {
  0: "Clear sky",
  1: "Mostly clear",
  2: "Partly cloudy",
  3: "Overcast",
  45: "Fog",
  48: "Fog",
  51: "Light rain",
  53: "Light rain",
  55: "Rain",
  56: "Freezing rain",
  57: "Freezing rain",
  61: "Light rain",
  63: "Rain",
  65: "Heavy rain",
  66: "Freezing rain",
  67: "Freezing rain",
  71: "Light snow",
  73: "Snow",
  75: "Heavy snow",
  77: "Snow",
  80: "Light rain",
  81: "Rain",
  82: "Heavy rain",
  85: "Light snow",
  86: "Snow",
  95: "Thunderstorm",
  96: "Thunderstorm",
  99: "Thunderstorm",
};

export function weatherLabelFromCode(code: number): string | null {
  if (!Number.isFinite(code)) return null;
  return WEATHER_LABELS[code] ?? null;
}

export function celsiusToFahrenheit(celsius: number): number {
  return Math.round((celsius * 9) / 5 + 32);
}

export function formatLivePlaceWeather(
  weather: LivePlaceWeather
): string | null {
  if (!Number.isFinite(weather.temperatureC)) return null;
  const tempC = Math.round(weather.temperatureC);
  const tempF = celsiusToFahrenheit(tempC);
  const sky = weatherLabelFromCode(weather.weatherCode);
  const temps = `${tempC}°C (${tempF}°F)`;
  const parts = sky ? [sky, temps] : [temps];
  if (
    weather.windKmh !== null &&
    Number.isFinite(weather.windKmh) &&
    weather.windKmh >= PLACE_WEATHER_WIND_NOTE_KMH
  ) {
    parts.push(`wind ${Math.round(weather.windKmh)} km/h`);
  }
  return parts.join(", ");
}

export function livePlaceWeatherUrl(lat: number, lon: number): string {
  const coord = (value: number) => (Math.round(value * 1000) / 1000).toFixed(3);
  return (
    `${OPEN_METEO_FORECAST}?latitude=${coord(lat)}&longitude=${coord(lon)}` +
    "&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,is_day" +
    "&temperature_unit=celsius&wind_speed_unit=kmh"
  );
}

export function placeWeatherCacheKey(lat: number, lon: number): string {
  const round = (value: number) => (Math.round(value * 10) / 10).toFixed(1);
  return `${round(lat)},${round(lon)}`;
}

export function parseLivePlaceWeather(json: unknown): LivePlaceWeather | null {
  if (!json || typeof json !== "object") return null;
  const current = (json as Record<string, unknown>).current;
  if (!current || typeof current !== "object") return null;
  const block = current as Record<string, unknown>;
  const temperatureC = asNumber(block.temperature_2m);
  const weatherCode = asNumber(block.weather_code);
  if (temperatureC === null || weatherCode === null) return null;
  const isDayRaw = asNumber(block.is_day);
  return {
    temperatureC,
    weatherCode,
    windKmh: asNumber(block.wind_speed_10m),
    apparentC: asNumber(block.apparent_temperature),
    isDay: isDayRaw === null ? null : isDayRaw === 1,
  };
}

export function clearLivePlaceWeatherCache(): void {
  cache.clear();
  inflight.clear();
}

export function abortLivePlaceWeather(): void {
  active?.abort();
  active = null;
  if (activeKey !== null) inflight.delete(activeKey);
  activeKey = null;
  activeToken = null;
}

/**
 * Current weather line for one coordinate. Cached nearby lookups skip the
 * network. A timeout, abort, or bad response returns null.
 */
export async function fetchLivePlaceWeather(
  lat: number,
  lon: number,
  options: PlaceWeatherFetchOptions = {}
): Promise<string | null> {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return null;
  }

  const now = options.now ?? Date.now();
  const key = placeWeatherCacheKey(lat, lon);
  const cached = cache.get(key);
  if (cached && now - cached.at <= PLACE_WEATHER_TTL_MS) {
    return cached.line;
  }
  if (cached) cache.delete(key);

  if (inflight.has(key)) {
    return await inflight.get(key)!;
  }

  abortLivePlaceWeather();
  const controller = new AbortController();
  active = controller;
  activeKey = key;
  const lookup = loadLivePlaceWeather(lat, lon, key, now, controller, options);
  const token = {};
  inflight.set(key, lookup);
  activeToken = token;
  try {
    return await lookup;
  } finally {
    if (activeToken === token) {
      inflight.delete(key);
      activeKey = null;
      activeToken = null;
    }
  }
}

async function loadLivePlaceWeather(
  lat: number,
  lon: number,
  key: string,
  now: number,
  controller: AbortController,
  options: PlaceWeatherFetchOptions
): Promise<string | null> {
  const timeoutMs = options.timeoutMs ?? PLACE_WEATHER_TIMEOUT_MS;
  const onOuterAbort = () => controller.abort();
  if (options.signal) {
    if (options.signal.aborted) controller.abort();
    else options.signal.addEventListener("abort", onOuterAbort);
  }

  let json: unknown;
  let settled = false;
  const fetchJson = options.fetchJson ?? defaultFetchJson;
  const pending = fetchJson(
    livePlaceWeatherUrl(lat, lon),
    controller.signal
  ).then(
    (value) => {
      json = value;
      settled = true;
    },
    () => {
      settled = true;
    }
  );

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      pending,
      new Promise<void>((resolve) => {
        timer = setTimeout(() => resolve(), timeoutMs);
      }),
    ]);
    // A busy frame can land the reply and the timer together. Keep a
    // response that already arrived instead of throwing it away.
    if (!settled) await Promise.resolve();
    if (json !== undefined) {
      const parsed = parseLivePlaceWeather(json);
      const line = parsed ? formatLivePlaceWeather(parsed) : null;
      if (!line) return null;
      cache.set(key, { at: now, line });
      return line;
    }
    if (!settled) controller.abort();
    return null;
  } catch {
    return null;
  } finally {
    if (timer !== undefined) clearTimeout(timer);
    options.signal?.removeEventListener("abort", onOuterAbort);
    if (active === controller) active = null;
  }
}

async function defaultFetchJson(
  url: string,
  signal: AbortSignal
): Promise<unknown> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

function asNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}
