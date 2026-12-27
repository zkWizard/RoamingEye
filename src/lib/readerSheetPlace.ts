/**
 * Where a Save video or About sheet sits so it clears the Explore chips,
 * the bottom dock, and the N, 3D, and Orbit here buttons.
 *
 * The sheet is anchored by its bottom edge. A shorter card stays inside
 * the same gap, so checking the tallest allowed box is enough.
 */

export interface Rect {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface SheetPlace {
  left: number;
  width: number;
  /** Distance from the viewport bottom to the sheet's bottom edge. */
  bottom: number;
  maxHeight: number;
}

const MARGIN = 12;
const GAP = 12;
const MAX_WIDTH = 360;

function usable(rect: Rect | null | undefined): Rect | null {
  if (!rect) return null;
  if (rect.right - rect.left < 8 || rect.bottom - rect.top < 8) return null;
  return rect;
}

function overlapsX(left: number, width: number, rect: Rect): boolean {
  return left < rect.right && left + width > rect.left;
}

export function placeReaderSheet(
  view: { width: number; height: number },
  obstacles: {
    dock?: Rect | null;
    tilt?: Rect | null;
    explore?: Rect | null;
    /** Bottom of the wordmark and search, so the sheet starts below them. */
    headerBottom?: number;
  }
): SheetPlace {
  const dock = usable(obstacles.dock);
  const tilt = usable(obstacles.tilt);
  const phone = view.width <= 540;
  let width = Math.min(MAX_WIDTH, Math.max(160, view.width - MARGIN * 2));
  let left = Math.round((view.width - width) / 2);
  // A phone stacks N, 3D, and Orbit on the left. Sitting the card beside
  // that column leaves room for both video choices.
  if (phone && tilt) {
    left = Math.round(tilt.right + GAP);
    width = Math.max(160, view.width - left - MARGIN);
  }

  let floor = view.height - MARGIN;
  if (dock) floor = Math.min(floor, dock.top);
  if (tilt && !(phone && left >= tilt.right)) floor = Math.min(floor, tilt.top);

  const bottom = Math.max(MARGIN, Math.round(view.height - floor + GAP));
  let ceiling = Math.max(MARGIN, obstacles.headerBottom ?? 72);
  const explore = usable(obstacles.explore);
  if (explore && overlapsX(left, width, explore)) {
    ceiling = Math.max(ceiling, Math.round(explore.bottom));
  }
  const sheetBottom = view.height - bottom;
  const maxHeight = Math.max(120, Math.round(sheetBottom - ceiling - GAP));
  return { left, width, bottom, maxHeight };
}

/**
 * Save video sits off the middle of the globe. A laptop card stays on the
 * left, under Explore and above the camera buttons. A phone card is a
 * compact strip just above the timeline. About this layer keeps
 * placeReaderSheet.
 */
export function placeSaveVideoSheet(
  view: { width: number; height: number },
  obstacles: {
    dock?: Rect | null;
    tilt?: Rect | null;
    explore?: Rect | null;
    headerBottom?: number;
  }
): SheetPlace {
  const dock = usable(obstacles.dock);
  const tilt = usable(obstacles.tilt);
  const explore = usable(obstacles.explore);
  const phone = view.width <= 540;
  const left = phone
    ? MARGIN
    : Math.round(explore?.left ?? tilt?.left ?? MARGIN);
  const width = phone
    ? Math.max(160, view.width - MARGIN * 2)
    : Math.min(MAX_WIDTH, Math.max(160, view.width - left - MARGIN));

  let floor = view.height - MARGIN;
  if (dock) floor = Math.min(floor, dock.top);
  if (!phone && tilt) floor = Math.min(floor, tilt.top);

  const bottom = Math.max(MARGIN, Math.round(view.height - floor + GAP));
  let ceiling = Math.max(MARGIN, obstacles.headerBottom ?? 72);
  if (explore && overlapsX(left, width, explore)) {
    ceiling = Math.max(ceiling, Math.round(explore.bottom));
  }
  const sheetBottom = view.height - bottom;
  const room = Math.max(120, Math.round(sheetBottom - ceiling - GAP));
  const maxHeight = phone ? Math.min(room, 280) : room;
  return { left, width, bottom, maxHeight };
}

/** The tallest box the sheet is allowed to occupy. */
export function sheetRect(viewHeight: number, place: SheetPlace): Rect {
  const bottom = viewHeight - place.bottom;
  return {
    left: place.left,
    right: place.left + place.width,
    bottom,
    top: bottom - place.maxHeight,
  };
}

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return (
    a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
  );
}
