/**
 * Keep the Space Station live card between Explore and the camera row
 * on a laptop, and above the timeline on a phone.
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

/** Place the live card and lift the phone camera row so nothing overlaps. */
export function placeIssCard(card: HTMLElement): void {
  if (typeof document === "undefined" || card.hidden) return;
  const root = document.documentElement;
  if (phoneLayout()) {
    const dock = visibleBox("#controls");
    const surprise = visibleBox(".surprise-me");
    const search = visibleBox(".search");
    const discover = visibleBox("#discover-open");
    const floor = Math.max(
      search?.bottom ?? 0,
      discover?.bottom ?? 0,
      surprise?.bottom ?? 0
    );
    const dockTop = dock?.top ?? window.innerHeight - 180;
    root.style.setProperty(
      "--iss-card-bottom",
      `${Math.max(GAP, Math.round(window.innerHeight - dockTop + GAP))}px`
    );
    card.style.maxHeight = `${Math.max(120, Math.round(dockTop - floor - GAP * 3))}px`;
    const cardBox = card.getBoundingClientRect();
    const tiltBottom = Math.max(
      GAP,
      Math.round(window.innerHeight - cardBox.top + GAP)
    );
    root.style.setProperty("--iss-tilt-bottom", `${tiltBottom}px`);
    root.style.removeProperty("--iss-card-top");
    root.style.removeProperty("--iss-card-max");
    return;
  }

  const explore = visibleBox("#explore");
  const tilt = visibleBox(".tilt-dock");
  const dock = visibleBox("#controls");
  const top = Math.round((explore?.bottom ?? 120) + GAP);
  const floor = Math.min(
    tilt?.top ?? window.innerHeight,
    dock?.top ?? window.innerHeight
  );
  const maxHeight = Math.max(140, Math.round(floor - top - GAP));
  root.style.setProperty("--iss-card-top", `${top}px`);
  root.style.setProperty("--iss-card-max", `${maxHeight}px`);
  root.style.removeProperty("--iss-card-bottom");
  root.style.removeProperty("--iss-tilt-bottom");
  card.style.maxHeight = "";
}

export function clearIssCardPlace(): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.style.removeProperty("--iss-card-top");
  root.style.removeProperty("--iss-card-max");
  root.style.removeProperty("--iss-card-bottom");
  root.style.removeProperty("--iss-tilt-bottom");
}
