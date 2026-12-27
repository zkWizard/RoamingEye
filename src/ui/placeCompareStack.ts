import { placeCompareLayout } from "../lib/leftColumn";

const CARD_TOP = "--place-compare-top";
const CARD_MAX = "--place-compare-max";

let watching = false;
let frame = 0;

function visibleBox(el: HTMLElement | null): DOMRect | null {
  if (!el || el.hidden) return null;
  const style = getComputedStyle(el);
  if (style.display === "none" || style.visibility === "hidden") return null;
  const box = el.getBoundingClientRect();
  if (box.width < 1 || box.height < 1) return null;
  return box;
}

function floorTop(): number {
  const raw = getComputedStyle(document.documentElement)
    .getPropertyValue("--top-stack-floor")
    .trim();
  const parsed = raw.endsWith("px") ? Number.parseFloat(raw) : Number.NaN;
  const floor = Number.isFinite(parsed) ? parsed : 0;
  return Math.max(76, floor);
}

function clearVars(): void {
  const root = document.documentElement;
  root.style.removeProperty(CARD_TOP);
  root.style.removeProperty(CARD_MAX);
}

function scheduleSync(): void {
  if (frame) return;
  frame = window.requestAnimationFrame(() => {
    frame = 0;
    syncPlaceCompareStack();
  });
}

/** Park the comparison card under Explore and above the compass or dock. */
export function syncPlaceCompareStack(): void {
  if (typeof document === "undefined") return;
  const card = document.querySelector<HTMLElement>(".place-compare.is-open");
  if (!visibleBox(card)) {
    clearVars();
    return;
  }
  const explore = document.querySelector<HTMLElement>("#explore");
  const exploreBox = explore && !explore.hidden ? visibleBox(explore) : null;
  const compass = visibleBox(document.querySelector<HTMLElement>(".tilt-dock"));
  const dock = visibleBox(
    document.querySelector<HTMLElement>(".overlay--bottom")
  );
  const layout = placeCompareLayout({
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
    floorTop: floorTop(),
    exploreBottom: exploreBox?.bottom ?? null,
    compassTop: compass?.top ?? null,
    dockTop: dock?.top ?? null,
  });
  if (!layout) {
    clearVars();
    return;
  }
  const root = document.documentElement;
  const topPx = `${Math.round(layout.top)}px`;
  const maxPx = `${Math.round(layout.maxHeight)}px`;
  if (root.style.getPropertyValue(CARD_TOP) !== topPx) {
    root.style.setProperty(CARD_TOP, topPx);
  }
  if (root.style.getPropertyValue(CARD_MAX) !== maxPx) {
    root.style.setProperty(CARD_MAX, maxPx);
  }
}

/** Keep the comparison card in the left stack as Explore hides or the window moves. */
export function watchPlaceCompareStack(): void {
  syncPlaceCompareStack();
  if (watching || typeof window === "undefined") return;
  watching = true;
  window.addEventListener("resize", scheduleSync);
  window.addEventListener("roamingeye:left-rail", scheduleSync);
  const observer = new ResizeObserver(() => scheduleSync());
  const watch = (selector: string) => {
    const el = document.querySelector(selector);
    if (el) observer.observe(el);
  };
  watch("#explore");
  watch(".tilt-dock");
  watch(".overlay--bottom");
  const explore = document.querySelector("#explore");
  if (explore) {
    new MutationObserver(() => scheduleSync()).observe(explore, {
      attributes: true,
      attributeFilter: ["hidden"],
    });
  }
  const card = document.querySelector(".place-compare");
  if (card) {
    new MutationObserver(() => scheduleSync()).observe(card, {
      attributes: true,
      attributeFilter: ["class", "hidden"],
    });
  }
}
