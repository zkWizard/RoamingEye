import { COUNTRIES } from "./data";
import type { Continent, CountryFact } from "./types";

const CONTINENTS: readonly Continent[] = [
  "Africa",
  "Asia",
  "Europe",
  "North America",
  "South America",
  "Oceania",
];

function fold(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function namesOf(country: CountryFact): string[] {
  return [country.name, country.capital, country.region, ...country.aliases];
}

/** Flag emoji from a two-letter country code. */
export function flagEmoji(iso2: string): string {
  const code = iso2.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return "";
  return String.fromCodePoint(
    0x1f1e6 + code.charCodeAt(0) - 65,
    0x1f1e6 + code.charCodeAt(1) - 65
  );
}

/** Everyday population, such as "124 million" or "5.2 million". */
export function formatPopulation(population: number): string {
  if (!Number.isFinite(population) || population < 0) return "Not listed";
  if (population >= 1_000_000_000) {
    return `${trimDecimal(population / 1_000_000_000)} billion`;
  }
  if (population >= 1_000_000) {
    return `${trimDecimal(population / 1_000_000)} million`;
  }
  if (population >= 1_000) {
    return `${trimDecimal(population / 1_000)} thousand`;
  }
  return String(Math.round(population));
}

function trimDecimal(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function allCountries(): readonly CountryFact[] {
  return COUNTRIES;
}

/** One-tap countries a first visit is likely to try. */
export const STARTER_COUNTRY_IDS = [
  "japan",
  "egypt",
  "brazil",
  "france",
  "australia",
  "kenya",
] as const;

export function starterCountries(): CountryFact[] {
  return STARTER_COUNTRY_IDS.map((id) => countryById(id)).filter(
    (country): country is CountryFact => country != null
  );
}

export function countriesOnContinent(
  continent: Continent | null
): CountryFact[] {
  if (!continent) return [...COUNTRIES];
  return COUNTRIES.filter((country) => country.continent === continent);
}

export function continentsCovered(): Continent[] {
  const seen = new Set(COUNTRIES.map((country) => country.continent));
  return CONTINENTS.filter((continent) => seen.has(continent));
}

/** Exact name, alias, or id. Used when search or a card jump names a country. */
export function findCountry(query: string): CountryFact | null {
  const needle = fold(query);
  if (!needle) return null;
  for (const country of COUNTRIES) {
    if (fold(country.id) === needle) return country;
    if (fold(country.name) === needle) return country;
    if (country.aliases.some((alias) => fold(alias) === needle)) return country;
  }
  return null;
}

export function countryById(id: string): CountryFact | null {
  return COUNTRIES.find((country) => country.id === id) ?? null;
}

/**
 * Filter the drawer list. A blank query returns every country.
 * Matches the country name, capital, region, and everyday aliases.
 */
export function searchCountries(query: string): CountryFact[] {
  const needle = fold(query);
  if (!needle) return [...COUNTRIES];
  const scored: { country: CountryFact; score: number }[] = [];
  for (const country of COUNTRIES) {
    let best = 0;
    for (const name of namesOf(country)) {
      const folded = fold(name);
      if (!folded) continue;
      if (folded === needle) best = Math.max(best, 300);
      else if (folded.startsWith(needle)) best = Math.max(best, 200);
      else if (folded.includes(needle)) best = Math.max(best, 100);
    }
    if (best > 0) scored.push({ country, score: best });
  }
  scored.sort(
    (a, b) => b.score - a.score || a.country.name.localeCompare(b.country.name)
  );
  return scored.map((row) => row.country);
}

export function nextCountry(
  currentId: string,
  pool: readonly CountryFact[] = COUNTRIES
): CountryFact {
  const list = pool.length > 0 ? pool : COUNTRIES;
  const index = list.findIndex((country) => country.id === currentId);
  const next = index < 0 ? 0 : (index + 1) % list.length;
  return list[next]!;
}

export function randomCountry(
  currentId: string,
  pool: readonly CountryFact[] = COUNTRIES,
  random: () => number = Math.random
): CountryFact {
  const list = (pool.length > 0 ? pool : COUNTRIES).filter(
    (country) => country.id !== currentId
  );
  const choices = list.length > 0 ? list : [...COUNTRIES];
  const index = Math.min(
    choices.length - 1,
    Math.max(0, Math.floor(random() * choices.length))
  );
  return choices[index]!;
}
