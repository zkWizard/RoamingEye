import type { CountryCityFacts } from "./atlas";
import { COUNTRY_FACT_SOURCE, countryFactLines } from "./facts";
import { flagEmoji, starterCountries } from "./lookup";
import type { Continent, CountryFact } from "./types";

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export interface CountryDrawerModel {
  query: string;
  matches: readonly CountryFact[];
  selected: CountryFact | null;
  continent: Continent | null;
  now: Date;
  cities: CountryCityFacts | null;
}

const CONTINENTS: readonly Continent[] = [
  "Africa",
  "Asia",
  "Europe",
  "North America",
  "South America",
  "Oceania",
];

function countryChip(
  country: CountryFact,
  selectedId: string | null,
  starter: boolean
): string {
  const pressed = country.id === selectedId ? "true" : "false";
  const extra = starter ? " country-explorer__starter" : "";
  return `<button type="button" class="country-explorer__match${extra}" role="listitem" data-country-id="${escapeHtml(country.id)}" aria-pressed="${pressed}"><span class="country-explorer__flag" aria-hidden="true">${escapeHtml(flagEmoji(country.iso2))}</span> ${escapeHtml(country.name)}</button>`;
}

function matchButtons(
  matches: readonly CountryFact[],
  selectedId: string | null,
  query: string,
  continent: Continent | null
): string {
  if (query.trim() && matches.length === 0) {
    return `<p class="country-explorer__empty">No country matches that search.</p>`;
  }
  const showList = Boolean(query.trim() || continent);
  if (!showList) return "";
  return `<div class="country-explorer__matches is-filtered" role="list">${matches
    .map((country) => countryChip(country, selectedId, false))
    .join("")}</div>`;
}

function starterRow(selectedId: string | null): string {
  return `<div class="country-explorer__starters" role="list">${starterCountries()
    .map((country) => countryChip(country, selectedId, true))
    .join("")}</div>`;
}

function continentRow(active: Continent | null): string {
  return `<div class="country-explorer__continents" role="list">${CONTINENTS.map(
    (continent) => {
      const pressed = continent === active ? "true" : "false";
      return `<button type="button" class="country-explorer__continent" role="listitem" data-continent="${escapeHtml(continent)}" aria-pressed="${pressed}">${escapeHtml(continent)}</button>`;
    }
  ).join("")}</div>`;
}

function searchField(query: string): string {
  return `<label class="country-explorer__search">
      <span class="country-explorer__search-label">Find a country</span>
      <input class="country-explorer__input" type="search" data-country-search value="${escapeHtml(query)}" placeholder="Country or capital" autocomplete="off" />
    </label>`;
}

function browseBlock(model: CountryDrawerModel): string {
  const selectedId = model.selected?.id ?? null;
  const searching = Boolean(model.query.trim());
  const parts: string[] = [];
  if (!model.selected && !searching) {
    parts.push(`<p class="country-explorer__pick-label">Try one of these</p>`);
  }
  if (!searching) parts.push(starterRow(selectedId));
  parts.push(searchField(model.query));
  if (searching) {
    parts.push(matchButtons(model.matches, selectedId, model.query, null));
    return parts.join("\n    ");
  }
  if (!model.selected || model.continent) {
    parts.push(continentRow(model.continent));
  }
  if (model.continent) {
    parts.push(
      matchButtons(model.matches, selectedId, model.query, model.continent)
    );
  }
  return parts.join("\n    ");
}

function factList(lines: readonly string[]): string {
  return `<ul class="country-explorer__facts">${lines
    .map(
      (line, index) =>
        `<li class="country-explorer__fact"${index === 2 ? " data-country-time-line" : ""}>${escapeHtml(line)}</li>`
    )
    .join("")}</ul>`;
}

function countryCard(
  country: CountryFact,
  now: Date,
  cities: CountryCityFacts | null
): string {
  const lines = countryFactLines(country, now, cities);
  return `<article class="country-explorer__card" aria-live="polite">
      <div class="country-explorer__identity">
        <p class="country-explorer__hero-flag" aria-hidden="true">${escapeHtml(flagEmoji(country.iso2))}</p>
        <div>
          <h3 class="country-explorer__name">${escapeHtml(country.name)}</h3>
          <p class="country-explorer__region">${escapeHtml(country.region)}</p>
        </div>
      </div>
      ${factList(lines)}
      <div class="country-explorer__actions">
        <button type="button" class="country-explorer__fly" data-fly-country>See ${escapeHtml(country.name)} on the globe</button>
        <button type="button" class="country-explorer__capital" data-fly-capital>See ${escapeHtml(country.capital)} up close</button>
        <button type="button" class="country-explorer__random" data-random-country>Surprise me</button>
        <button type="button" class="country-explorer__share" data-share-country>Share this spot</button>
        <button type="button" class="country-explorer__over-time" data-over-time-country>See it over time</button>
      </div>
      <p class="country-explorer__source">${escapeHtml(COUNTRY_FACT_SOURCE)}</p>
    </article>`;
}

/** Invite a first tap, then show one country card. Everyday words only. */
export function renderCountryDrawer(model: CountryDrawerModel): string {
  const selected = model.selected;
  const lead = selected
    ? "Pick another country, or look closer."
    : "Pick a country to see it on the globe.";
  return `<div class="country-explorer__panel" role="dialog" aria-modal="false" aria-labelledby="country-explorer-title">
    <div class="country-explorer__head">
      <div>
        <h2 id="country-explorer-title" class="country-explorer__title">Countries</h2>
        <p class="country-explorer__lead">${escapeHtml(lead)}</p>
      </div>
      <button type="button" class="country-explorer__close" data-close-countries aria-label="Close countries">Close</button>
    </div>
    ${selected ? countryCard(selected, model.now, model.cities) : ""}
    ${browseBlock(model)}
  </div>`;
}
