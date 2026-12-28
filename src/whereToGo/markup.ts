/**
 * Drawer HTML for Where should I go. Catalog text is escaped.
 */

import {
  BACK_TO_PLACES,
  FINDER_LEAD,
  FINDER_NOTE,
  formatTempRange,
  landedLine,
  placeTitle,
  placesCountLine,
} from "./copy";
import type { RankedPlace } from "./filter";
import {
  MONTH_NAMES,
  MONTH_SHORT,
  MOODS,
  moodLabel,
  type MoodId,
} from "./moods";

export interface FinderModel {
  month: number;
  mood: MoodId;
  places: readonly RankedPlace[];
}

export interface LandingModel {
  city: string;
  country: string;
  note: string;
  highC: number;
  lowC: number;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function monthButtons(active: number): string {
  return MONTH_SHORT.map((label, index) => {
    const month = index + 1;
    const pressed = month === active ? "true" : "false";
    const name = MONTH_NAMES[index];
    return `<button type="button" class="where-to-go__month" data-month="${month}" aria-pressed="${pressed}" aria-label="${name}">${label}</button>`;
  }).join("");
}

function moodButtons(active: MoodId): string {
  return MOODS.map((mood) => {
    const pressed = mood.id === active ? "true" : "false";
    return `<button type="button" class="where-to-go__mood" data-mood="${mood.id}" aria-pressed="${pressed}">${escapeHtml(mood.label)}</button>`;
  }).join("");
}

function placeCard(place: RankedPlace): string {
  const { destination, climate } = place;
  const title = placeTitle(destination.city, destination.country);
  return `<li><button type="button" class="where-to-go__card" data-fly="${escapeHtml(destination.id)}" data-place-id="${escapeHtml(destination.id)}"><span class="where-to-go__copy"><span class="where-to-go__place">${escapeHtml(title)}</span><span class="where-to-go__note">${escapeHtml(climate.note)}</span><span class="where-to-go__temps">${escapeHtml(formatTempRange(climate.highC, climate.lowC))}</span></span><span class="where-to-go__fly">Fly there</span></button></li>`;
}

function results(model: FinderModel): string {
  if (model.places.length === 0) {
    return `<p class="where-to-go__status">No close matches for ${escapeHtml(moodLabel(model.mood))} this month. Try another mood.</p>`;
  }
  return `<ul class="where-to-go__list">${model.places.map((place) => placeCard(place)).join("")}</ul>`;
}

/** Compact finder panel. */
export function renderWhereToGoDrawer(model: FinderModel): string {
  const monthName = MONTH_NAMES[model.month - 1] ?? "this month";
  const countLine = placesCountLine(model.places.length, monthName);
  return `<div class="where-to-go__panel" role="dialog" aria-modal="false" aria-labelledby="where-to-go-title"><div class="where-to-go__head"><div><h2 id="where-to-go-title" class="where-to-go__title">Where should I go?</h2><p class="where-to-go__lead">${escapeHtml(FINDER_LEAD)}</p><p class="where-to-go__fine">${escapeHtml(FINDER_NOTE)}</p></div><button type="button" class="where-to-go__close" data-close-finder aria-label="Close Where should I go">Close</button></div><div class="where-to-go__months" role="group" aria-label="Month">${monthButtons(model.month)}</div><div class="where-to-go__moods" role="group" aria-label="Weather mood">${moodButtons(model.mood)}</div><p class="where-to-go__count">${escapeHtml(countLine)}</p>${results(model)}</div>`;
}

/** Slim card after a flight, with a way back to the list. */
export function renderWhereToGoLanding(model: LandingModel): string {
  const title = landedLine(model.city, model.country);
  return `<div class="where-to-go__panel where-to-go__panel--landed" role="dialog" aria-modal="false" aria-labelledby="where-to-go-landed"><div class="where-to-go__head"><div><h2 id="where-to-go-landed" class="where-to-go__title">${escapeHtml(title)}</h2><p class="where-to-go__note">${escapeHtml(model.note)}</p><p class="where-to-go__temps">${escapeHtml(formatTempRange(model.highC, model.lowC))}</p></div><button type="button" class="where-to-go__close" data-close-finder aria-label="Close Where should I go">Close</button></div><div class="where-to-go__land-actions"><button type="button" class="where-to-go__back" data-back-finder>${escapeHtml(BACK_TO_PLACES)}</button></div></div>`;
}
