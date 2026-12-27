import { placeOver } from "../../ask/place";
import { withArticle } from "../../explore/copy";
import { countryWords } from "../../ask/facts";

export interface NamedCity {
  name: string;
  lat: number;
  lon: number;
  country: string | null;
}

const NEAR_CITY_KM = 280;

function wrapLon(lon: number): number {
  const wrapped = ((((lon + 180) % 360) + 360) % 360) - 180;
  return Object.is(wrapped, -0) ? 0 : wrapped;
}

function distanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = Math.PI / 180;
  const dLat = (lat2 - lat1) * toRad;
  const dLon = (lon2 - lon1) * toRad;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a)));
}

function nearestNamedCity(
  lat: number,
  lon: number,
  cities: readonly NamedCity[]
): { city: NamedCity; distanceKm: number } | null {
  let best: { city: NamedCity; distanceKm: number } | null = null;
  for (const city of cities) {
    if (!Number.isFinite(city.lat) || !Number.isFinite(city.lon)) continue;
    const km = distanceKm(lat, lon, city.lat, city.lon);
    if (!best || km < best.distanceKm) best = { city, distanceKm: km };
  }
  return best;
}

/**
 * What the station is flying over, in everyday words.
 * A nearby city wins. Otherwise land, a named sea, a coast, or an ocean.
 */
export function flyingOver(
  lat: number,
  lon: number,
  countryAt: (lat: number, lon: number) => string | null,
  cities: readonly NamedCity[] = []
): string {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return "Flying over Earth";
  }
  const near = nearestNamedCity(lat, wrapLon(lon), cities);
  if (near && near.distanceKm <= NEAR_CITY_KM) {
    const country = near.city.country
      ? countryWords(near.city.country)
      : countryAt(near.city.lat, near.city.lon);
    const plainCountry = country?.replace(/^the /, "") ?? "";
    const where = plainCountry
      ? `${near.city.name}, ${plainCountry}`
      : near.city.name;
    return `Near ${where}`;
  }
  return `Flying over ${withArticle(placeOver(lat, lon, countryAt))}`;
}
