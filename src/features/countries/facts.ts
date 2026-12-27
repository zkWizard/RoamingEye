import { formatCapitalTime } from "./clock";
import type { CountryCityFacts } from "./atlas";
import { formatPopulation } from "./lookup";
import type { CountryFact } from "./types";

function fold(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function samePlace(a: string, b: string): boolean {
  return fold(a) === fold(b);
}

function moneyPhrase(currency: string): string {
  const trimmed = currency.trim();
  if (!trimmed) return "";
  if (!trimmed.includes(" ")) {
    return `The money is ${trimmed.toLowerCase()}.`;
  }
  return `The money is the ${trimmed}.`;
}

function languagePhrase(languages: string): string {
  const trimmed = languages.trim();
  if (!trimmed) return "";
  return `People speak ${trimmed}.`;
}

/** A few plain sentences a first-time visitor can read at a glance. */
export function countryFactLines(
  country: CountryFact,
  now: Date,
  cities: CountryCityFacts | null
): string[] {
  const lines: string[] = [country.knownFor];
  lines.push(
    `About ${formatPopulation(country.population)} people live in ${country.name}.`
  );
  const time = formatCapitalTime(now, country.timeZone);
  if (time === "Not available") {
    lines.push(`The capital is ${country.capital}.`);
  } else {
    lines.push(`The capital is ${country.capital}. It is ${time} there now.`);
  }
  const largest = cities?.largestCity?.trim() ?? "";
  if (largest && !samePlace(largest, country.capital)) {
    const pop =
      cities?.largestPop && cities.largestPop > 0
        ? ` About ${formatPopulation(cities.largestPop)} people live there.`
        : "";
    lines.push(`${largest} is the largest city.${pop}`);
  } else if (cities?.largestPop && cities.largestPop >= 1_000_000) {
    lines.push(
      `About ${formatPopulation(cities.largestPop)} people live in ${country.capital}.`
    );
  }
  const spoken = languagePhrase(country.languages);
  if (spoken) lines.push(`${spoken} ${moneyPhrase(country.currency)}`.trim());
  return lines;
}

export const COUNTRY_FACT_SOURCE =
  "Population figures are rounded from the World Bank. City sizes come from the globe's place list.";
