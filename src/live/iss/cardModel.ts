import {
  CARD_TITLE,
  CLOSE_LABEL,
  FINDING_WHERE,
  FOLLOW_LABEL,
  FOLLOWING_LABEL,
  ORBIT_NOTE,
  RETRY_LABEL,
  SHARE_LABEL,
  SNAP_LABEL,
  formatAltitude,
  formatLight,
  formatSpeed,
  formatWhere,
  sparePathNote,
} from "./copy";

export interface AstronautCardInput {
  where: string;
  speedKmh: number;
  altKm: number;
  daylight: boolean;
  following: boolean;
  live: boolean;
  finding?: boolean;
}

export interface AstronautCardModel {
  title: string;
  where: string;
  speed: string;
  altitude: string;
  light: string;
  followLabel: string;
  followPressed: boolean;
  snapLabel: string;
  shareLabel: string;
  closeLabel: string;
  retryLabel: string;
  orbitNote: string;
  statusNote: string;
  showRetry: boolean;
}

export function astronautCardModel(
  input: AstronautCardInput
): AstronautCardModel {
  const finding = input.finding === true;
  return {
    title: CARD_TITLE,
    where: finding ? FINDING_WHERE : formatWhere(input.where),
    speed: formatSpeed(input.speedKmh),
    altitude: formatAltitude(input.altKm),
    light: formatLight(input.daylight),
    followLabel: input.following ? FOLLOWING_LABEL : FOLLOW_LABEL,
    followPressed: input.following,
    snapLabel: SNAP_LABEL,
    shareLabel: SHARE_LABEL,
    closeLabel: CLOSE_LABEL,
    retryLabel: RETRY_LABEL,
    orbitNote: ORBIT_NOTE,
    statusNote: finding ? "" : sparePathNote(input.live),
    showRetry: !finding && !input.live,
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Markup for the compact card. Tests read this without a browser. */
export function astronautCardMarkup(model: AstronautCardModel): string {
  const status = model.statusNote
    ? `<p class="astronaut-card__status">${escapeHtml(model.statusNote)}</p>`
    : "";
  const retry = model.showRetry
    ? `<button type="button" class="astronaut-card__retry">${escapeHtml(model.retryLabel)}</button>`
    : "";
  return (
    `<aside class="astronaut-card" aria-live="polite">` +
    `<div class="astronaut-card__head">` +
    `<h2 class="astronaut-card__title">${escapeHtml(model.title)}</h2>` +
    `</div>` +
    `<p class="astronaut-card__where">${escapeHtml(model.where)}</p>` +
    `<dl class="astronaut-card__facts">` +
    `<div><dt>Sky</dt><dd>${escapeHtml(model.light)}</dd></div>` +
    `<div><dt>Height</dt><dd>${escapeHtml(model.altitude)}</dd></div>` +
    `<div><dt>Speed</dt><dd>${escapeHtml(model.speed)}</dd></div>` +
    `</dl>` +
    `<p class="astronaut-card__note">${escapeHtml(model.orbitNote)}</p>` +
    status +
    retry +
    `<div class="astronaut-card__actions">` +
    `<button type="button" class="astronaut-card__follow" aria-pressed="${model.followPressed}">${escapeHtml(model.followLabel)}</button>` +
    `<button type="button" class="astronaut-card__snap">${escapeHtml(model.snapLabel)}</button>` +
    `<button type="button" class="astronaut-card__share">${escapeHtml(model.shareLabel)}</button>` +
    `<button type="button" class="astronaut-card__close">${escapeHtml(model.closeLabel)}</button>` +
    `</div>` +
    `</aside>`
  );
}
