import { greatCircleDistance } from "./geo";

export interface CityPoint {
  name: string;
  lat: number;
  lon: number;
  country: string | null;
}

export interface NearestCity {
  city: CityPoint;
  distanceKm: number;
}

/** Closest city on the list. The bundled list is a few hundred places. */
export function nearestCity(
  lat: number,
  lon: number,
  cities: readonly CityPoint[]
): NearestCity | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  let best: NearestCity | null = null;
  for (const city of cities) {
    if (!Number.isFinite(city.lat) || !Number.isFinite(city.lon)) continue;
    const distanceKm = greatCircleDistance(lat, lon, city.lat, city.lon) / 1000;
    if (!best || distanceKm < best.distanceKm) best = { city, distanceKm };
  }
  return best;
}

/** "820 km from Tokyo, Japan", or "At Tokyo, Japan" when it is the same place. */
export function distanceFromCityPhrase(nearest: NearestCity): string {
  const where = nearest.city.country
    ? `${nearest.city.name}, ${nearest.city.country}`
    : nearest.city.name;
  if (nearest.distanceKm < 1) return `At ${where}`;
  const km =
    nearest.distanceKm >= 10
      ? String(Math.round(nearest.distanceKm))
      : nearest.distanceKm.toFixed(1);
  return `${km} km from ${where}`;
}
