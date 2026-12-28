/**
 * Keep the Countries card under Explore and above the camera row on a
 * laptop, and above the timeline on a phone. A short wide window uses
 * the same phone placement as a narrow one.
 */

import type { PairFrameView } from "../../lib/placeFrame";

const GAP = 8;
export const COUNTRY_PHONE_QUERY = "(max-width: 540px), (max-height: 460px)";

export interface CountryDesktopLayout {
  top: number;
  maxHeight: number;
}

export interface CountryPhoneLayout {
  left: number;
  bottom: number;
  maxHeight: number;
}

export function countryDesktopLayout(input: {
  viewportHeight: number;
  exploreBottom: number | null;
  actionsBottom: number | null;
  compassTop: number | null;
  dockTop: number | null;
}): CountryDesktopLayout {
  const top = Math.round(
    Math.max(input.exploreBottom ?? 0, input.actionsBottom ?? 0, 76) + GAP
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

export function countryPhoneLayout(input: {
  viewportHeight: number;
  searchBottom: number | null;
  discoverBottom: number | null;
  surpriseBottom: number | null;
  exploreBottom: number | null;
  dockTop: number | null;
  attributionTop: number | null;
}): CountryPhoneLayout {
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
  return {
    left: 9,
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

export function countryPhoneLayoutActive(): boolean {
  return window.matchMedia(COUNTRY_PHONE_QUERY).matches;
}

/** Place the open card so it stays clear of nearby chrome. */
export function placeCountryExplorer(root: HTMLElement): void {
  if (typeof document === "undefined" || root.hidden) return;
  const doc = document.documentElement;
  if (countryPhoneLayoutActive()) {
    const layout = countryPhoneLayout({
      viewportHeight: window.innerHeight,
      searchBottom: visibleBox(".search")?.bottom ?? null,
      discoverBottom:
        visibleBox("#discover-open")?.bottom ??
        visibleBox(".discover-open")?.bottom ??
        null,
      surpriseBottom: visibleBox(".surprise-me")?.bottom ?? null,
      exploreBottom: visibleBox("#explore")?.bottom ?? null,
      dockTop: visibleBox("#controls")?.top ?? null,
      attributionTop: visibleBox(".attribution")?.top ?? null,
    });
    doc.style.setProperty("--country-explorer-left", `${layout.left}px`);
    doc.style.setProperty("--country-explorer-bottom", `${layout.bottom}px`);
    doc.style.setProperty("--country-explorer-max", `${layout.maxHeight}px`);
    doc.style.removeProperty("--country-explorer-top");
    return;
  }

  const layout = countryDesktopLayout({
    viewportHeight: window.innerHeight,
    exploreBottom: visibleBox("#explore")?.bottom ?? null,
    actionsBottom: visibleBox("#actions")?.bottom ?? null,
    compassTop: visibleBox(".tilt-dock")?.top ?? null,
    dockTop: visibleBox("#controls")?.top ?? null,
  });
  doc.style.setProperty("--country-explorer-top", `${layout.top}px`);
  doc.style.setProperty("--country-explorer-max", `${layout.maxHeight}px`);
  doc.style.removeProperty("--country-explorer-left");
  doc.style.removeProperty("--country-explorer-bottom");
}

export function clearCountryExplorerPlace(): void {
  if (typeof document === "undefined") return;
  const doc = document.documentElement;
  doc.style.removeProperty("--country-explorer-top");
  doc.style.removeProperty("--country-explorer-max");
  doc.style.removeProperty("--country-explorer-left");
  doc.style.removeProperty("--country-explorer-bottom");
}

function fraction(value: number, whole: number): number {
  if (!(whole > 0) || !Number.isFinite(value)) return 0;
  return Math.min(0.85, Math.max(0, value / whole));
}

/** Open screen left after the card and nearby chrome. */
export function measureCountryFrame(root: HTMLElement): PairFrameView {
  const width = Math.max(1, window.innerWidth);
  const height = Math.max(1, window.innerHeight);
  const card = root.hidden ? null : root.getBoundingClientRect();
  const explore = visibleBox("#explore");
  const search = visibleBox(".search");
  const dock = visibleBox("#controls");
  const tilt = visibleBox(".tilt-dock");
  const topPx =
    Math.max(
      explore?.bottom ?? 0,
      search?.bottom ?? 0,
      countryPhoneLayoutActive() ? 0 : 76
    ) + (countryPhoneLayoutActive() ? 28 : 0);
  let bottomPx = 0;
  if (dock) bottomPx = Math.max(bottomPx, height - dock.top);
  if (tilt && !countryPhoneLayoutActive()) {
    bottomPx = Math.max(bottomPx, height - tilt.top);
  }
  let left = 0.02;
  const right = 0.02;
  if (card && card.width > 8 && card.height > 8) {
    if (countryPhoneLayoutActive()) {
      bottomPx = Math.max(bottomPx, height - card.top);
    } else {
      left = Math.max(left, fraction(card.right + GAP, width));
    }
  }
  return {
    fovDeg: 45,
    aspect: width / height,
    occlude: {
      top: fraction(topPx + GAP, height),
      right,
      bottom: fraction(bottomPx + GAP, height),
      left,
    },
    padding: countryPhoneLayoutActive() ? 0.08 : 0.05,
  };
}
