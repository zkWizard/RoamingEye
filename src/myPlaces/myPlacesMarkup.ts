import {
  STARTER_SUGGESTIONS,
  formatSavedDate,
  layerTag,
  type SavedSpot,
} from "./savedSpots";

export interface MyPlacesDrawerModel {
  spots: readonly SavedSpot[];
  renamingId?: string | null;
  copiedId?: string | null;
  sharedId?: string | null;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function spotRow(spot: SavedSpot, model: MyPlacesDrawerModel): string {
  const renaming = model.renamingId === spot.id;
  const copied = model.copiedId === spot.id;
  const shared = model.sharedId === spot.id;
  const copyLabel = shared
    ? "Shared"
    : copied
      ? "Link copied"
      : "Copy share link";
  const name = renaming
    ? `<input class="my-places__rename" data-rename-input="${escapeHtml(spot.id)}" value="${escapeHtml(spot.label)}" maxlength="80" aria-label="Rename ${escapeHtml(spot.label)}" />`
    : `<button type="button" class="my-places__open" data-open-spot="${escapeHtml(spot.id)}" aria-label="Jump to ${escapeHtml(spot.label)}"><span class="my-places__name">${escapeHtml(spot.label)}</span><span class="my-places__meta"><span class="my-places__tag">${escapeHtml(layerTag(spot))}</span><span class="my-places__date">${escapeHtml(formatSavedDate(spot.savedAt))}</span></span></button>`;
  return `<li class="my-places__item" data-spot-id="${escapeHtml(spot.id)}">${name}<div class="my-places__row-actions"><button type="button" class="my-places__tiny" data-rename-spot="${escapeHtml(spot.id)}">${renaming ? "Save name" : "Rename"}</button><button type="button" class="my-places__tiny" data-copy-spot="${escapeHtml(spot.id)}">${copyLabel}</button><button type="button" class="my-places__tiny my-places__tiny--danger" data-delete-spot="${escapeHtml(spot.id)}">Remove</button></div></li>`;
}

function emptyState(): string {
  const starters = STARTER_SUGGESTIONS.map(
    (item) =>
      `<div class="my-places__starter"><button type="button" class="my-places__starter-jump" data-starter="${escapeHtml(item.id)}"><span class="my-places__starter-title">${escapeHtml(item.title)}</span><span class="my-places__starter-detail">${escapeHtml(item.detail)}</span></button><button type="button" class="my-places__tiny" data-starter-save="${escapeHtml(item.id)}">Save</button></div>`
  ).join("");
  return `<div class="my-places__empty"><p class="my-places__empty-copy">Save spots you want to revisit, or jump to a starter spot:</p><div class="my-places__starters">${starters}</div></div>`;
}

/** Drawer body HTML. Labels are escaped so a renamed spot cannot inject markup. */
export function renderMyPlacesDrawer(model: MyPlacesDrawerModel): string {
  const count = model.spots.length;
  const list =
    count === 0
      ? emptyState()
      : `<ul class="my-places__list">${model.spots.map((spot) => spotRow(spot, model)).join("")}</ul>`;
  return `<div class="my-places__panel" role="dialog" aria-modal="false" aria-labelledby="my-places-title"><div class="my-places__head"><div><h2 id="my-places-title" class="my-places__title">My Places</h2><p class="my-places__count">${count === 0 ? "Save a spot to see it here" : count === 1 ? "1 saved spot" : `${count} saved spots`}</p></div><button type="button" class="my-places__close" data-close-drawer aria-label="Close My Places">Close</button></div><button type="button" class="my-places__save" data-save-now>Save this view</button>${list}</div>`;
}

export function myPlacesBadgeText(count: number): string {
  if (count <= 0) return "";
  return count > 9 ? "9+" : String(count);
}
