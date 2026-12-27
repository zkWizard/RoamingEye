/**
 * Keep the Draw region card under Explore and above the camera row on a
 * laptop, and above the timeline, beside the camera stack, on a phone.
 * When the history chart is open, keep that chart in the same clear gaps.
 */

const GAP = 8;

function visibleBox(selector: string): DOMRect | null {
  const node = document.querySelector(selector);
  if (!(node instanceof HTMLElement) || node.hidden) return null;
  const style = window.getComputedStyle(node);
  if (style.display === "none" || style.visibility === "hidden") return null;
  const box = node.getBoundingClientRect();
  if (box.width < 1 || box.height < 1) return null;
  return box;
}

function phoneLayout(): boolean {
  return window.matchMedia("(max-width: 540px), (max-height: 460px)").matches;
}

/** Place the Draw region card so it stays clear of nearby controls. */
export function placeDrawRegionCard(root: HTMLElement): void {
  if (typeof document === "undefined" || root.hidden) return;
  const doc = document.documentElement;
  if (phoneLayout()) {
    const dock = visibleBox("#controls");
    const surprise = visibleBox(".surprise-me");
    const search = visibleBox(".search");
    const discover =
      visibleBox("#discover-open") ?? visibleBox(".discover-open");
    const explore = visibleBox("#explore");
    const attribution = visibleBox(".attribution");
    const floor = Math.max(
      search?.bottom ?? 0,
      discover?.bottom ?? 0,
      surprise?.bottom ?? 0,
      explore?.bottom ?? 0
    );
    const dockTop = Math.min(
      dock?.top ?? window.innerHeight - 180,
      attribution?.top ?? window.innerHeight
    );
    doc.style.setProperty(
      "--draw-card-bottom",
      `${Math.max(GAP, Math.round(window.innerHeight - dockTop + GAP))}px`
    );
    root.style.maxHeight = `${Math.max(132, Math.round(dockTop - floor - GAP * 3))}px`;
    doc.style.removeProperty("--draw-card-top");
    doc.style.removeProperty("--draw-card-max");
    placeDrawRegionChart();
    return;
  }

  const explore = visibleBox("#explore");
  const actions = visibleBox("#actions");
  const search = visibleBox(".search");
  const tilt = visibleBox(".tilt-dock");
  const dock = visibleBox("#controls");
  const top = Math.round(
    Math.max(explore?.bottom ?? 0, actions?.bottom ?? 0, search?.bottom ?? 0) +
      GAP
  );
  const floor = Math.min(
    tilt?.top ?? window.innerHeight,
    dock?.top ?? window.innerHeight
  );
  const maxHeight = Math.max(140, Math.round(floor - top - GAP));
  doc.style.setProperty("--draw-card-top", `${top}px`);
  doc.style.setProperty("--draw-card-max", `${maxHeight}px`);
  root.style.maxHeight = "";
  root.style.left = "";
  root.style.right = "";
  root.style.transform = "";
  root.style.width = "";
  placeDrawRegionChart();
}

/** Keep the history chart under Explore or search, and above the camera row. */
export function placeDrawRegionChart(): void {
  if (typeof document === "undefined") return;
  const app = document.getElementById("app");
  if (!app?.classList.contains("is-draw-summary")) {
    clearDrawRegionChartPlace();
    return;
  }
  const probe = document.querySelector("#probe-panel.is-open");
  if (!(probe instanceof HTMLElement)) return;

  if (phoneLayout()) {
    const search = visibleBox(".search");
    const discover =
      visibleBox("#discover-open") ?? visibleBox(".discover-open");
    const card = visibleBox(".draw-banner:not([hidden])");
    const top = Math.round(
      Math.max(search?.bottom ?? 0, discover?.bottom ?? 0) + GAP
    );
    const floor = card?.top ?? window.innerHeight - 280;
    setProbePlace(top, Math.max(160, Math.round(floor - top - GAP)));
    return;
  }

  const explore = visibleBox("#explore");
  const actions = visibleBox("#actions");
  const search = visibleBox(".search");
  const tilt = visibleBox(".tilt-dock");
  const dock = visibleBox("#controls");
  const top = Math.round(
    Math.max(explore?.bottom ?? 0, actions?.bottom ?? 0, search?.bottom ?? 0) +
      GAP
  );
  const floor = Math.min(
    tilt?.top ?? window.innerHeight,
    dock?.top ?? window.innerHeight
  );
  setProbePlace(top, Math.max(180, Math.round(floor - top - GAP)));
}

function setProbePlace(top: number, maxHeight: number): void {
  const doc = document.documentElement;
  const nextTop = `${top}px`;
  const nextMax = `${maxHeight}px`;
  if (doc.style.getPropertyValue("--draw-probe-top") !== nextTop) {
    doc.style.setProperty("--draw-probe-top", nextTop);
  }
  if (doc.style.getPropertyValue("--draw-probe-max") !== nextMax) {
    doc.style.setProperty("--draw-probe-max", nextMax);
  }
}

export function clearDrawRegionCardPlace(): void {
  if (typeof document === "undefined") return;
  const doc = document.documentElement;
  doc.style.removeProperty("--draw-card-top");
  doc.style.removeProperty("--draw-card-max");
  doc.style.removeProperty("--draw-card-bottom");
  clearDrawRegionChartPlace();
}

function clearDrawRegionChartPlace(): void {
  const doc = document.documentElement;
  doc.style.removeProperty("--draw-probe-top");
  doc.style.removeProperty("--draw-probe-max");
}
