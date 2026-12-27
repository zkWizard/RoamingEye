import { tiltLiftToClearDock } from "../lib/dockClearance";

const LIFT = "--tilt-dock-lift";

let watching = false;
let frame = 0;
let currentLift = 0;

function boxOf(el: HTMLElement | null): DOMRect | null {
  if (!el || el.hidden) return null;
  const box = el.getBoundingClientRect();
  if (box.width < 1 || box.height < 1) return null;
  return box;
}

/** Raise N, 3D, Whole Earth, and Orbit here when they would sit on the timeline. */
export function syncDockClearance(): void {
  if (typeof document === "undefined") return;
  const app = document.getElementById("app");
  const tilt = boxOf(document.querySelector<HTMLElement>(".tilt-dock"));
  const dock = boxOf(document.querySelector<HTMLElement>("#controls"));
  if (!app || !tilt || !dock) return;
  const lift = tiltLiftToClearDock({
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
    tilt,
    dock,
    currentLift,
  });
  if (lift === currentLift) return;
  currentLift = lift;
  app.style.setProperty(LIFT, `${lift}px`);
  // The wonder card mounts on document.body, so it cannot read a lift
  // that lives only on #app.
  document.documentElement.style.setProperty(LIFT, `${lift}px`);
  window.dispatchEvent(new Event("resize"));
}

function scheduleSync(): void {
  if (frame) return;
  frame = window.requestAnimationFrame(() => {
    frame = 0;
    syncDockClearance();
  });
}

/** Keep the camera row clear as the timeline grows, shrinks, or the window changes. */
export function watchDockClearance(): void {
  syncDockClearance();
  if (watching || typeof window === "undefined") return;
  watching = true;
  const observer = new ResizeObserver(() => scheduleSync());
  const watch = (selector: string) => {
    const el = document.querySelector(selector);
    if (el) observer.observe(el);
  };
  watch("#controls");
  watch(".overlay--bottom");
  watch(".tilt-dock");
  window.addEventListener("resize", scheduleSync);
  const controls = document.querySelector("#controls");
  if (controls) {
    new MutationObserver(() => scheduleSync()).observe(controls, {
      attributes: true,
      attributeFilter: ["class"],
    });
  }
}
