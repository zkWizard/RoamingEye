/**
 * Drawer HTML for Happening Now. Strings from the feeds are escaped.
 */

import {
  emptyDrawerMessage,
  PULSE_FILTERS,
  updatedAgo,
  type PulseFilter,
} from "./copy";
import {
  filterPulseItems,
  notesForFilter,
  type PulseItem,
  type PulseSnapshot,
} from "./aggregate";

export interface PulseDrawerModel {
  snapshot: PulseSnapshot | null;
  filter: PulseFilter;
  loading: boolean;
  now: number;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function filterTabs(active: PulseFilter): string {
  return PULSE_FILTERS.map((tab) => {
    const pressed = tab.id === active ? "true" : "false";
    return `<button type="button" class="happening-now__tab" data-filter="${tab.id}" aria-pressed="${pressed}">${escapeHtml(tab.label)}</button>`;
  }).join("");
}

function itemRow(item: PulseItem): string {
  return `<li class="happening-now__item" data-item-id="${escapeHtml(item.id)}"><div class="happening-now__copy"><span class="happening-now__pill happening-now__pill--${item.category}">${escapeHtml(item.pill)}</span><p class="happening-now__headline">${escapeHtml(item.headline)}</p></div><button type="button" class="happening-now__fly" data-fly="${escapeHtml(item.id)}">Fly there</button></li>`;
}

function notesBlock(notes: readonly string[]): string {
  if (notes.length === 0) return "";
  return `<ul class="happening-now__notes">${notes
    .map((note) => `<li class="happening-now__note">${escapeHtml(note)}</li>`)
    .join("")}</ul>`;
}

function body(model: PulseDrawerModel): string {
  if (model.loading && !model.snapshot) {
    return `<p class="happening-now__status">Checking what's happening now...</p>`;
  }
  if (!model.snapshot) {
    return `<p class="happening-now__status">The live feeds did not load. Try Refresh.</p>`;
  }
  const items = filterPulseItems(model.snapshot.items, model.filter);
  const notes = notesForFilter(
    model.snapshot.feeds,
    model.filter,
    items.length > 0
  );
  if (items.length === 0) {
    const empty =
      notes.length > 0
        ? notesBlock(notes)
        : `<p class="happening-now__status">${escapeHtml(emptyDrawerMessage(model.filter))}</p>`;
    return empty;
  }
  return `${notesBlock(notes)}<ul class="happening-now__list">${items.map(itemRow).join("")}</ul>`;
}

/** Drawer panel. Live rows come only from the snapshot the feeds built. */
export function renderPulseDrawer(model: PulseDrawerModel): string {
  const stamp = model.snapshot
    ? updatedAgo(model.now, model.snapshot.updatedAt)
    : model.loading
      ? "Updating..."
      : "Not updated yet";
  return `<div class="happening-now__panel" role="dialog" aria-modal="false" aria-labelledby="happening-now-title"><div class="happening-now__head"><div><h2 id="happening-now-title" class="happening-now__title">Happening now</h2><p class="happening-now__stamp">${escapeHtml(stamp)}</p></div><div class="happening-now__head-actions"><button type="button" class="happening-now__refresh" data-refresh>Refresh</button><button type="button" class="happening-now__close" data-close-pulse aria-label="Close Happening now">Close</button></div></div><div class="happening-now__tabs" role="group" aria-label="Filter live events">${filterTabs(model.filter)}</div>${body(model)}</div>`;
}
