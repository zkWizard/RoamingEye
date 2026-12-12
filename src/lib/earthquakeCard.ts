import {
  depthClass,
  magnitudeClass,
  type Earthquake,
  type MagnitudeClass,
} from "./earthquakes";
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

const SIZE_WORD: Record<MagnitudeClass, string> = {
  micro: "Micro",
  minor: "Minor",
  light: "Light",
  moderate: "Moderate",
  strong: "Strong",
  major: "Major",
  great: "Great",
};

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
  const number = magnitude.toFixed(1);
  const band = magnitudeClass(magnitude);
  if (!band) return number;
  return `${SIZE_WORD[band]}, magnitude ${number}`;
}

function depthAmount(depthKm: number): string {
  if (depthKm < 1) return "less than 1 km";
  const km = Math.round(depthKm);
  return km === 1 ? "1 km" : `${km} km`;
}

export function depthPhrase(depthKm: number): string {
  if (!Number.isFinite(depthKm)) return "Not reported";
  if (depthKm < 0) return "Above the surface";
  if (depthKm === 0) return "At the surface";
  const amount = depthAmount(depthKm);
  const band = depthClass(depthKm);
  if (band === "intermediate") return `Middle depth, ${amount} deep`;
  if (band === "deep") return `Deep, ${amount} deep`;
  return `Shallow, ${amount} deep`;
}

export function whenPhrase(timeMs: number, nowMs: number): string {
  if (!Number.isFinite(timeMs) || !Number.isFinite(nowMs)) {
    return "Time not reported";
  }
  const delta = nowMs - timeMs;
  const minutes = Math.round(Math.abs(delta) / 60_000);
  if (delta < -30_000) {
    if (minutes < 60) {
      return minutes === 1 ? "In 1 minute" : `In ${minutes} minutes`;
    }
    const hours = Math.round(minutes / 60);
    return hours === 1 ? "In 1 hour" : `In ${hours} hours`;
  }
  if (minutes < 1) return "Just now";
  if (minutes < 60) {
    return minutes === 1 ? "1 minute ago" : `${minutes} minutes ago`;
  }
  if (minutes < 36 * 60) {
    const hours = Math.round(minutes / 60);
    return hours === 1 ? "1 hour ago" : `${hours} hours ago`;
  }
  const days = Math.max(1, Math.round(minutes / (60 * 24)));
  return days === 1 ? "1 day ago" : `${days} days ago`;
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
        label: "Where",
        value: nearestCityPhrase(quake.place, quake.lat, quake.lon, cities),
      },
    ],
  };
}
