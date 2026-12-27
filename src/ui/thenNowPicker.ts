import {
  applyThenNowPreset,
  thenNowFeaturedPresets,
  thenNowPresetById,
  THIS_SPOT_STORY,
  type ThenNowPresetHost,
} from "../lib/thenNowPresets";
import { renderThenNowBanner, renderThenNowPicker } from "./thenNowMarkup";
import {
  syncThenNowBannerStack,
  watchThenNowBannerStack,
} from "./thenNowBannerStack";

export interface ThenNowUiHost extends ThenNowPresetHost {
  announce(message: string): void;
}

let hostRef: ThenNowUiHost | undefined;
let pickerEl: HTMLElement | undefined;
let bannerEl: HTMLElement | undefined;
let activeId: string | null = null;

function ensureUi(): void {
  if (pickerEl && bannerEl) return;
  const picker = document.createElement("aside");
  picker.className = "then-now-picker";
  picker.hidden = true;
  picker.setAttribute("aria-label", "Then vs now places");
  const banner = document.createElement("aside");
  banner.className = "then-now-banner";
  banner.hidden = true;
  banner.setAttribute("aria-label", "Then vs Now story");
  document.body.append(picker, banner);
  pickerEl = picker;
  bannerEl = banner;
  watchThenNowBannerStack();

  picker.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (target.closest("[data-close-picker]")) {
      closeAll();
      return;
    }
    if (target.closest("[data-this-spot]")) {
      openThisSpot();
      return;
    }
    const item = target.closest("[data-preset-id]");
    if (!(item instanceof HTMLElement)) return;
    const id = item.dataset.presetId;
    if (id) openPreset(id);
  });

  banner.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (target.closest("[data-close-banner]")) {
      closeAll();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if ((pickerEl && !pickerEl.hidden) || (bannerEl && !bannerEl.hidden)) {
      closeAll();
    }
  });
}

function paintPicker(): void {
  if (!pickerEl) return;
  pickerEl.innerHTML = renderThenNowPicker(thenNowFeaturedPresets(), activeId);
}

function paintBanner(story: string): void {
  if (!bannerEl) return;
  bannerEl.innerHTML = renderThenNowBanner({ story });
}

function hidePicker(): void {
  if (!pickerEl) return;
  pickerEl.hidden = true;
}

function hideBanner(): void {
  if (!bannerEl) return;
  bannerEl.hidden = true;
  setStoryMode(false);
  syncThenNowBannerStack();
}

function setStoryMode(on: boolean): void {
  pickerEl?.classList.toggle("is-story", on);
}

function showPicker(): void {
  paintPicker();
  if (pickerEl) pickerEl.hidden = false;
  syncThenNowBannerStack();
}

function showBanner(story: string): void {
  paintBanner(story);
  if (bannerEl) bannerEl.hidden = false;
  setStoryMode(true);
  syncThenNowBannerStack();
}

function closeAll(): void {
  const hadStory = Boolean(
    (bannerEl && !bannerEl.hidden && activeId) || activeId
  );
  hideBanner();
  hidePicker();
  activeId = null;
  if (hadStory) hostRef?.leavePreset?.();
}

function openThisSpot(): void {
  if (!hostRef) return;
  const opened = hostRef.compareThisSpot?.() ?? false;
  if (!opened) {
    hostRef.announce(
      "This picture stays the same in every month. Pick a place to see a change."
    );
    return;
  }
  activeId = "this-spot";
  ensureUi();
  showPicker();
  showBanner(THIS_SPOT_STORY);
}

function openPreset(id: string): void {
  if (!hostRef) return;
  const preset = thenNowPresetById(id);
  if (!preset) return;
  const opened = applyThenNowPreset(preset, hostRef);
  if (!opened) return;
  activeId = preset.id;
  ensureUi();
  showPicker();
  showBanner(preset.story);
}

/**
 * Load point for Then vs Now. Preset data and this UI stay out of the
 * first script until someone opens the picker or a story.
 */
export function openThenNowUi(host: ThenNowUiHost, presetId?: string): void {
  hostRef = host;
  ensureUi();
  if (presetId) {
    openPreset(presetId);
    return;
  }
  if ((pickerEl && !pickerEl.hidden) || (bannerEl && !bannerEl.hidden)) {
    closeAll();
    return;
  }
  hideBanner();
  setStoryMode(false);
  showPicker();
}
