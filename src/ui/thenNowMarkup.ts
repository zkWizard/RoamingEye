import type { ThenNowPreset } from "../lib/thenNowPresets";
import {
  THIS_SPOT_STORY,
  thenNowChipHint,
  thenNowChipLabel,
} from "../lib/thenNowPresets";

export function escapeThenNowHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function chipButton(
  label: string,
  hint: string,
  current: boolean,
  extraAttr: string
): string {
  const currentClass = current ? " is-current" : "";
  return (
    `<button type="button" class="then-now-picker__chip${currentClass}" ${extraAttr}>` +
    `<span class="then-now-picker__name">${escapeThenNowHtml(label)}</span>` +
    `<span class="then-now-picker__years">${escapeThenNowHtml(hint)}</span>` +
    `</button>`
  );
}

/** Compact chip strip HTML. Copy is escaped so a title cannot inject markup. */
export function renderThenNowPicker(
  presets: readonly ThenNowPreset[],
  activeId?: string | null
): string {
  const thisSpot = chipButton(
    "This spot",
    "Compare this view",
    activeId === "this-spot",
    'data-this-spot=""'
  );
  const chips = presets
    .map((preset) =>
      chipButton(
        thenNowChipLabel(preset),
        thenNowChipHint(preset),
        preset.id === activeId,
        `data-preset-id="${escapeThenNowHtml(preset.id)}"`
      )
    )
    .join("");
  return (
    `<div class="then-now-picker__panel" role="dialog" aria-modal="false" aria-labelledby="then-now-picker-title">` +
    `<div class="then-now-picker__head">` +
    `<div><h2 id="then-now-picker-title" class="then-now-picker__title">Then vs now</h2>` +
    `<p class="then-now-picker__lead">Tap a place to see what changed.</p></div>` +
    `<button type="button" class="then-now-picker__close" data-close-picker>Close</button>` +
    `</div>` +
    `<div class="then-now-picker__chips" role="group" aria-label="Then vs now places">` +
    thisSpot +
    chips +
    `</div>` +
    `<p class="then-now-picker__swipe">Swipe sideways for more places</p>` +
    `</div>`
  );
}

/** Compact story banner HTML for the open preset. */
export function renderThenNowBanner(
  preset: ThenNowPreset | { story: string }
): string {
  const story = "story" in preset ? preset.story : THIS_SPOT_STORY;
  return (
    `<div class="then-now-banner__panel" role="status">` +
    `<p class="then-now-banner__story">${escapeThenNowHtml(story)}</p>` +
    `<div class="then-now-banner__actions">` +
    `<button type="button" class="then-now-banner__close" data-close-banner>Close</button>` +
    `</div></div>`
  );
}

export { THIS_SPOT_STORY };
