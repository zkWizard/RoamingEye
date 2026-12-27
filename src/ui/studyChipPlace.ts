/**
 * Keep the close-up chip off the search, Explore, and chart controls.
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

/** Place the close-up chip in the open band under the top controls. */
export function placeStudyChip(chip: HTMLElement): void {
  if (
    typeof document === "undefined" ||
    !chip.classList.contains("is-visible")
  ) {
    return;
  }
  const search = visibleBox(".search");
  const discover = visibleBox("#discover-open") ?? visibleBox(".discover-open");
  const explore = visibleBox("#explore");
  const actions = visibleBox("#actions");
  const surprise = visibleBox("#surprise-me");
  const photoChip = document.querySelector(".probe.is-photo-chip")
    ? visibleBox(".probe.is-photo-chip .probe__photo-chip")
    : null;
  const floor = Math.max(
    search?.bottom ?? 0,
    discover?.bottom ?? 0,
    explore?.bottom ?? 0,
    actions?.bottom ?? 0,
    surprise?.bottom ?? 0,
    photoChip?.bottom ?? 0
  );
  const top = Math.round(Math.max(floor, 8) + GAP);
  chip.style.top = `${top}px`;
}
