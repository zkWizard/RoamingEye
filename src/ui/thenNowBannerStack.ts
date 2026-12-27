import { leftColumnTop } from "../lib/leftColumn";
import { syncLeftRail } from "./leftRailStack";

const BANNER_TOP = "--then-now-banner-top";
const BANNER_HEIGHT = "--then-now-banner-height";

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
}

function scheduleSync(): void {
  if (frame) return;
  frame = window.requestAnimationFrame(() => {
    frame = 0;
    syncThenNowBannerStack();
  });
}

/**
 * Park the Then vs Now caption under Explore on a desk, and publish its
 * height so This view and the place card can sit below it.
 */
export function syncThenNowBannerStack(): void {
  if (typeof document === "undefined") return;
  const banner = document.querySelector<HTMLElement>(".then-now-banner");
  if (!banner || banner.hidden) {
    banner?.style.removeProperty("top");
    clearVars();
    window.dispatchEvent(new Event("roamingeye:left-rail"));
    syncLeftRail();
    return;
  }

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

  if (phoneLayout()) {
    banner.style.removeProperty("top");
    window.dispatchEvent(new Event("roamingeye:left-rail"));
    return;
  }

  const explore = document.querySelector<HTMLElement>("#explore");
  const exploreBox = visibleBox(explore);
  const top = Math.round(
    leftColumnTop({
      floorTop: 76,
      exploreBottom: exploreBox?.bottom ?? null,
    })
  );
  const topPx = `${top}px`;
  if (banner.style.top !== topPx) banner.style.top = topPx;
  document.documentElement.style.setProperty(BANNER_TOP, topPx);

  window.dispatchEvent(new Event("roamingeye:left-rail"));
  syncLeftRail();
}

/** Keep the story caption in the left stack as Explore hides or the window moves. */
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
  const banner = document.querySelector(".then-now-banner");
  if (banner) {
    new MutationObserver(() => scheduleSync()).observe(banner, {
      attributes: true,
      attributeFilter: ["hidden"],
    });
    new ResizeObserver(() => scheduleSync()).observe(banner);
  }
  // Phone caption sits on the dock. The dock can grow after the story
  // opens, which moves the caption without changing its size.
  const dock = document.querySelector(".overlay--bottom");
  if (dock) new ResizeObserver(() => scheduleSync()).observe(dock);
}
