import { formatCapitalTime } from "./clock";
import { flagEmoji, formatPopulation } from "./lookup";
import type { CountryFact } from "./types";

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
  selected: CountryFact;
  now: Date;
}

function matchButtons(
  matches: readonly CountryFact[],
  selectedId: string,
  query: string
): string {
  if (matches.length === 0) {
    return `<p class="country-explorer__empty">No country matches that search.</p>`;
  }
  const filtered = query.trim() ? " is-filtered" : "";
  return `<div class="country-explorer__matches${filtered}" role="list">${matches
    .map((country) => {
      const pressed = country.id === selectedId ? "true" : "false";
      return `<button type="button" class="country-explorer__match" role="listitem" data-country-id="${escapeHtml(country.id)}" aria-pressed="${pressed}"><span class="country-explorer__flag" aria-hidden="true">${escapeHtml(flagEmoji(country.iso2))}</span> ${escapeHtml(country.name)}</button>`;
    })
    .join("")}</div>`;
}

function factRow(label: string, value: string): string {
  return `<div class="country-explorer__fact"><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`;
}

/** Country card plus the drawer filter. Everyday words only. */
export function renderCountryDrawer(model: CountryDrawerModel): string {
  const country = model.selected;
  const time = formatCapitalTime(model.now, country.timeZone);
  return `<div class="country-explorer__panel" role="dialog" aria-modal="false" aria-labelledby="country-explorer-title">
    <div class="country-explorer__head">
      <div>
        <h2 id="country-explorer-title" class="country-explorer__title">Countries</h2>
        <p class="country-explorer__lead">Quick facts for everyday travel curiosity.</p>
      </div>
      <button type="button" class="country-explorer__close" data-close-countries aria-label="Close countries">Close</button>
    </div>
    <label class="country-explorer__search">
      <span class="country-explorer__search-label">Find a country</span>
      <input class="country-explorer__input" type="search" data-country-search value="${escapeHtml(model.query)}" placeholder="Search by country or capital" autocomplete="off" />
    </label>
    ${matchButtons(model.matches, country.id, model.query)}
    <article class="country-explorer__card" aria-live="polite">
      <div class="country-explorer__identity">
        <p class="country-explorer__hero-flag" aria-hidden="true">${escapeHtml(flagEmoji(country.iso2))}</p>
        <div>
          <h3 class="country-explorer__name">${escapeHtml(country.name)}</h3>
          <p class="country-explorer__region">${escapeHtml(country.region)}</p>
        </div>
      </div>
      <dl class="country-explorer__facts">
        ${factRow("Capital", country.capital)}
        ${factRow("Local time", `${time} in ${country.capital}`)}
        ${factRow("Population", formatPopulation(country.population))}
        ${factRow("Languages", country.languages)}
        ${factRow("Money", country.currency)}
      </dl>
      <p class="country-explorer__known-label">What it is known for</p>
      <p class="country-explorer__known">${escapeHtml(country.knownFor)}</p>
      <div class="country-explorer__actions">
        <button type="button" class="country-explorer__fly" data-fly-capital>Fly to capital</button>
        <button type="button" class="country-explorer__share" data-share-country>Share this spot</button>
        <button type="button" class="country-explorer__over-time" data-over-time-country>See it over time</button>
        <button type="button" class="country-explorer__next" data-next-country>Next country</button>
        <button type="button" class="country-explorer__random" data-random-country>Random country</button>
      </div>
    </article>
  </div>`;
}
