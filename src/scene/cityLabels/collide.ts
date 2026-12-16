/**
 * Greedy screen collision for city labels. The caller passes boxes already
 * sorted: the first box wins when two overlap.
 */

export interface ScreenBox {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ElementRect {
  id: string;
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Turn a measured UI rectangle into a collision box, grown by `pad`. */
export function boxesFromRects(
  rects: readonly ElementRect[],
  pad = 6
): ScreenBox[] {
  const out: ScreenBox[] = [];
  for (const rect of rects) {
    if (rect.width < 8 || rect.height < 8) continue;
    out.push({
      id: rect.id,
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
      w: rect.width + pad * 2,
      h: rect.height + pad * 2,
    });
  }
  return out;
}

export interface LabelViewport {
  width: number;
  height: number;
  padLeft: number;
  padRight: number;
  padTop: number;
  padBottom: number;
}

export function keepVisibleLabels(
  ordered: readonly ScreenBox[],
  viewport: LabelViewport,
  gap: number,
  limit: number,
  reserved: readonly ScreenBox[] = []
): string[] {
  if (limit <= 0) return [];
  const kept: ScreenBox[] = [...reserved];
  const ids: string[] = [];
  for (const box of ordered) {
    if (ids.length >= limit) break;
    if (!inside(box, viewport)) continue;
    if (kept.some((other) => overlaps(box, other, gap))) continue;
    kept.push(box);
    ids.push(box.id);
  }
  return ids;
}

/** Compass, 3D, and Orbit here, stacked on the lower right of a phone. */
export function phoneControlBox(width: number, height: number): ScreenBox {
  const w = 168;
  const h = 210;
  return {
    id: "tilt-dock",
    x: Math.round(width - 8 - w / 2),
    y: Math.round(height - 150 - h / 2),
    w,
    h,
  };
}

function inside(box: ScreenBox, viewport: LabelViewport): boolean {
  const left = box.x - box.w / 2;
  const right = box.x + box.w / 2;
  const top = box.y - box.h / 2;
  const bottom = box.y + box.h / 2;
  return (
    left >= viewport.padLeft &&
    right <= viewport.width - viewport.padRight &&
    top >= viewport.padTop &&
    bottom <= viewport.height - viewport.padBottom
  );
}

function overlaps(a: ScreenBox, b: ScreenBox, gap: number): boolean {
  return (
    Math.abs(a.x - b.x) < (a.w + b.w) / 2 + gap &&
    Math.abs(a.y - b.y) < (a.h + b.h) / 2 + gap
  );
}
