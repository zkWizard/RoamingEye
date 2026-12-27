/**
 * Keep My Places under Explore and above the camera row on a laptop,
 * and above the timeline, beside the camera stack, on a phone.
 */

const GAP = 8;

export interface MyPlacesDesktopLayout {
  top: number;
  left: number;
  maxHeight: number;
}

export interface MyPlacesPhoneLayout {
  left: number;
  bottom: number;
  maxHeight: number;
}

export function myPlacesDesktopLayout(input: {
  viewportHeight: number;
  exploreBottom: number | null;
  actionsBottom: number | null;
  compassTop: number | null;
  dockTop: number | null;
  insightsRight?: number | null;
  insightsLeft?: number | null;
}): MyPlacesDesktopLayout {
  const top = Math.round(
    Math.max(input.exploreBottom ?? 0, input.actionsBottom ?? 0, 76) + GAP
  );
  const insightsOpen =
    input.insightsRight != null &&
    input.insightsRight > 0 &&
    (input.insightsLeft == null || input.insightsLeft < 240);
  const left = insightsOpen ? Math.round((input.insightsRight ?? 0) + GAP) : 16;
  const floor = Math.min(
    input.compassTop != null && input.compassTop > 0
      ? input.compassTop
      : input.viewportHeight,
    input.dockTop != null && input.dockTop > 0
      ? input.dockTop
      : input.viewportHeight,
    input.viewportHeight - 12
  );
  return {
    top,
    left,
    maxHeight: Math.max(140, Math.round(floor - top - GAP)),
  };
}

export function myPlacesPhoneLayout(input: {
  viewportHeight: number;
  searchBottom: number | null;
  discoverBottom: number | null;
  surpriseBottom: number | null;
  exploreBottom: number | null;
  cameraRight: number | null;
  dockTop: number | null;
  attributionTop: number | null;
}): MyPlacesPhoneLayout {
  const floor = Math.max(
    input.searchBottom ?? 0,
    input.discoverBottom ?? 0,
    input.surpriseBottom ?? 0,
    input.exploreBottom ?? 0
  );
  const dockTop = Math.min(
    input.dockTop ?? input.viewportHeight - 180,
    input.attributionTop ?? input.viewportHeight
  );
  const left =
    input.cameraRight != null && input.cameraRight > 0
      ? Math.round(input.cameraRight + GAP)
      : 9;
  return {
    left,
    bottom: Math.max(GAP, Math.round(input.viewportHeight - dockTop + GAP)),
    maxHeight: Math.max(132, Math.round(dockTop - floor - GAP * 3)),
  };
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

function phoneLayout(): boolean {
  return window.matchMedia("(max-width: 540px), (max-height: 460px)").matches;
}

/** Place the open drawer so it stays clear of nearby chrome. */
export function placeMyPlacesDrawer(root: HTMLElement): void {
  if (typeof document === "undefined" || root.hidden) return;
  const doc = document.documentElement;
  if (phoneLayout()) {
    const layout = myPlacesPhoneLayout({
      viewportHeight: window.innerHeight,
      searchBottom: visibleBox(".search")?.bottom ?? null,
      discoverBottom:
        visibleBox("#discover-open")?.bottom ??
        visibleBox(".discover-open")?.bottom ??
        null,
      surpriseBottom: visibleBox(".surprise-me")?.bottom ?? null,
      exploreBottom: visibleBox("#explore")?.bottom ?? null,
      cameraRight: visibleBox(".tilt-dock")?.right ?? null,
      dockTop: visibleBox("#controls")?.top ?? null,
      attributionTop: visibleBox(".attribution")?.top ?? null,
    });
    doc.style.setProperty("--my-places-left", `${layout.left}px`);
    doc.style.setProperty("--my-places-bottom", `${layout.bottom}px`);
    doc.style.setProperty("--my-places-max", `${layout.maxHeight}px`);
    doc.style.removeProperty("--my-places-top");
    return;
  }

  const layout = myPlacesDesktopLayout({
    viewportHeight: window.innerHeight,
    exploreBottom: visibleBox("#explore")?.bottom ?? null,
    actionsBottom: visibleBox("#actions")?.bottom ?? null,
    compassTop: visibleBox(".tilt-dock")?.top ?? null,
    dockTop: visibleBox("#controls")?.top ?? null,
    insightsRight: visibleBox(".place-insights.is-open")?.right ?? null,
    insightsLeft: visibleBox(".place-insights.is-open")?.left ?? null,
  });
  doc.style.setProperty("--my-places-top", `${layout.top}px`);
  doc.style.setProperty("--my-places-max", `${layout.maxHeight}px`);
  doc.style.setProperty("--my-places-left", `${layout.left}px`);
  doc.style.removeProperty("--my-places-bottom");
}

export function clearMyPlacesPlace(): void {
  if (typeof document === "undefined") return;
  const doc = document.documentElement;
  doc.style.removeProperty("--my-places-top");
  doc.style.removeProperty("--my-places-max");
  doc.style.removeProperty("--my-places-left");
  doc.style.removeProperty("--my-places-bottom");
}
