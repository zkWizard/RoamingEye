/**
 * Drawer HTML for Where should I go. Catalog text is escaped.
 */

import {
  formatTempRange,
  FINDER_NOTE,
  weatherBadge,
  weatherLine,
} from "./copy";
import type { RankedPlace } from "./filter";
import { MONTH_SHORT, MOODS, moodLabel, type MoodId } from "./moods";

export interface FinderModel {
  month: number;
  mood: MoodId;
  places: readonly RankedPlace[];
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
    return `<button type="button" class="where-to-go__month" data-month="${month}" aria-pressed="${pressed}">${label}</button>`;
  }).join("");
}

function moodButtons(active: MoodId): string {
  return MOODS.map((mood) => {
    const pressed = mood.id === active ? "true" : "false";
    return `<button type="button" class="where-to-go__mood" data-mood="${mood.id}" aria-pressed="${pressed}">${escapeHtml(mood.label)}</button>`;
  }).join("");
}

function placeCard(place: RankedPlace, mood: MoodId): string {
  const { destination, climate } = place;
  const title = `${destination.city}, ${destination.country}`;
  return `<li class="where-to-go__card" data-place-id="${escapeHtml(destination.id)}"><div class="where-to-go__copy"><p class="where-to-go__place">${escapeHtml(title)}</p><p class="where-to-go__temps">${escapeHtml(formatTempRange(climate.highC, climate.lowC))}</p><p class="where-to-go__meta"><span class="where-to-go__badge">${escapeHtml(weatherBadge(mood, climate.rain))}</span><span class="where-to-go__rain">${escapeHtml(weatherLine(climate.rain))}</span></p><p class="where-to-go__note">${escapeHtml(climate.note)}</p></div><button type="button" class="where-to-go__fly" data-fly="${escapeHtml(destination.id)}">Fly there</button></li>`;
}

function results(model: FinderModel): string {
  if (model.places.length === 0) {
    return `<p class="where-to-go__status">No close matches for ${escapeHtml(moodLabel(model.mood))} this month. Try another mood.</p>`;
  }
  return `<ul class="where-to-go__list">${model.places.map((place) => placeCard(place, model.mood)).join("")}</ul>`;
}

/** Compact finder panel. */
export function renderWhereToGoDrawer(model: FinderModel): string {
  const count = model.places.length;
  const countLine =
    count === 1 ? "1 place fits this month" : `${count} places fit this month`;
  return `<div class="where-to-go__panel" role="dialog" aria-modal="false" aria-labelledby="where-to-go-title"><div class="where-to-go__head"><div><h2 id="where-to-go-title" class="where-to-go__title">Where should I go?</h2><p class="where-to-go__lead">${escapeHtml(FINDER_NOTE)}</p></div><button type="button" class="where-to-go__close" data-close-finder aria-label="Close Where should I go">Close</button></div><div class="where-to-go__months" role="group" aria-label="Month">${monthButtons(model.month)}</div><div class="where-to-go__moods" role="group" aria-label="Weather mood">${moodButtons(model.mood)}</div><p class="where-to-go__count">${escapeHtml(countLine)}</p>${results(model)}</div>`;
}
