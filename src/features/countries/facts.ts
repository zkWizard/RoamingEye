import { formatCapitalTime } from "./clock";
import { formatPopulation } from "./lookup";
import type { CountryFact } from "./types";

function moneyPhrase(currency: string): string {
  const trimmed = currency.trim();
  if (!trimmed) return "";
  if (!trimmed.includes(",") && !trimmed.includes(" ")) {
    return `Money: ${trimmed.toLowerCase()}.`;
  }
  const parts = trimmed
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length <= 1) return `Money: ${trimmed}.`;
  if (parts.length === 2) return `Money: ${parts[0]} and ${parts[1]}.`;
  return `Money: ${parts.slice(0, -1).join(", ")}, and ${parts[parts.length - 1]}.`;
}

function languagePhrase(languages: string): string {
  const trimmed = languages.trim();
  if (!trimmed) return "";
  return `People speak ${trimmed}.`;
}

/** A few plain sentences a first-time visitor can read at a glance. */
export function countryFactLines(country: CountryFact, now: Date): string[] {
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
  const spoken = languagePhrase(country.languages);
  const money = moneyPhrase(country.currency);
  if (spoken || money) lines.push(`${spoken} ${money}`.trim());
  return lines;
}

export const COUNTRY_FACT_SOURCE =
  "Population figures are rounded from the World Bank.";
