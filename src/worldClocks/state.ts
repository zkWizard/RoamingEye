/**
 * Which cities sit on the world clocks list. Your time stays put.
 * Other cities can be added or removed.
 */

import {
  cityById,
  findCityByName,
  STARTER_CITY_IDS,
  WORLD_CITIES,
  type WorldCity,
} from "./catalog";
import { viewerTimeZone } from "./clock";

export interface ClockCity extends WorldCity {
  local?: boolean;
}

export const CLOCKS_STORAGE_KEY = "roamingeye:world-clocks";

export function localClockCity(
  timeZone = viewerTimeZone(),
  cities: readonly WorldCity[] = WORLD_CITIES
): ClockCity {
  const match = cities.find((city) => city.timeZone === timeZone);
  return {
    id: "local",
    name: "Your time",
    timeZone,
    lat: match?.lat ?? 0,
    lon: match?.lon ?? 0,
    local: true,
  };
}

export function starterCities(
  local: ClockCity = localClockCity()
): ClockCity[] {
  const extras = STARTER_CITY_IDS.map((id) => cityById(id)).filter(
    (city): city is WorldCity =>
      city !== undefined && city.timeZone !== local.timeZone
  );
  return [local, ...extras];
}

export function addCity(
  list: readonly ClockCity[],
  city: WorldCity
): ClockCity[] {
  if (list.some((row) => row.id === city.id)) return [...list];
  if (list.some((row) => !row.local && row.name === city.name)) {
    return [...list];
  }
  return [...list, city];
}

export function removeCity(
  list: readonly ClockCity[],
  id: string
): ClockCity[] {
  if (id === "local") return [...list];
  return list.filter((row) => row.id !== id);
}

export function addCityByName(
  list: readonly ClockCity[],
  name: string
): ClockCity[] {
  const city = findCityByName(name);
  if (!city) return [...list];
  return addCity(list, city);
}

export function serializeCityIds(list: readonly ClockCity[]): string {
  return JSON.stringify(list.filter((row) => !row.local).map((row) => row.id));
}

export function restoreCities(
  raw: string | null,
  local: ClockCity = localClockCity()
): ClockCity[] {
  if (!raw) return starterCities(local);
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return starterCities(local);
    const extras: ClockCity[] = [];
    for (const id of parsed) {
      if (typeof id !== "string") continue;
      const city = cityById(id);
      if (!city) continue;
      if (city.timeZone === local.timeZone) continue;
      if (extras.some((row) => row.id === city.id)) continue;
      extras.push(city);
    }
    return [local, ...extras];
  } catch {
    return starterCities(local);
  }
}
