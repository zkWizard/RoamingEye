/**
 * Keep the Share this view sheet between the top chrome and the dock,
 * so Close, Copy link, and the postcard stay tappable.
 */

const GAP = 10;

export interface ShareSheetLayout {
  top: number;
  maxHeight: number;
  width: number;
}

export function shareSheetLayout(input: {
  viewportWidth: number;
  viewportHeight: number;
  topChromeBottom: number | null;
  bottomChromeTop: number | null;
  phone: boolean;
}): ShareSheetLayout {
  const fallbackTop = input.phone ? 168 : 118;
  const fallbackFloor = input.viewportHeight - (input.phone ? 214 : 148);
  const top = Math.round((input.topChromeBottom ?? fallbackTop) + GAP);
  const floor = Math.round(input.bottomChromeTop ?? fallbackFloor);
  const maxHeight = Math.max(240, floor - top - GAP);
  const width = input.phone
    ? Math.max(280, Math.min(input.viewportWidth - 20, 370))
    : Math.max(300, Math.min(384, input.viewportWidth - 32));
  return { top, maxHeight, width };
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

function maxBottom(selectors: readonly string[]): number | null {
  let bottom: number | null = null;
  for (const selector of selectors) {
    const box = visibleBox(selector);
    if (!box) continue;
    bottom = bottom == null ? box.bottom : Math.max(bottom, box.bottom);
  }
  return bottom;
}

function minTop(selectors: readonly string[]): number | null {
  let top: number | null = null;
  for (const selector of selectors) {
    const box = visibleBox(selector);
    if (!box) continue;
    top = top == null ? box.top : Math.min(top, box.top);
  }
  return top;
}

/** Measure the live chrome and park the open sheet in the gap. */
export function placeShareSheet(root: HTMLElement): void {
  const phone =
    document.querySelector("#app.mobile-compact-ui") !== null ||
    window.matchMedia("(max-width: 540px)").matches;
  const layout = shareSheetLayout({
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
    topChromeBottom: maxBottom([
      ".overlay--top",
      ".search",
      ".actions",
      "#explore",
      ".surprise-me",
      ".happening-now",
    ]),
    bottomChromeTop: minTop(["#controls", ".attribution"]),
    phone,
  });
  root.style.setProperty("--share-sheet-top", `${layout.top}px`);
  root.style.setProperty("--share-sheet-max", `${layout.maxHeight}px`);
  root.style.setProperty("--share-sheet-width", `${layout.width}px`);
}
