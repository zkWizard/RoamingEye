/**
 * Keep the Measure card under Explore and above the camera row on a laptop,
 * and above the timeline, beside the camera stack, on a phone.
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

/** Place the Measure card and lift the phone camera row so nothing overlaps. */
export function placeMeasureCard(root: HTMLElement): void {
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
    const intro = visibleBox("#intro") ?? visibleBox(".intro__caption");
    const floor = Math.max(
      search?.bottom ?? 0,
      discover?.bottom ?? 0,
      surprise?.bottom ?? 0,
      explore?.bottom ?? 0,
      intro && intro.top < window.innerHeight * 0.45 ? intro.bottom : 0
    );
    let dockTop = Math.min(
      dock?.top ?? window.innerHeight - 180,
      attribution?.top ?? window.innerHeight
    );
    if (intro && intro.top >= window.innerHeight * 0.45) {
      dockTop = Math.min(dockTop, intro.top);
    }
    doc.style.setProperty(
      "--measure-card-bottom",
      `${Math.max(GAP, Math.round(window.innerHeight - dockTop + GAP))}px`
    );
    root.style.maxHeight = `${Math.max(132, Math.round(dockTop - floor - GAP * 3))}px`;
    doc.style.removeProperty("--measure-card-top");
    doc.style.removeProperty("--measure-card-max");
    doc.style.removeProperty("--measure-tilt-bottom");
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
  doc.style.setProperty("--measure-card-top", `${top}px`);
  doc.style.setProperty("--measure-card-max", `${maxHeight}px`);
  doc.style.removeProperty("--measure-card-bottom");
  root.style.maxHeight = "";
}

export function clearMeasureCardPlace(): void {
  if (typeof document === "undefined") return;
  const doc = document.documentElement;
  doc.style.removeProperty("--measure-card-top");
  doc.style.removeProperty("--measure-card-max");
  doc.style.removeProperty("--measure-card-bottom");
}
