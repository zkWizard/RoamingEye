/**
 * Keep a phone history chart under search, Surprise me, and Explore,
 * and above N, 3D, Whole Earth, and Orbit here. A short phone hides
 * that camera stack when the gap under Explore is too small for the
 * chart header and toggles.
 */

const GAP = 8;
const MIN_ROOM = 200;
const TOP = "--probe-chart-top";
const MAX = "--probe-chart-max";
const TIGHT = "is-probe-chart-tight";

let watching = false;
let frame = 0;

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

function clearPlace(): void {
  const app = document.getElementById("app");
  app?.classList.remove(TIGHT);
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

/** Place the open phone history chart in the gap under the top controls. */
export function placePhoneProbeChart(): void {
  if (typeof document === "undefined") return;
  if (!pointChartOpen()) {
    clearPlace();
    return;
  }
  const app = document.getElementById("app");
  if (!app) return;

  const search = visibleBox(".search");
  const discover = visibleBox("#discover-open") ?? visibleBox(".discover-open");
  const surprise = visibleBox(".surprise-me");
  const explore = visibleBox("#explore");
  const top = Math.round(
    Math.max(
      search?.bottom ?? 0,
      discover?.bottom ?? 0,
      surprise?.bottom ?? 0,
      explore?.bottom ?? 0
    ) + GAP
  );

  app.classList.remove(TIGHT);
  const tilt = visibleBox(".tilt-dock");
  const dock = visibleBox("#controls");
  let floor = Math.min(
    tilt?.top ?? window.innerHeight,
    dock?.top ?? window.innerHeight
  );
  if (floor - top < MIN_ROOM) {
    app.classList.add(TIGHT);
    floor = visibleBox("#controls")?.top ?? window.innerHeight;
  }
  const maxHeight = Math.max(160, Math.round(floor - top - GAP));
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

const WATCH = [
  "#probe-panel",
  "#explore",
  ".search",
  ".surprise-me",
  "#discover-open",
  ".tilt-dock",
  "#controls",
] as const;

/** Keep the phone chart in step as Explore wraps or the dock moves. */
export function watchPhoneProbeChart(): void {
  if (watching || typeof window === "undefined") return;
  watching = true;
  const resize = new ResizeObserver(() => schedulePlace());
  for (const selector of WATCH) {
    document.querySelectorAll(selector).forEach((el) => resize.observe(el));
  }
  const probe = document.querySelector("#probe-panel");
  if (probe) {
    new MutationObserver(() => schedulePlace()).observe(probe, {
      attributes: true,
      attributeFilter: ["class", "hidden"],
    });
  }
  const app = document.getElementById("app");
  if (app) {
    new MutationObserver(() => schedulePlace()).observe(app, {
      attributes: true,
      attributeFilter: ["class"],
    });
  }
  const explore = document.querySelector("#explore");
  if (explore) {
    new MutationObserver(() => schedulePlace()).observe(explore, {
      attributes: true,
      attributeFilter: ["hidden"],
      childList: true,
      subtree: true,
    });
  }
  window.addEventListener("resize", schedulePlace);
  placePhoneProbeChart();
}
