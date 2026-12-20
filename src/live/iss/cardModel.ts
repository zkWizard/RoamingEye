import {
  CARD_TITLE,
  CLOSE_LABEL,
  FOLLOW_LABEL,
  FOLLOWING_LABEL,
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
  closeLabel: string;
  note: string;
}

export function astronautCardModel(
  input: AstronautCardInput
): AstronautCardModel {
  return {
    title: CARD_TITLE,
    where: formatWhere(input.where),
    speed: formatSpeed(input.speedKmh),
    altitude: formatAltitude(input.altKm),
    light: formatLight(input.daylight),
    followLabel: input.following ? FOLLOWING_LABEL : FOLLOW_LABEL,
    followPressed: input.following,
    snapLabel: SNAP_LABEL,
    closeLabel: CLOSE_LABEL,
    note: sparePathNote(input.live),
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
  const note = model.note
    ? `<p class="astronaut-card__note">${escapeHtml(model.note)}</p>`
    : "";
  return (
    `<aside class="astronaut-card" aria-live="polite">` +
    `<div class="astronaut-card__head">` +
    `<h2 class="astronaut-card__title">${escapeHtml(model.title)}</h2>` +
    `</div>` +
    `<p class="astronaut-card__where">${escapeHtml(model.where)}</p>` +
    `<dl class="astronaut-card__facts">` +
    `<div><dt>Speed</dt><dd>${escapeHtml(model.speed)}</dd></div>` +
    `<div><dt>Altitude</dt><dd>${escapeHtml(model.altitude)}</dd></div>` +
    `<div><dt>Light</dt><dd>${escapeHtml(model.light)}</dd></div>` +
    `</dl>` +
    note +
    `<div class="astronaut-card__actions">` +
    `<button type="button" class="astronaut-card__follow" aria-pressed="${model.followPressed}">${escapeHtml(model.followLabel)}</button>` +
    `<button type="button" class="astronaut-card__snap">${escapeHtml(model.snapLabel)}</button>` +
    `<button type="button" class="astronaut-card__close">${escapeHtml(model.closeLabel)}</button>` +
    `</div>` +
    `</aside>`
  );
}
