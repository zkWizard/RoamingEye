import { leftRailLayout, phonePlaceCardMaxHeight } from "../lib/leftRailStack";

const PLACE_TOP = "--place-card-top";
const PLACE_MAX = "--place-card-max";
const HISTORY_TOP = "--history-card-top";
const HISTORY_MAX = "--history-card-max";

let watching = false;
let frame = 0;

function clearVars(): void {
  const root = document.documentElement;
  root.style.removeProperty(PLACE_TOP);
  root.style.removeProperty(PLACE_MAX);
  root.style.removeProperty(HISTORY_TOP);
  root.style.removeProperty(HISTORY_MAX);
}

function floorTop(): number {
  const raw = getComputedStyle(document.documentElement)
    .getPropertyValue("--top-stack-floor")
    .trim();
  const parsed = raw.endsWith("px") ? Number.parseFloat(raw) : Number.NaN;
  const floor = Number.isFinite(parsed) ? parsed : 0;
  return Math.max(76, floor);
}

function visibleBox(el: HTMLElement | null): DOMRect | null {
  if (!el || el.hidden) return null;
  const box = el.getBoundingClientRect();
  if (box.width < 1 || box.height < 1) return null;
  return box;
}

/** Measure Explore, the place card, and the compass, then stack the history card. */
export function syncLeftRail(): void {
  if (typeof document === "undefined") return;
  const place = document.querySelector<HTMLElement>(
    ".searched-place:not(.whats-here):not([hidden])"
  );
  const placeBox = visibleBox(place);
  const historyOpen = document.querySelector(".place-insights.is-open") != null;
  // A photo link can open the history card before the place card is on
  // screen. The compass still has to cap that card.
  if (!placeBox && !historyOpen) {
    clearVars();
    return;
  }
  const explore = document.querySelector<HTMLElement>("#explore");
  const exploreBox = explore && !explore.hidden ? visibleBox(explore) : null;
  const compass = document.querySelector<HTMLElement>(".tilt-dock");
  const compassBox = visibleBox(compass);
  const banner = document.querySelector<HTMLElement>(".then-now-banner");
  const bannerBox = visibleBox(banner);
  const picker = document.querySelector<HTMLElement>(".then-now-picker");
  const pickerBox = visibleBox(picker);
  const stackBottom =
    Math.max(bannerBox?.bottom ?? 0, pickerBox?.bottom ?? 0) || null;
  if (window.innerWidth < 541) {
    const root = document.documentElement;
    root.style.removeProperty(PLACE_TOP);
    root.style.removeProperty(HISTORY_TOP);
    root.style.removeProperty(HISTORY_MAX);
    if (!placeBox) {
      root.style.removeProperty(PLACE_MAX);
      return;
    }
    const dock = document.querySelector<HTMLElement>("#controls");
    const dockBox = visibleBox(dock);
    const maxHeight = phonePlaceCardMaxHeight({
      placeTop: placeBox.top,
      compassTop: compassBox?.top ?? null,
      dockTop: dockBox?.top ?? null,
    });
    if (maxHeight == null) {
      root.style.removeProperty(PLACE_MAX);
      return;
    }
    root.style.setProperty(PLACE_MAX, `${maxHeight}px`);
    return;
  }
  const layout = leftRailLayout({
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
    floorTop: floorTop(),
    exploreBottom: exploreBox?.bottom ?? null,
    placeHeight: placeBox?.height ?? 0,
    compassTop: compassBox?.top ?? null,
    historyOpen,
    stackBottom,
  });
  if (!layout) {
    clearVars();
    return;
  }
  const root = document.documentElement;
  root.style.setProperty(PLACE_TOP, `${Math.round(layout.placeTop)}px`);
  if (layout.placeMaxHeight != null) {
    root.style.setProperty(PLACE_MAX, `${Math.round(layout.placeMaxHeight)}px`);
  } else {
    root.style.removeProperty(PLACE_MAX);
  }
  root.style.setProperty(HISTORY_TOP, `${Math.round(layout.historyTop)}px`);
  root.style.setProperty(
    HISTORY_MAX,
    `${Math.round(layout.historyMaxHeight)}px`
  );
}

function scheduleSync(): void {
  if (frame) return;
  frame = window.requestAnimationFrame(() => {
    frame = 0;
    syncLeftRail();
  });
}

const RAIL_WATCH = [
  ".searched-place:not(.whats-here)",
  "#place-insights",
  "#explore",
  ".tilt-dock",
  ".then-now-banner",
  ".then-now-picker",
  "#close-place",
  "#controls",
  ".overlay--bottom",
] as const;

let railObserver: ResizeObserver | undefined;
const railSeen = new WeakSet<Element>();
let placeWatched: Element | null = null;

function observePlace(): void {
  const place = document.querySelector(".searched-place:not(.whats-here)");
  if (!place || place === placeWatched) return;
  placeWatched = place;
  new MutationObserver(() => scheduleSync()).observe(place, {
    attributes: true,
    attributeFilter: ["hidden"],
    childList: true,
    subtree: true,
  });
}

function observeRail(): void {
  if (!railObserver) return;
  for (const selector of RAIL_WATCH) {
    document.querySelectorAll(selector).forEach((el) => {
      if (railSeen.has(el)) return;
      railSeen.add(el);
      railObserver?.observe(el);
    });
  }
}

/** Keep the desktop stack in step as the cards fill in or Explore hides. */
export function watchLeftRail(): void {
  observeRail();
  observePlace();
  syncLeftRail();
  if (watching || typeof window === "undefined") return;
  watching = true;
  railObserver = new ResizeObserver(() => scheduleSync());
  observeRail();
  window.addEventListener("resize", scheduleSync);
  window.addEventListener("roamingeye:left-rail", () => {
    observeRail();
    observePlace();
    scheduleSync();
  });
  const explore = document.querySelector("#explore");
  if (explore) {
    new MutationObserver(() => scheduleSync()).observe(explore, {
      attributes: true,
      attributeFilter: ["hidden"],
    });
  }
  observePlace();
}
