import { leftColumnTop } from "../lib/leftColumn";
import { syncLeftRail } from "./leftRailStack";

const BANNER_TOP = "--then-now-banner-top";
const BANNER_HEIGHT = "--then-now-banner-height";
const PICKER_HEIGHT = "--then-now-picker-height";

let watching = false;
let frame = 0;

function phoneLayout(): boolean {
  return window.matchMedia("(max-width: 540px)").matches;
}

function visibleBox(el: HTMLElement | null): DOMRect | null {
  if (!el || el.hidden) return null;
  const box = el.getBoundingClientRect();
  if (box.width < 1 || box.height < 1) return null;
  return box;
}

function clearVars(): void {
  const root = document.documentElement;
  root.style.removeProperty(BANNER_TOP);
  root.style.removeProperty(BANNER_HEIGHT);
  root.style.removeProperty(PICKER_HEIGHT);
}

function scheduleSync(): void {
  if (frame) return;
  frame = window.requestAnimationFrame(() => {
    frame = 0;
    syncThenNowBannerStack();
  });
}

function exploreBottom(): number | null {
  const explore = document.querySelector<HTMLElement>("#explore");
  return visibleBox(explore)?.bottom ?? null;
}

/**
 * Park the Then vs Now chips under Explore on a desk, then the caption
 * under the chips, and publish those heights so This view can sit below.
 */
export function syncThenNowBannerStack(): void {
  if (typeof document === "undefined") return;
  const picker = document.querySelector<HTMLElement>(".then-now-picker");
  const banner = document.querySelector<HTMLElement>(".then-now-banner");
  const pickerOpen = Boolean(picker && !picker.hidden);
  const bannerOpen = Boolean(banner && !banner.hidden);

  if (!pickerOpen && !bannerOpen) {
    picker?.style.removeProperty("top");
    banner?.style.removeProperty("top");
    clearVars();
    window.dispatchEvent(new Event("roamingeye:left-rail"));
    syncLeftRail();
    return;
  }

  const pickerBox = pickerOpen ? visibleBox(picker) : null;
  if (pickerBox) {
    document.documentElement.style.setProperty(
      PICKER_HEIGHT,
      `${Math.round(pickerBox.height)}px`
    );
  } else {
    document.documentElement.style.removeProperty(PICKER_HEIGHT);
  }

  if (phoneLayout()) {
    picker?.style.removeProperty("top");
    banner?.style.removeProperty("top");
    const bannerBox = bannerOpen ? visibleBox(banner) : null;
    if (bannerBox) {
      document.documentElement.style.setProperty(
        BANNER_HEIGHT,
        `${Math.round(bannerBox.height)}px`
      );
      document.documentElement.style.setProperty(
        BANNER_TOP,
        `${Math.round(bannerBox.top)}px`
      );
    }
    window.dispatchEvent(new Event("roamingeye:left-rail"));
    return;
  }

  const top = Math.round(
    leftColumnTop({
      floorTop: 76,
      exploreBottom: exploreBottom(),
    })
  );
  if (pickerOpen && picker) {
    const topPx = `${top}px`;
    if (picker.style.top !== topPx) picker.style.top = topPx;
  } else {
    picker?.style.removeProperty("top");
  }

  const pickerAfter = pickerOpen ? visibleBox(picker) : null;
  const bannerTop = Math.round(
    leftColumnTop({
      floorTop: 76,
      exploreBottom: exploreBottom(),
      stackBottom: pickerAfter?.bottom ?? null,
    })
  );
  if (bannerOpen && banner) {
    const bannerTopPx = `${bannerTop}px`;
    if (banner.style.top !== bannerTopPx) banner.style.top = bannerTopPx;
    const bannerBox = visibleBox(banner);
    if (bannerBox) {
      document.documentElement.style.setProperty(
        BANNER_HEIGHT,
        `${Math.round(bannerBox.height)}px`
      );
      document.documentElement.style.setProperty(
        BANNER_TOP,
        `${Math.round(bannerBox.top)}px`
      );
    }
  } else {
    banner?.style.removeProperty("top");
    document.documentElement.style.removeProperty(BANNER_TOP);
    document.documentElement.style.removeProperty(BANNER_HEIGHT);
  }

  window.dispatchEvent(new Event("roamingeye:left-rail"));
  syncLeftRail();
}

/** Keep the chips and caption in the left stack as Explore hides or the window moves. */
export function watchThenNowBannerStack(): void {
  syncThenNowBannerStack();
  if (watching || typeof window === "undefined") return;
  watching = true;
  window.addEventListener("resize", scheduleSync);
  const explore = document.querySelector("#explore");
  if (explore) {
    new MutationObserver(() => scheduleSync()).observe(explore, {
      attributes: true,
      attributeFilter: ["hidden"],
    });
    new ResizeObserver(() => scheduleSync()).observe(explore);
  }
  for (const selector of [".then-now-banner", ".then-now-picker"]) {
    const el = document.querySelector(selector);
    if (!el) continue;
    new MutationObserver(() => scheduleSync()).observe(el, {
      attributes: true,
      attributeFilter: ["hidden"],
    });
    new ResizeObserver(() => scheduleSync()).observe(el);
  }
  const dock = document.querySelector(".overlay--bottom");
  if (dock) new ResizeObserver(() => scheduleSync()).observe(dock);
}
