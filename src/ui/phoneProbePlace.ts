/**
 * Keep a phone history chart under search, Surprise me, and Explore.
 * The camera stack steps aside so the plot stays on screen. A short
 * phone also hides Explore when that row would crowd the plot out.
 */

const GAP = 8;
const NEED_ROOM = 300;
const TOP = "--probe-chart-top";
const MAX = "--probe-chart-max";
const OPEN = "is-probe-chart";
const SHORT = "is-probe-chart-short";
const SELF_CLASS = /\bis-probe-chart(?:-short)?\b/g;

let watching = false;
let frame = 0;
let resize: ResizeObserver | undefined;
let lastExploreBottom = 0;
let lastAppLayoutClass = "";
const seen = new WeakSet<Element>();

function phoneLayout(): boolean {
  return window.matchMedia("(max-width: 540px)").matches;
}

function visibleBox(selector: string): DOMRect | null {
  const node = document.querySelector(selector);
  if (!(node instanceof HTMLElement) || node.hidden) return null;
  const style = window.getComputedStyle(node);
  if (style.display === "none" || style.visibility === "hidden") return null;
  const box = node.getBoundingClientRect();
  if (box.width < 1 || box.height < 1) return null;
  return box;
}

function setClass(app: HTMLElement, name: string, on: boolean): void {
  if (app.classList.contains(name) === on) return;
  app.classList.toggle(name, on);
}

function appLayoutClass(app: HTMLElement): string {
  return app.className.replace(SELF_CLASS, "").replace(/\s+/g, " ").trim();
}

function clearPlace(): void {
  const app = document.getElementById("app");
  if (app) {
    setClass(app, OPEN, false);
    setClass(app, SHORT, false);
  }
  lastExploreBottom = 0;
  const root = document.documentElement;
  root.style.removeProperty(TOP);
  root.style.removeProperty(MAX);
}

function pointChartOpen(): boolean {
  const app = document.getElementById("app");
  const probe = document.querySelector("#probe-panel");
  if (!app || !(probe instanceof HTMLElement)) return false;
  if (!phoneLayout()) return false;
  if (!probe.classList.contains("is-open")) return false;
  if (probe.classList.contains("is-photo-chip")) return false;
  if (app.classList.contains("is-draw-card")) return false;
  if (app.classList.contains("is-draw-summary")) return false;
  return true;
}

function exploreBottomIfShown(): number {
  const explore = document.querySelector("#explore");
  if (!(explore instanceof HTMLElement) || explore.hidden) {
    lastExploreBottom = 0;
    return 0;
  }
  const style = window.getComputedStyle(explore);
  if (style.display !== "none" && style.visibility !== "hidden") {
    const box = explore.getBoundingClientRect();
    if (box.height >= 1) {
      lastExploreBottom = box.bottom;
      return box.bottom;
    }
  }
  return lastExploreBottom;
}

function clippedBottom(box: DOMRect | null, clip: DOMRect | null): number {
  if (!box) return 0;
  if (!clip) return box.bottom;
  return Math.min(box.bottom, clip.bottom);
}

function topFloor(includeHiddenExplore: boolean): number {
  const search = visibleBox(".search");
  const popup = visibleBox(".search__popup");
  const results = visibleBox(".search__results.is-open");
  const discover = visibleBox("#discover-open") ?? visibleBox(".discover-open");
  const surprise = visibleBox(".surprise-me");
  const explore = includeHiddenExplore
    ? exploreBottomIfShown()
    : (visibleBox("#explore")?.bottom ?? 0);
  return Math.max(
    search?.bottom ?? 0,
    clippedBottom(popup, search),
    clippedBottom(results, popup ?? search),
    discover?.bottom ?? 0,
    surprise?.bottom ?? 0,
    explore
  );
}

function observeWatch(): void {
  if (!resize) return;
  const selectors = [
    "#probe-panel",
    "#explore",
    ".search",
    ".search__popup",
    ".search__results",
    ".surprise-me",
    "#discover-open",
    ".tilt-dock",
    "#controls",
  ];
  for (const selector of selectors) {
    document.querySelectorAll(selector).forEach((el) => {
      if (seen.has(el)) return;
      seen.add(el);
      resize?.observe(el);
    });
  }
}

/** Place the open phone history chart in the gap under the top controls. */
export function placePhoneProbeChart(): void {
  if (typeof document === "undefined") return;
  observeWatch();
  if (!pointChartOpen()) {
    clearPlace();
    return;
  }
  const app = document.getElementById("app");
  if (!app) return;

  setClass(app, OPEN, true);

  const dock = visibleBox("#controls");
  const floor = dock?.top ?? window.innerHeight;
  const shownTop = Math.round(topFloor(true) + GAP);
  setClass(app, SHORT, floor - shownTop < NEED_ROOM);

  const top = Math.round(topFloor(false) + GAP);
  const maxHeight = Math.max(0, Math.round(floor - top - GAP));
  const root = document.documentElement;
  const nextTop = `${top}px`;
  const nextMax = `${maxHeight}px`;
  if (root.style.getPropertyValue(TOP) !== nextTop) {
    root.style.setProperty(TOP, nextTop);
  }
  if (root.style.getPropertyValue(MAX) !== nextMax) {
    root.style.setProperty(MAX, nextMax);
  }
}

function schedulePlace(): void {
  if (frame) return;
  frame = window.requestAnimationFrame(() => {
    frame = 0;
    placePhoneProbeChart();
  });
}

function watchTree(node: Node | null): void {
  if (!node) return;
  new MutationObserver(() => {
    observeWatch();
    schedulePlace();
  }).observe(node, {
    childList: true,
    subtree: true,
  });
}

/** Keep the phone chart in step as Explore wraps or the dock moves. */
export function watchPhoneProbeChart(): void {
  if (watching || typeof window === "undefined") return;
  watching = true;
  resize = new ResizeObserver(() => schedulePlace());
  observeWatch();
  const probe = document.querySelector("#probe-panel");
  if (probe) {
    new MutationObserver(() => schedulePlace()).observe(probe, {
      attributes: true,
      attributeFilter: ["class", "hidden"],
    });
  }
  const app = document.getElementById("app");
  if (app) {
    lastAppLayoutClass = appLayoutClass(app);
    new MutationObserver(() => {
      const next = appLayoutClass(app);
      if (next === lastAppLayoutClass) return;
      lastAppLayoutClass = next;
      observeWatch();
      schedulePlace();
    }).observe(app, {
      attributes: true,
      attributeFilter: ["class"],
    });
    watchTree(app);
  }
  const search = document.querySelector(".search");
  if (search) {
    new MutationObserver(() => schedulePlace()).observe(search, {
      attributes: true,
      attributeFilter: ["class"],
      childList: true,
      subtree: true,
    });
  }
  watchTree(document.body);
  window.addEventListener("resize", schedulePlace);
  placePhoneProbeChart();
}
