import {
  tourDesktopLayout,
  tourLayoutIsDesktop,
  tourPhonePickerLayout,
  tourPhonePlayLayout,
} from "./layout";

const STACK_TOP = "--tour-stack-top";
const STACK_MAX = "--tour-stack-max";
const BAR_HEIGHT = "--tour-bar-height";
const BAR_MAX = "--tour-bar-max";
const PHONE_BOTTOM = "--tour-phone-bottom";
const PHONE_MAX = "--tour-phone-max";
const CAMERA_BOTTOM = "--tour-camera-bottom";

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
  root.style.removeProperty(STACK_TOP);
  root.style.removeProperty(STACK_MAX);
  root.style.removeProperty(BAR_HEIGHT);
  root.style.removeProperty(BAR_MAX);
  root.style.removeProperty(PHONE_BOTTOM);
  root.style.removeProperty(PHONE_MAX);
  root.style.removeProperty(CAMERA_BOTTOM);
}

function scheduleSync(): void {
  if (frame) return;
  frame = window.requestAnimationFrame(() => {
    frame = 0;
    syncTourStack();
  });
}

function openTourPanel(): HTMLElement | null {
  const picker = document.querySelector<HTMLElement>("#guided-tours");
  if (picker && !picker.hidden) return picker;
  const bar = document.querySelector<HTMLElement>("#tour-bar");
  if (bar && !bar.hidden) return bar;
  return null;
}

/** Park the open Tours panel under Explore and above the compass or dock. */
export function syncTourStack(): void {
  if (typeof document === "undefined") return;
  if (!openTourPanel()) {
    clearVars();
    return;
  }
  const explore = document.querySelector<HTMLElement>("#explore");
  const exploreBox = explore && !explore.hidden ? visibleBox(explore) : null;
  const compass = visibleBox(document.querySelector<HTMLElement>(".tilt-dock"));
  const dock = visibleBox(
    document.querySelector<HTMLElement>(".overlay--bottom")
  );
  const layout = tourDesktopLayout({
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
    floorTop: floorTop(),
    exploreBottom: exploreBox?.bottom ?? null,
    compassTop: compass?.top ?? null,
    dockTop: dock?.top ?? null,
  });
  const root = document.documentElement;
  const bar = document.querySelector<HTMLElement>("#tour-bar");
  const barBox = bar && !bar.hidden ? visibleBox(bar) : null;
  if (barBox) {
    const heightPx = `${Math.round(barBox.height)}px`;
    if (root.style.getPropertyValue(BAR_HEIGHT) !== heightPx) {
      root.style.setProperty(BAR_HEIGHT, heightPx);
    }
  } else {
    root.style.removeProperty(BAR_HEIGHT);
  }
  if (!tourLayoutIsDesktop(window.innerWidth)) {
    const picker = document.querySelector<HTMLElement>("#guided-tours");
    if (picker && !picker.hidden) {
      const phone = tourPhonePickerLayout({
        viewportHeight: window.innerHeight,
        exploreBottom: exploreBox?.bottom ?? null,
        compassTop: compass?.top ?? null,
        dockTop: dock?.top ?? null,
      });
      root.style.setProperty(PHONE_BOTTOM, `${phone.bottom}px`);
      root.style.setProperty(PHONE_MAX, `${phone.maxHeight}px`);
    } else {
      root.style.removeProperty(PHONE_BOTTOM);
      root.style.removeProperty(PHONE_MAX);
    }
    if (bar && !bar.hidden) {
      const play = tourPhonePlayLayout({
        viewportHeight: window.innerHeight,
        exploreBottom: exploreBox?.bottom ?? null,
        dockTop: dock?.top ?? null,
        cameraHeight: compass?.height ?? null,
        barHeight: barBox?.height ?? null,
      });
      root.style.setProperty(BAR_MAX, `${play.barMaxHeight}px`);
      root.style.setProperty(CAMERA_BOTTOM, `${play.cameraBottom}px`);
    } else {
      root.style.removeProperty(BAR_MAX);
      root.style.removeProperty(CAMERA_BOTTOM);
    }
    root.style.removeProperty(STACK_TOP);
    root.style.removeProperty(STACK_MAX);
    return;
  }
  root.style.removeProperty(BAR_MAX);
  root.style.removeProperty(CAMERA_BOTTOM);
  if (!layout) {
    root.style.removeProperty(STACK_TOP);
    root.style.removeProperty(STACK_MAX);
    return;
  }
  const topPx = `${Math.round(layout.top)}px`;
  const maxPx = `${Math.round(layout.maxHeight)}px`;
  if (root.style.getPropertyValue(STACK_TOP) !== topPx) {
    root.style.setProperty(STACK_TOP, topPx);
  }
  if (root.style.getPropertyValue(STACK_MAX) !== maxPx) {
    root.style.setProperty(STACK_MAX, maxPx);
  }
}

/** Keep the Tours panel in the left stack as Explore hides or the window moves. */
export function watchTourStack(): void {
  syncTourStack();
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
  watch("#tour-bar");
  watch("#guided-tours");
  const explore = document.querySelector("#explore");
  if (explore) {
    new MutationObserver(() => scheduleSync()).observe(explore, {
      attributes: true,
      attributeFilter: ["hidden"],
    });
  }
}
