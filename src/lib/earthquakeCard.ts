import type { Earthquake } from "./earthquakes";
import {
  distanceFromCityPhrase,
  nearestCity,
  type CityPoint,
} from "./nearestCity";

export interface InspectFields {
  title: string;
  fields: { label: string; value: string }[];
  note?: string;
}

const COMPASS: Record<string, string> = {
  N: "north",
  NNE: "north-northeast",
  NE: "northeast",
  ENE: "east-northeast",
  E: "east",
  ESE: "east-southeast",
  SE: "southeast",
  SSE: "south-southeast",
  S: "south",
  SSW: "south-southwest",
  SW: "southwest",
  WSW: "west-southwest",
  W: "west",
  WNW: "west-northwest",
  NW: "northwest",
  NNW: "north-northwest",
};

const MONTHS = [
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

/**
 * USGS place strings look like "63 km SW of Kokopo, Papua New Guinea".
 * That distance is to the nearest named place in their gazetteer, which is
 * often a smaller town than the cities drawn on the globe.
 */
export function usgsNearestPlace(place: string | null): string | null {
  if (!place) return null;
  const match = /^(\d+(?:\.\d+)?)\s*km\s+([A-Za-z]{1,3})\s+of\s+(.+)$/i.exec(
    place.trim()
  );
  if (!match) return null;
  const km = Number(match[1]);
  const direction = COMPASS[match[2].toUpperCase()];
  const where = match[3].trim();
  if (!Number.isFinite(km) || !direction || !where) return null;
  const distance = km >= 10 ? String(Math.round(km)) : String(km);
  return `${distance} km ${direction} of ${where}`;
}

export function magnitudePhrase(magnitude: number): string {
  if (!Number.isFinite(magnitude)) return "Not reported";
  return magnitude.toFixed(1);
}

export function depthPhrase(depthKm: number): string {
  if (!Number.isFinite(depthKm)) return "Not reported";
  if (depthKm < 0) return "Above the surface";
  if (depthKm === 0) return "At the surface";
  if (depthKm < 1) return "Less than 1 km underground";
  const km = Math.round(depthKm);
  return km === 1 ? "1 km underground" : `${km} km underground`;
}

export function whenPhrase(timeMs: number, nowMs: number): string {
  if (!Number.isFinite(timeMs)) return "Time not reported";
  const clock = utcClock(timeMs);
  if (!Number.isFinite(nowMs)) return clock;
  const delta = nowMs - timeMs;
  const minutes = Math.round(Math.abs(delta) / 60_000);
  if (delta < -30_000) {
    if (minutes < 60) return `In ${minutes} min, ${clock}`;
    const hours = Math.round(minutes / 60);
    return `In ${hours} ${hours === 1 ? "hour" : "hours"}, ${clock}`;
  }
  if (minutes < 1) return `Just now, ${clock}`;
  if (minutes < 60) {
    const unit = minutes === 1 ? "minute" : "minutes";
    return `${minutes} ${unit} ago, ${clock}`;
  }
  if (minutes < 36 * 60) {
    const hours = Math.round(minutes / 60);
    const unit = hours === 1 ? "hour" : "hours";
    return `${hours} ${unit} ago, ${clock}`;
  }
  const days = Math.max(1, Math.round(minutes / (60 * 24)));
  const unit = days === 1 ? "day" : "days";
  return `${days} ${unit} ago, ${clock}`;
}

function utcClock(timeMs: number): string {
  const date = new Date(timeMs);
  let hour = date.getUTCHours();
  const suffix = hour >= 12 ? "pm" : "am";
  hour %= 12;
  if (hour === 0) hour = 12;
  const minute = String(date.getUTCMinutes()).padStart(2, "0");
  const month = MONTHS[date.getUTCMonth()] ?? "";
  return `${month} ${date.getUTCDate()}, ${hour}:${minute} ${suffix} UTC`;
}

export function nearestCityPhrase(
  place: string | null,
  lat: number,
  lon: number,
  cities: readonly CityPoint[] | null
): string {
  const reported = usgsNearestPlace(place);
  if (reported) return reported;
  if (cities && cities.length > 0) {
    const nearest = nearestCity(lat, lon, cities);
    if (nearest) return distanceFromCityPhrase(nearest);
  }
  const raw = place?.trim();
  return raw ? raw : "Not reported";
}

/** Plain-language card for one earthquake marker. */
export function earthquakeCard(
  quake: Earthquake,
  nowMs: number,
  cities: readonly CityPoint[] | null
): InspectFields {
  return {
    title: "Earthquake",
    fields: [
      { label: "Magnitude", value: magnitudePhrase(quake.magnitude) },
      { label: "Depth", value: depthPhrase(quake.depthKm) },
      { label: "When", value: whenPhrase(quake.time, nowMs) },
      {
        label: "Nearest city",
        value: nearestCityPhrase(quake.place, quake.lat, quake.lon, cities),
      },
    ],
  };
}
