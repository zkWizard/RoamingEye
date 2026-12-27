import { COMPARE_PRESETS } from "../lib/comparePresets";

export interface ComparePlaceSide {
  name: string;
  region: string;
  time: string;
  weather: string;
  sun: string;
  population: string;
  ready: boolean;
}

export interface ComparePlacesModel {
  left: ComparePlaceSide;
  right: ComparePlaceSide;
  difference: string;
  travel: string;
  takeaway: string;
  status: string;
  picking: boolean;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function presetMarkup(): string {
  const chips = COMPARE_PRESETS.map(
    (preset) =>
      `<button type="button" class="compare-places__preset" data-preset="${escapeHtml(preset.id)}">` +
      `<span class="compare-places__preset-title">${escapeHtml(preset.title)}</span>` +
      `<span class="compare-places__preset-hint">${escapeHtml(preset.hint)}</span>` +
      `</button>`
  ).join("");
  return (
    `<div class="compare-places__presets" role="group" aria-label="One tap city pairs">` +
    `<p class="compare-places__presets-label">Try a pair</p>` +
    `<div class="compare-places__preset-grid">${chips}</div>` +
    `</div>`
  );
}

function sideMarkup(side: ComparePlaceSide, index: 0 | 1): string {
  const slot = index === 0 ? "left" : "right";
  const fly = side.ready
    ? `<button type="button" class="compare-places__fly" data-fly="${slot}">Fly here</button>`
    : "";
  return (
    `<section class="compare-places__side" data-side="${slot}">` +
    `<div class="compare-places__who">` +
    `<div>` +
    `<h3 class="compare-places__name">${escapeHtml(side.name)}</h3>` +
    `<p class="compare-places__region">${escapeHtml(side.region)}</p>` +
    `</div>` +
    fly +
    `</div>` +
    `<p class="compare-places__time">${escapeHtml(side.time)}</p>` +
    `<p class="compare-places__weather">${escapeHtml(side.weather)}</p>` +
    `<p class="compare-places__sun">${escapeHtml(side.sun)}</p>` +
    `<p class="compare-places__population">${escapeHtml(side.population)}</p>` +
    `<label class="compare-places__pick">` +
    `<span>Pick another city</span>` +
    `<input class="compare-places__input" data-pick="${slot}" type="search" maxlength="80" placeholder="City name" autocomplete="off" />` +
    `</label>` +
    `</section>`
  );
}

/** Side-by-side card HTML. Names are escaped so a typed city cannot inject markup. */
export function renderComparePlacesCard(model: ComparePlacesModel): string {
  const picker = model.picking
    ? presetMarkup() +
      `<form class="compare-places__chooser" data-chooser>` +
      `<label>First city<input class="compare-places__input" name="placeA" type="search" maxlength="80" placeholder="Paris" autocomplete="off" /></label>` +
      `<label>Second city<input class="compare-places__input" name="placeB" type="search" maxlength="80" placeholder="Tokyo" autocomplete="off" /></label>` +
      `<button type="submit" class="compare-places__go">Compare</button>` +
      `</form>`
    : `<div class="compare-places__pair">${sideMarkup(model.left, 0)}${sideMarkup(model.right, 1)}</div>` +
      `<p class="compare-places__takeaway">${escapeHtml(model.takeaway)}</p>` +
      `<p class="compare-places__difference">${escapeHtml(model.difference)}</p>` +
      `<p class="compare-places__travel">${escapeHtml(model.travel)}</p>` +
      `<div class="compare-places__toolbar">` +
      `<button type="button" class="compare-places__both" data-show-both>Show both on globe</button>` +
      `<button type="button" class="compare-places__swap" data-swap>Swap</button>` +
      `</div>` +
      presetMarkup();
  const status = model.status
    ? `<p class="compare-places__status">${escapeHtml(model.status)}</p>`
    : "";
  return (
    `<div class="compare-places__head">` +
    `<h2 class="compare-places__title">Compare places</h2>` +
    `<button type="button" class="compare-places__close" data-close aria-label="Close comparison">Close</button>` +
    `</div>` +
    status +
    picker
  );
}

export function emptySide(name: string): ComparePlaceSide {
  return {
    name,
    region: "Looking up this place",
    time: "Local time is on the way",
    weather: "Weather is on the way",
    sun: "Sunrise and sunset are on the way",
    population: "Population is on the way",
    ready: false,
  };
}
