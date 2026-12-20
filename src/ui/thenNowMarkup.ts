import type { ThenNowPreset } from "../lib/thenNowPresets";

export function escapeThenNowHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function yearPair(preset: ThenNowPreset): string {
  if (preset.layerId === "landcover") {
    return `${preset.earlier.year} vs ${preset.later.year}`;
  }
  return `${preset.earlier.year} vs ${preset.later.year}`;
}

/** Picker list HTML. Copy is escaped so a title cannot inject markup. */
export function renderThenNowPicker(
  presets: readonly ThenNowPreset[],
  activeId?: string | null
): string {
  const rows = presets
    .map((preset) => {
      const current = preset.id === activeId ? " is-current" : "";
      return `<button type="button" class="then-now-picker__item${current}" data-preset-id="${escapeThenNowHtml(preset.id)}"><span class="then-now-picker__name">${escapeThenNowHtml(preset.title)}</span><span class="then-now-picker__years">${escapeThenNowHtml(yearPair(preset))}</span></button>`;
    })
    .join("");
  return `<div class="then-now-picker__panel" role="dialog" aria-modal="false" aria-labelledby="then-now-picker-title"><div class="then-now-picker__head"><div><h2 id="then-now-picker-title" class="then-now-picker__title">Then vs Now</h2><p class="then-now-picker__lead">Pick a place and drag the slider to see what changed.</p></div><button type="button" class="then-now-picker__close" data-close-picker>Close</button></div><div class="then-now-picker__list">${rows}</div></div>`;
}

/** Compact story banner HTML for the open preset. */
export function renderThenNowBanner(preset: ThenNowPreset): string {
  return `<div class="then-now-banner__panel" role="status"><p class="then-now-banner__story">${escapeThenNowHtml(preset.story)}</p><div class="then-now-banner__actions"><button type="button" class="then-now-banner__next" data-next-story>Next story</button><button type="button" class="then-now-banner__close" data-close-banner>Close</button></div></div>`;
}
