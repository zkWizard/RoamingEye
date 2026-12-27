import { COUNTRIES } from "./data";
import type { CountryFact } from "./types";
import { countryLandFix, viewFromFix, type CountryView } from "./view";
import type { PlaceFix } from "../../lib/search/outline";

export interface CountryAtlas {
  fixFor(country: CountryFact): PlaceFix | null;
  viewFor(country: CountryFact): CountryView | null;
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

/** Build country outlines from the globe's own border file. */
export function buildCountryAtlas(geojson: unknown): CountryAtlas {
  const fixes = new Map<string, PlaceFix>();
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
    const fix = geometry ? countryLandFix(geometry) : null;
    if (!fix) continue;
    fixes.set(country.id, fix);
    views.set(country.id, viewFromFix(fix));
  }
  return {
    fixFor(country) {
      return fixes.get(country.id) ?? null;
    },
    viewFor(country) {
      return views.get(country.id) ?? null;
    },
  };
}

let atlasPromise: Promise<CountryAtlas> | undefined;

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load ${url}`);
  return response.json() as Promise<unknown>;
}

/** Load the bundled borders once. A failed load can try again later. */
export function loadCountryAtlas(
  base = import.meta.env.BASE_URL
): Promise<CountryAtlas> {
  atlasPromise ??= (async () => {
    try {
      const geojson = await fetchJson(`${base}data/countries.geojson`);
      return buildCountryAtlas(geojson);
    } catch (error) {
      atlasPromise = undefined;
      throw error;
    }
  })();
  return atlasPromise;
}

/** Test hook. */
export function resetCountryAtlas(): void {
  atlasPromise = undefined;
}
