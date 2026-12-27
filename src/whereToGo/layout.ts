/**
 * Keep the finder under Explore and above the camera row on a laptop.
 * A phone uses the full width above the timeline. Camera buttons hide
 * while the list is open.
 */

const GAP = 8;

export interface FinderDesktopLayout {
  top: number;
  maxHeight: number;
}

export interface FinderPhoneLayout {
  left: number;
  bottom: number;
  maxHeight: number;
}

export function finderDesktopLayout(input: {
  viewportHeight: number;
  exploreBottom: number | null;
  actionsBottom: number | null;
  todayBottom: number | null;
  compassTop: number | null;
  dockTop: number | null;
}): FinderDesktopLayout {
  const top = Math.round(
    Math.max(
      input.exploreBottom ?? 0,
      input.actionsBottom ?? 0,
      input.todayBottom ?? 0,
      76
    ) + GAP
  );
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
    maxHeight: Math.max(140, Math.round(floor - top - GAP)),
  };
}

export function finderPhoneLayout(input: {
  viewportHeight: number;
  searchBottom: number | null;
  discoverBottom: number | null;
  surpriseBottom: number | null;
  exploreBottom: number | null;
  todayBottom: number | null;
  cameraTop: number | null;
  dockTop: number | null;
  attributionTop: number | null;
}): FinderPhoneLayout {
  const floor = Math.max(
    input.searchBottom ?? 0,
    input.discoverBottom ?? 0,
    input.surpriseBottom ?? 0,
    input.exploreBottom ?? 0,
    input.todayBottom ?? 0
  );
  const chromeTop = Math.min(
    input.cameraTop != null && input.cameraTop > 0
      ? input.cameraTop
      : input.viewportHeight,
    input.dockTop ?? input.viewportHeight - 180,
    input.attributionTop ?? input.viewportHeight
  );
  return {
    left: 9,
    bottom: Math.max(GAP, Math.round(input.viewportHeight - chromeTop + GAP)),
    maxHeight: Math.max(132, Math.round(chromeTop - floor - GAP * 3)),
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

export function phoneFinderLayout(): boolean {
  return window.matchMedia("(max-width: 540px)").matches;
}

/** Place the open finder so it stays clear of nearby chrome. */
export function placeWhereToGoFinder(root: HTMLElement): void {
  if (typeof document === "undefined" || root.hidden) return;
  const doc = document.documentElement;
  const todayBottom =
    visibleBox("#today-earth-label")?.bottom ??
    visibleBox(".today-earth-label")?.bottom ??
    null;
  if (phoneFinderLayout()) {
    const layout = finderPhoneLayout({
      viewportHeight: window.innerHeight,
      searchBottom: visibleBox(".search")?.bottom ?? null,
      discoverBottom:
        visibleBox("#discover-open")?.bottom ??
        visibleBox(".discover-open")?.bottom ??
        null,
      surpriseBottom: visibleBox(".surprise-me")?.bottom ?? null,
      exploreBottom: visibleBox("#explore")?.bottom ?? null,
      todayBottom,
      cameraTop: visibleBox(".tilt-dock")?.top ?? null,
      dockTop: visibleBox("#controls")?.top ?? null,
      attributionTop: visibleBox(".attribution")?.top ?? null,
    });
    doc.style.setProperty("--where-to-go-left", `${layout.left}px`);
    doc.style.setProperty("--where-to-go-bottom", `${layout.bottom}px`);
    doc.style.setProperty("--where-to-go-max", `${layout.maxHeight}px`);
    doc.style.removeProperty("--where-to-go-top");
    return;
  }

  const layout = finderDesktopLayout({
    viewportHeight: window.innerHeight,
    exploreBottom: visibleBox("#explore")?.bottom ?? null,
    actionsBottom: visibleBox("#actions")?.bottom ?? null,
    todayBottom,
    compassTop: visibleBox(".tilt-dock")?.top ?? null,
    dockTop: visibleBox("#controls")?.top ?? null,
  });
  doc.style.setProperty("--where-to-go-top", `${layout.top}px`);
  doc.style.setProperty("--where-to-go-max", `${layout.maxHeight}px`);
  doc.style.removeProperty("--where-to-go-left");
  doc.style.removeProperty("--where-to-go-bottom");
}

export function clearWhereToGoPlace(): void {
  if (typeof document === "undefined") return;
  const doc = document.documentElement;
  doc.style.removeProperty("--where-to-go-top");
  doc.style.removeProperty("--where-to-go-max");
  doc.style.removeProperty("--where-to-go-left");
  doc.style.removeProperty("--where-to-go-bottom");
}
