import { parseCityList, type City } from "../lib/cities";
import { fetchJson, isAbortError } from "../lib/net";
import { fetchLivePlaceWeather } from "../lib/placeWeather";
import {
  parseWeatherBrief,
  placeWeatherUrl,
  type WeatherBrief,
} from "./placeBrief";
import {
  clockAt,
  daylightLine,
  instantOffsetHours,
  localTimeLine,
  nearestNamedCity,
  weatherFallback,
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

/**
 * Instant lines first, then country, city, weather, and a reverse name.
 * A failed source leaves the last good line in place.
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

  let cities: City[] = [];
  let land: LandGuess = { country: null, region: null };
  let landReady = false;
  let reverseName: string | null = null;
  let weather: WeatherBrief | null = null;
  let liveWeather: string | null = null;
  let offsetHours = instantOffsetHours(spot.lon);

  const paint = (): WhatsHereView => {
    const nearest = nearestNamedCity(spot.lat, spot.lon, cities);
    const onLand = land.country !== null;
    const title = landReady
      ? whatsHereTitle({
          lat: spot.lat,
          lon: spot.lon,
          country: land.country,
          region: land.region,
          nearest,
          reverseName,
        })
      : "This spot";
    const clock = clockAt(now, weather?.offsetHours ?? offsetHours);
    const time = clock
      ? localTimeLine(clock)
      : "Local time is not available right now.";
    const view = whatsHereView({
      title,
      summary: whatsHereSummary({
        title,
        onLand,
        nearestKm: nearest?.distanceKm ?? null,
        dayPart: clock?.dayPart ?? null,
        tempC: tempFromWeather(liveWeather ?? weather?.weather ?? null),
        month: date.getUTCMonth() + 1,
        lat: spot.lat,
      }),
      time,
      weather:
        liveWeather ??
        (weather?.weather
          ? `Right now, ${weather.weather}.`
          : weatherFallback(spot.lat, date.getUTCMonth() + 1, clock)),
      sun: weather?.sun ?? daylightLine(spot.lat, spot.lon, date, clock),
      lat: spot.lat,
      lon: spot.lon,
    });
    deps.onUpdate?.(view);
    return view;
  };

  paint();

  const cityTask = fetchBody(`${baseUrl()}data/cities.json`, deps.signal)
    .then((json) => {
      cities = parseCityList(json);
      paint();
    })
    .catch((error: unknown) => {
      if (!isAbortError(error)) {
        console.warn("RoamingEye: what's here cities failed", error);
      }
    });

  const landTask = loadLand(spot, deps)
    .then((guess) => {
      land = guess;
      landReady = true;
      paint();
    })
    .catch((error: unknown) => {
      landReady = true;
      paint();
      if (!isAbortError(error)) {
        console.warn("RoamingEye: what's here land lookup failed", error);
      }
    });

  const weatherTask = fetchBody(
    placeWeatherUrl(spot.lat, spot.lon),
    deps.signal
  )
    .then((json) => {
      weather = parseWeatherBrief(json, now);
      if (weather?.offsetHours !== null && weather?.offsetHours !== undefined) {
        offsetHours = weather.offsetHours;
      }
      paint();
    })
    .catch((error: unknown) => {
      if (!isAbortError(error)) {
        console.warn("RoamingEye: what's here weather failed", error);
      }
    });

  const liveWeatherTask = fetchLivePlaceWeather(spot.lat, spot.lon, {
    signal: deps.signal,
    now,
    fetchJson: fetchBody,
  }).then((line) => {
    liveWeather = line;
    paint();
  });

  await Promise.all([cityTask, landTask, weatherTask, liveWeatherTask]);
  if (deps.signal.aborted) return paint();

  try {
    reverseName = await reversePlaceName(spot, fetchBody, deps.signal);
    paint();
  } catch (error) {
    if (!isAbortError(error)) {
      console.warn("RoamingEye: what's here place name failed", error);
    }
  }

  if (!land.region) {
    try {
      const region = await loadRegion(spot, deps);
      if (region) {
        land = { ...land, region };
        paint();
      }
    } catch (error) {
      if (!isAbortError(error)) {
        console.warn("RoamingEye: what's here region failed", error);
      }
    }
  }

  return paint();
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
  const { loadCountryIndex } = await import("../lib/countryIndex");
  if (deps.signal.aborted) return { country: null, region: null };
  const country = await loadCountryIndex();
  return { country: country.lookup(spot.lat, spot.lon), region: null };
}

async function loadRegion(
  spot: WhatsHereSpot,
  deps: WhatsHereLoadDeps
): Promise<string | null> {
  if (deps.lookupRegion) return deps.lookupRegion(spot.lat, spot.lon);
  const { loadAdmin1Index } = await import("../lib/countryIndex");
  if (deps.signal.aborted) return null;
  const admin1 = await loadAdmin1Index();
  return admin1.lookup(spot.lat, spot.lon)?.name ?? null;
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
  return parseReverseName(await fetchBody(url, signal));
}

function tempFromWeather(phrase: string | null): number | null {
  if (!phrase) return null;
  const match = /(-?\d+)°C/.exec(phrase) ?? /^(-?\d+)/.exec(phrase);
  if (!match) return null;
  const value = Number(match[1]);
  return Number.isFinite(value) ? value : null;
}

function asText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function baseUrl(): string {
  return import.meta.env.BASE_URL;
}
