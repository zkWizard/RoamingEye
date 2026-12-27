import { parseCityList, type City } from "../lib/cities";
import type {
  Admin1Region,
  CountryIndex,
  RegionIndex,
} from "../lib/countryIndex";
import { fetchJson, isAbortError } from "../lib/net";
import {
  PLACE_WEATHER_TTL_MS,
  celsiusToFahrenheit,
  placeWeatherCacheKey,
  weatherLabelFromCode,
} from "../lib/placeWeather";
import {
  clockAt,
  daylightLine,
  instantOffsetHours,
  instantSummary,
  localTimeLine,
  nearestNamedCity,
  plainCountry,
  whatsHereSummary,
  whatsHereTitle,
  whatsHereView,
  type WhatsHereView,
} from "./whatsHere";

export interface WhatsHereSpot {
  lat: number;
  lon: number;
}

export interface WhatsHereLoadDeps {
  fetchJson?: (url: string, signal: AbortSignal) => Promise<unknown>;
  signal: AbortSignal;
  now?: number;
  onUpdate?: (view: WhatsHereView) => void;
  lookupCountry?: (lat: number, lon: number) => Promise<string | null>;
  lookupRegion?: (lat: number, lon: number) => Promise<string | null>;
}

interface LandGuess {
  country: string | null;
  region: string | null;
}

interface SpotWeather {
  line: string | null;
  offsetHours: number | null;
  sunrise: string | null;
  sunset: string | null;
  elevationM: number | null;
  tempC: number | null;
}

let citiesCache: Promise<City[]> | null = null;
let countryCache: Promise<CountryIndex> | null = null;
let adminCache: Promise<RegionIndex<Admin1Region>> | null = null;
const weatherCache = new Map<string, { at: number; weather: SpotWeather }>();

/**
 * Instant lines first, then country, city, weather, and a place name.
 * A failed source leaves a plain fallback in place. Region lookup does
 * not wait for the reverse name.
 */
export async function loadWhatsHere(
  spot: WhatsHereSpot,
  deps: WhatsHereLoadDeps
): Promise<WhatsHereView> {
  const now = deps.now ?? Date.now();
  const date = new Date(now);
  const fetchBody =
    deps.fetchJson ??
    ((url: string, next: AbortSignal) =>
      fetchJson<unknown>(url, { signal: next, retries: 1, timeoutMs: 8000 }));
  // A daily weather limit can ask the browser to wait half a minute.
  // Show the season line quickly instead of leaving the weather row blank.
  const fetchWeather =
    deps.fetchJson ??
    ((url: string, next: AbortSignal) =>
      fetchJson<unknown>(url, { signal: next, retries: 0, timeoutMs: 4000 }));

  let cities: City[] = [];
  let land: LandGuess = { country: null, region: null };
  let landReady = false;
  let landFailed = false;
  let reverseName: string | null = null;
  let weather: SpotWeather | null = null;
  let offsetHours = instantOffsetHours(spot.lon);

  const paint = (): WhatsHereView => {
    const nearest = nearestNamedCity(spot.lat, spot.lon, cities);
    const onLand = land.country !== null;
    const title = landFailed
      ? "This spot"
      : landReady
        ? whatsHereTitle({
            lat: spot.lat,
            lon: spot.lon,
            country: land.country,
            region: land.region,
            nearest,
            reverseName,
            elevationM: weather?.elevationM ?? null,
          })
        : nearest && nearest.distanceKm < 8
          ? nearest.city.country
            ? `${nearest.city.name}, ${plainCountry(nearest.city.country)}`
            : nearest.city.name
          : "Finding this place";
    const clock = clockAt(now, weather?.offsetHours ?? offsetHours);
    const time = clock
      ? localTimeLine(clock)
      : "Local time is not available right now.";
    const month = date.getUTCMonth() + 1;
    const view = whatsHereView({
      title,
      summary: landFailed
        ? "The place name did not load."
        : landReady
          ? whatsHereSummary({
              title,
              onLand,
              landKnown: true,
              nearestKm: nearest?.distanceKm ?? null,
              nearestName: nearest?.city.name ?? null,
              nearestLat: nearest?.city.lat ?? null,
              nearestLon: nearest?.city.lon ?? null,
              dayPart: clock?.dayPart ?? null,
              tempC: weather?.tempC ?? null,
              month,
              lat: spot.lat,
              lon: spot.lon,
              elevationM: weather?.elevationM ?? null,
            })
          : instantSummary(spot.lat, month, clock?.dayPart ?? null),
      time,
      weather: weather?.line ?? "",
      sun:
        weather?.sunrise || weather?.sunset
          ? daylightLine(
              spot.lat,
              spot.lon,
              date,
              clock,
              weather.sunrise,
              weather.sunset
            )
          : daylightLine(spot.lat, spot.lon, date, clock),
      lat: spot.lat,
      lon: spot.lon,
    });
    if (!deps.signal.aborted) deps.onUpdate?.(view);
    return view;
  };

  paint();

  const cityTask = loadCities(fetchBody)
    .then((list) => {
      cities = list;
      paint();
    })
    .catch((error: unknown) => {
      if (!isAbortError(error)) {
        console.warn("RoamingEye: what's here cities failed", error);
      }
    });

  const landTask = loadLand(spot, deps)
    .then(async (guess) => {
      land = guess;
      landReady = true;
      paint();
      if (deps.signal.aborted || !land.country) return;

      const regionTask = land.region
        ? Promise.resolve()
        : loadRegion(spot, deps)
            .then((region) => {
              if (region) {
                land = { ...land, region };
                paint();
              }
            })
            .catch((error: unknown) => {
              if (!isAbortError(error)) {
                console.warn("RoamingEye: what's here region failed", error);
              }
            });

      const reverseTask = reversePlaceName(spot, fetchBody, deps.signal)
        .then((name) => {
          reverseName = name;
          paint();
        })
        .catch((error: unknown) => {
          if (!isAbortError(error)) {
            console.warn("RoamingEye: what's here place name failed", error);
          }
        });

      await Promise.all([regionTask, reverseTask]);
    })
    .catch((error: unknown) => {
      landFailed = true;
      landReady = true;
      paint();
      if (!isAbortError(error)) {
        console.warn("RoamingEye: what's here land lookup failed", error);
      }
    });

  const weatherTask = loadSpotWeather(spot, fetchWeather, deps.signal, now)
    .then((next) => {
      weather = next;
      if (weather?.offsetHours !== null && weather?.offsetHours !== undefined) {
        offsetHours = weather.offsetHours;
      }
      paint();
    })
    .catch((error: unknown) => {
      paint();
      if (!isAbortError(error)) {
        console.warn("RoamingEye: what's here weather failed", error);
      }
    });

  await Promise.all([cityTask, landTask, weatherTask]);
  return paint();
}

export function parseSpotWeather(json: unknown): SpotWeather | null {
  if (!json || typeof json !== "object") return null;
  const row = json as Record<string, unknown>;
  const current =
    row.current && typeof row.current === "object"
      ? (row.current as Record<string, unknown>)
      : null;
  const daily =
    row.daily && typeof row.daily === "object"
      ? (row.daily as Record<string, unknown>)
      : null;
  const temp = asNumber(current?.temperature_2m);
  const code = asNumber(current?.weather_code);
  const wind = asNumber(current?.wind_speed_10m);
  const offsetSeconds = asNumber(row.utc_offset_seconds);
  const elevation = asNumber(row.elevation);
  const sky = code === null ? null : weatherLabelFromCode(code);
  let line: string | null = null;
  if (temp !== null) {
    const tempC = Math.round(temp);
    const tempF = celsiusToFahrenheit(tempC);
    const temps = `${tempC}°C (${tempF}°F)`;
    line = sky ? `${sky}, ${temps}` : temps;
    if (wind !== null && wind >= 30) line += ", with a strong wind";
  }
  return {
    line,
    offsetHours: offsetSeconds === null ? null : offsetSeconds / 3600,
    sunrise: firstString(daily?.sunrise),
    sunset: firstString(daily?.sunset),
    elevationM: elevation,
    tempC: temp,
  };
}

async function loadCities(
  fetchBody: (url: string, signal: AbortSignal) => Promise<unknown>
): Promise<City[]> {
  if (!citiesCache) {
    // Keep the shared list even if this tap is cancelled. A later tap
    // should not start the download again.
    const shared = new AbortController();
    citiesCache = fetchBody(`${baseUrl()}data/cities.json`, shared.signal)
      .then((json) => parseCityList(json))
      .catch((error: unknown) => {
        citiesCache = null;
        throw error;
      });
  }
  return citiesCache;
}

async function loadLand(
  spot: WhatsHereSpot,
  deps: WhatsHereLoadDeps
): Promise<LandGuess> {
  if (deps.lookupCountry) {
    return {
      country: await deps.lookupCountry(spot.lat, spot.lon),
      region: null,
    };
  }
  const country = await cachedCountryIndex();
  if (deps.signal.aborted) return { country: null, region: null };
  return { country: country.lookup(spot.lat, spot.lon), region: null };
}

async function loadRegion(
  spot: WhatsHereSpot,
  deps: WhatsHereLoadDeps
): Promise<string | null> {
  if (deps.lookupRegion) return deps.lookupRegion(spot.lat, spot.lon);
  const admin1 = await cachedAdminIndex();
  if (deps.signal.aborted) return null;
  return admin1.lookup(spot.lat, spot.lon)?.name ?? null;
}

async function cachedCountryIndex(): Promise<CountryIndex> {
  if (!countryCache) {
    countryCache = import("../lib/countryIndex")
      .then(({ loadCountryIndex }) => loadCountryIndex())
      .catch((error: unknown) => {
        countryCache = null;
        throw error;
      });
  }
  return countryCache;
}

async function cachedAdminIndex(): Promise<RegionIndex<Admin1Region>> {
  if (!adminCache) {
    adminCache = import("../lib/countryIndex")
      .then(({ loadAdmin1Index }) => loadAdmin1Index())
      .catch((error: unknown) => {
        adminCache = null;
        throw error;
      });
  }
  return adminCache;
}

export function reverseUrl(lat: number, lon: number): string {
  const coord = (value: number) => (Math.round(value * 1000) / 1000).toFixed(3);
  return (
    "https://nominatim.openstreetmap.org/reverse" +
    `?lat=${coord(lat)}&lon=${coord(lon)}&format=json&zoom=10&addressdetails=1`
  );
}

export function parseReverseName(json: unknown): string | null {
  if (!json || typeof json !== "object") return null;
  const row = json as Record<string, unknown>;
  const address =
    row.address && typeof row.address === "object"
      ? (row.address as Record<string, unknown>)
      : null;
  const named =
    asText(address?.city) ??
    asText(address?.town) ??
    asText(address?.village) ??
    asText(address?.municipality) ??
    asText(address?.county) ??
    asText(address?.state) ??
    asText(row.name);
  return named;
}

async function reversePlaceName(
  spot: WhatsHereSpot,
  fetchBody: (url: string, signal: AbortSignal) => Promise<unknown>,
  signal: AbortSignal
): Promise<string | null> {
  const url = reverseUrl(spot.lat, spot.lon);
  const host = new URL(url).hostname;
  if (host !== "nominatim.openstreetmap.org") return null;
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), 2500);
  const onAbort = () => timeout.abort();
  if (signal.aborted) timeout.abort();
  else signal.addEventListener("abort", onAbort);
  try {
    return parseReverseName(await fetchBody(url, timeout.signal));
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", onAbort);
  }
}

function asNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function asText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function firstString(value: unknown): string | null {
  if (!Array.isArray(value)) return null;
  const first = value[0];
  return typeof first === "string" && first ? first : null;
}

export function whatsHereWeatherUrl(lat: number, lon: number): string {
  const coord = (value: number) => (Math.round(value * 1000) / 1000).toFixed(3);
  return (
    "https://api.open-meteo.com/v1/forecast" +
    `?latitude=${coord(lat)}&longitude=${coord(lon)}` +
    "&current=temperature_2m,weather_code,wind_speed_10m" +
    "&daily=sunrise,sunset&forecast_days=1&timezone=auto"
  );
}

function baseUrl(): string {
  return import.meta.env.BASE_URL;
}

/** Test helper so a later case does not reuse a previous city list. */
export function clearWhatsHereCaches(): void {
  citiesCache = null;
  countryCache = null;
  adminCache = null;
  weatherCache.clear();
}

async function loadSpotWeather(
  spot: WhatsHereSpot,
  fetchWeather: (url: string, signal: AbortSignal) => Promise<unknown>,
  signal: AbortSignal,
  now: number
): Promise<SpotWeather | null> {
  const key = placeWeatherCacheKey(spot.lat, spot.lon);
  const cached = weatherCache.get(key);
  if (cached && now - cached.at <= PLACE_WEATHER_TTL_MS) {
    return cached.weather;
  }
  if (cached) weatherCache.delete(key);
  const json = await fetchWeather(
    whatsHereWeatherUrl(spot.lat, spot.lon),
    signal
  );
  const parsed = parseSpotWeather(json);
  if (parsed) weatherCache.set(key, { at: now, weather: parsed });
  return parsed;
}
