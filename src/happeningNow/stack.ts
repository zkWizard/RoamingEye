import { placeCompareLayout } from "../lib/leftColumn";

const DRAWER_TOP = "--happening-now-top";
const DRAWER_MAX = "--happening-now-max";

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
  root.style.removeProperty(DRAWER_TOP);
  root.style.removeProperty(DRAWER_MAX);
}

function scheduleSync(): void {
  if (frame) return;
  frame = window.requestAnimationFrame(() => {
    frame = 0;
    syncHappeningNowStack();
  });
}

/** Park Happening now under Explore and above the compass or dock. */
export function syncHappeningNowStack(): void {
  if (typeof document === "undefined") return;
  const drawer = document.querySelector<HTMLElement>("#happening-now-drawer");
  const detail = document.querySelector<HTMLElement>("#happening-now-detail");
  const open =
    (drawer && !drawer.hidden && visibleBox(drawer)) ||
    (detail && !detail.hidden && visibleBox(detail));
  if (!open) {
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
  if (root.style.getPropertyValue(DRAWER_TOP) !== topPx) {
    root.style.setProperty(DRAWER_TOP, topPx);
  }
  if (root.style.getPropertyValue(DRAWER_MAX) !== maxPx) {
    root.style.setProperty(DRAWER_MAX, maxPx);
  }
}

/** Keep the live drawer in the left stack as Explore hides or the window moves. */
export function watchHappeningNowStack(): void {
  syncHappeningNowStack();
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
  for (const id of ["happening-now-drawer", "happening-now-detail"]) {
    const panel = document.getElementById(id);
    if (panel) {
      new MutationObserver(() => scheduleSync()).observe(panel, {
        attributes: true,
        attributeFilter: ["hidden"],
      });
    }
  }
}
