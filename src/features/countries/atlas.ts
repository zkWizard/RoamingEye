import { parseCityList, type City } from "../../lib/cities";
import { COUNTRIES } from "./data";
import type { CountryFact } from "./types";
import { mainLandFix, viewFromFix, type CountryView } from "./view";

export interface CountryCityFacts {
  largestCity: string | null;
  largestPop: number | null;
}

export interface CountryAtlas {
  viewFor(country: CountryFact): CountryView | null;
  citiesFor(country: CountryFact): CountryCityFacts;
}

const PLACE_NAMES: Record<string, string> = {
  "united-states": "United States of America",
};

function fold(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function placeListName(country: CountryFact): string {
  return PLACE_NAMES[country.id] ?? country.name;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : null;
}

function cityFactsFromList(
  cities: readonly City[],
  country: CountryFact
): CountryCityFacts {
  const needle = fold(placeListName(country));
  const rows = cities.filter(
    (city) => city.country != null && fold(city.country) === needle
  );
  if (rows.length === 0) {
    return { largestCity: null, largestPop: null };
  }
  const ranked = [...rows].sort((a, b) => (b.pop ?? 0) - (a.pop ?? 0));
  const top = ranked[0]!;
  return {
    largestCity: top.name.replace(/\s+/g, " ").trim(),
    largestPop: top.pop,
  };
}

/** Build country views and city facts from the globe's own place files. */
export function buildCountryAtlas(
  geojson: unknown,
  citiesJson: unknown
): CountryAtlas {
  const views = new Map<string, CountryView>();
  const root = asRecord(geojson);
  const features = root && Array.isArray(root.features) ? root.features : [];
  const byName = new Map<string, unknown>();
  for (const feature of features) {
    const record = asRecord(feature);
    const properties = record ? asRecord(record.properties) : null;
    const name =
      properties && typeof properties.name === "string" ? properties.name : "";
    if (!name || !record) continue;
    byName.set(fold(name), record.geometry);
  }
  for (const country of COUNTRIES) {
    const geometry = byName.get(fold(placeListName(country)));
    const fix = geometry ? mainLandFix(geometry) : null;
    if (fix) views.set(country.id, viewFromFix(fix));
  }
  const cities = parseCityList(citiesJson);
  const cityFacts = new Map<string, CountryCityFacts>();
  for (const country of COUNTRIES) {
    cityFacts.set(country.id, cityFactsFromList(cities, country));
  }
  return {
    viewFor(country) {
      return views.get(country.id) ?? null;
    },
    citiesFor(country) {
      return (
        cityFacts.get(country.id) ?? { largestCity: null, largestPop: null }
      );
    },
  };
}

let atlasPromise: Promise<CountryAtlas> | undefined;

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load ${url}`);
  return response.json() as Promise<unknown>;
}

/** Load the bundled borders and city list once, on the first country open. */
export function loadCountryAtlas(
  base = import.meta.env.BASE_URL
): Promise<CountryAtlas> {
  atlasPromise ??= (async () => {
    const load = async (file: string): Promise<unknown> => {
      try {
        return await fetchJson(`${base}data/${file}`);
      } catch {
        return null;
      }
    };
    const [geojson, cities] = await Promise.all([
      load("countries.geojson"),
      load("cities.json"),
    ]);
    return buildCountryAtlas(geojson, cities);
  })();
  return atlasPromise;
}

/** Test hook. */
export function resetCountryAtlas(): void {
  atlasPromise = undefined;
}
