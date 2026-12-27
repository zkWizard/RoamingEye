/**
 * Markup for the Share this view sheet. Labels stay in everyday words,
 * and place names are escaped before they land in the card.
 */

import {
  COPY_LINK_LABEL,
  LINK_FIELD_LABEL,
  NATIVE_SHARE_LABEL,
  PREVIEW_WAIT_LABEL,
  SAVE_POSTCARD_LABEL,
  SHARE_ON_X_LABEL,
  SHARE_SHEET_HEADING,
  displayShareLink,
  shareViewSummary,
} from "./shareCopy";

export interface ShareSheetModel {
  place: string;
  layerName: string;
  dateLabel: string;
  shareUrl: string;
  nativeShare: boolean;
  copyLabel?: string;
  previewReady?: boolean;
}

export function escapeShareHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function renderShareSheet(model: ShareSheetModel): string {
  const place = escapeShareHtml(model.place || "Earth");
  const summary = escapeShareHtml(
    shareViewSummary(model.layerName, model.dateLabel)
  );
  const link = escapeShareHtml(model.shareUrl);
  const shown = escapeShareHtml(displayShareLink(model.shareUrl));
  const copyLabel = escapeShareHtml(model.copyLabel ?? COPY_LINK_LABEL);
  const native = model.nativeShare
    ? `<button type="button" class="share-sheet__native">${NATIVE_SHARE_LABEL}</button>`
    : "";
  const previewHidden = model.previewReady ? "" : " hidden";
  return `<div class="share-sheet__backdrop"></div>
    <div class="share-sheet__panel" role="dialog" aria-modal="true" aria-labelledby="share-sheet-heading">
      <header class="share-sheet__header">
        <h2 id="share-sheet-heading" class="share-sheet__heading">${SHARE_SHEET_HEADING}</h2>
        <button type="button" class="share-sheet__close" aria-label="Close Share this view">Close</button>
      </header>
      <div class="share-sheet__body">
        <div class="share-sheet__preview-wrap">
          <img class="share-sheet__preview" alt="Postcard preview of ${place}"${previewHidden} />
          <p class="share-sheet__preview-wait">${PREVIEW_WAIT_LABEL}</p>
        </div>
        <p class="share-sheet__place">${place}</p>
        <p class="share-sheet__summary">${summary}</p>
        <button type="button" class="share-sheet__copy">${copyLabel}</button>
        <div class="share-sheet__actions">
          <button type="button" class="share-sheet__save">${SAVE_POSTCARD_LABEL}</button>
          <button type="button" class="share-sheet__x">${SHARE_ON_X_LABEL}</button>
        </div>
        <label class="share-sheet__link">
          <span>${LINK_FIELD_LABEL}</span>
          <input class="share-sheet__url" type="text" readonly value="${link}" aria-label="${LINK_FIELD_LABEL}" />
          <span class="share-sheet__url-short">${shown}</span>
        </label>
        ${native}
        <p class="share-sheet__status" role="status"></p>
      </div>
    </div>`;
}
