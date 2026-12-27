/**
 * Drawer HTML for Happening Now. Strings from the feeds are escaped.
 */

import {
  categoryForFilter,
  detailWhenLabel,
  emptyDrawerHint,
  emptyDrawerMessage,
  filterTabLabel,
  PULSE_FILTERS,
  seeOverTimeLabel,
  updatedAgo,
  type PulseFilter,
} from "./copy";
import {
  countPulseItems,
  filterPulseItems,
  notesForFilter,
  pulseFeedsAllFailed,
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

function feedReady(snapshot: PulseSnapshot, filter: PulseFilter): boolean {
  if (filter === "all") {
    return snapshot.feeds.length >= 5;
  }
  const category = categoryForFilter(filter);
  return snapshot.feeds.some((feed) => feed.category === category);
}

function feedUnavailable(
  snapshot: PulseSnapshot,
  filter: PulseFilter
): boolean {
  const category = categoryForFilter(filter);
  if (!category) return false;
  return snapshot.feeds.some(
    (feed) => feed.category === category && feed.status === "unavailable"
  );
}

function filterTabs(
  active: PulseFilter,
  snapshot: PulseSnapshot | null,
  loading: boolean
): string {
  const counts = snapshot ? countPulseItems(snapshot.items) : null;
  return PULSE_FILTERS.map((tab) => {
    const pressed = tab.id === active ? "true" : "false";
    const pending = Boolean(
      snapshot && loading && !feedReady(snapshot, tab.id)
    );
    const missing = Boolean(snapshot && feedUnavailable(snapshot, tab.id));
    const count = !counts || pending || missing ? null : counts[tab.id];
    const label = filterTabLabel(tab.label, count);
    return `<button type="button" class="happening-now__tab" data-filter="${tab.id}" aria-pressed="${pressed}">${escapeHtml(label)}</button>`;
  }).join("");
}

function itemRow(item: PulseItem): string {
  return `<li><button type="button" class="happening-now__item" data-fly="${escapeHtml(item.id)}" aria-label="${escapeHtml(`See ${item.headline}`)}"><span class="happening-now__copy"><span class="happening-now__pill happening-now__pill--${item.category}">${escapeHtml(item.pill)}</span><span class="happening-now__headline">${escapeHtml(item.headline)}</span></span><span class="happening-now__go" aria-hidden="true">See it</span></button></li>`;
}

function notesBlock(notes: readonly string[]): string {
  if (notes.length === 0) return "";
  return `<ul class="happening-now__notes">${notes
    .map((note) => `<li class="happening-now__note">${escapeHtml(note)}</li>`)
    .join("")}</ul>`;
}

function emptyBlock(filter: PulseFilter, notes: readonly string[]): string {
  const lead =
    notes.length > 0
      ? notesBlock(notes)
      : `<p class="happening-now__status">${escapeHtml(emptyDrawerMessage(filter))}</p>`;
  return `<div class="happening-now__empty">${lead}<p class="happening-now__hint">${escapeHtml(emptyDrawerHint(filter))}</p></div>`;
}

function retryBlock(): string {
  return `<div class="happening-now__empty"><p class="happening-now__status">The live events did not load. Try Refresh.</p><p class="happening-now__hint">The earthquake, fire, storm, volcano, and station lists did not answer.</p></div>`;
}

function body(model: PulseDrawerModel): string {
  if (model.loading && (!model.snapshot || model.snapshot.items.length === 0)) {
    return `<p class="happening-now__status">Checking live events...</p>`;
  }
  if (!model.snapshot) {
    return retryBlock();
  }
  if (!model.loading && pulseFeedsAllFailed(model.snapshot)) {
    return retryBlock();
  }
  const items = filterPulseItems(model.snapshot.items, model.filter);
  const notes = notesForFilter(
    model.snapshot.feeds,
    model.filter,
    items.length > 0
  );
  if (items.length === 0) return emptyBlock(model.filter, notes);
  return `${notesBlock(notes)}<ul class="happening-now__list">${items.map(itemRow).join("")}</ul>`;
}

/** Drawer panel. Live rows come only from the snapshot the feeds built. */
export function renderPulseDrawer(model: PulseDrawerModel): string {
  const stamp = model.snapshot
    ? updatedAgo(model.now, model.snapshot.updatedAt)
    : model.loading
      ? "Updating..."
      : "Not updated yet";
  return `<div class="happening-now__panel" role="dialog" aria-modal="false" aria-labelledby="happening-now-title"><div class="happening-now__head"><div><h2 id="happening-now-title" class="happening-now__title">Happening now</h2><p class="happening-now__stamp">${escapeHtml(stamp)}</p></div><div class="happening-now__head-actions"><button type="button" class="happening-now__refresh" data-refresh>Refresh</button><button type="button" class="happening-now__close" data-close-pulse aria-label="Close Happening now">Close</button></div></div><div class="happening-now__tabs" role="group" aria-label="Filter live events">${filterTabs(model.filter, model.snapshot, model.loading)}</div>${body(model)}</div>`;
}

/** Compact card after a fly-to. Actions stay on one short row. */
export function renderPulseDetail(item: PulseItem, now: number): string {
  const when = detailWhenLabel(
    now,
    item.at,
    item.category === "station" ? "Right now" : "Active now"
  );
  const overTime = seeOverTimeLabel(item.category);
  const overTimeButton = overTime
    ? `<button type="button" class="happening-now__detail-action" data-over-time>${escapeHtml(overTime)}</button>`
    : "";
  const whenLine = item.headline.toLowerCase().includes(when.toLowerCase())
    ? ""
    : `<p class="happening-now__detail-meta">${escapeHtml(when)}</p>`;
  return `<div class="happening-now__detail-card" role="dialog" aria-modal="false" aria-labelledby="happening-now-detail-title"><div class="happening-now__detail-head"><span class="happening-now__pill happening-now__pill--${item.category}">${escapeHtml(item.pill)}</span><button type="button" class="happening-now__close" data-close-detail aria-label="Close event details">Close</button></div><h2 id="happening-now-detail-title" class="happening-now__detail-title">${escapeHtml(item.headline)}</h2>${whenLine}<div class="happening-now__detail-actions"><button type="button" class="happening-now__detail-action" data-share-spot>Share this spot</button>${overTimeButton}</div></div>`;
}
