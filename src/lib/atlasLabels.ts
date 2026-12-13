import { READABLE_LABEL_OPACITY } from "./atlasBorders";

/**
 * A few large place names drawn on data layers.
 *
 * Country names and positions come from the Natural Earth country file the
 * borders overlay already loads. Ocean names are a short built-in list of
 * the five oceans, not a downloaded feed. The overlay turns the picks into
 * sprites so a PNG and a recorded tour include them.
 */

export interface AtlasPlace {
  name: string;
  lat: number;
  lon: number;
  kind: "country" | "ocean";
}

/**
 * Natural Earth `NAME` to the words on the globe. Large countries, plus
 * the places an earthquake answer names, so that group can show its name.
 * The picker still keeps only a few of the most face-on labels.
 */
const COUNTRY_LABELS: Record<string, string> = {
  Canada: "Canada",
  "United States of America": "United States",
  Mexico: "Mexico",
  Brazil: "Brazil",
  Greenland: "Greenland",
  Russia: "Russia",
  China: "China",
  India: "India",
  Australia: "Australia",
  Algeria: "Algeria",
  Kazakhstan: "Kazakhstan",
  Argentina: "Argentina",
  "South Africa": "South Africa",
  "Saudi Arabia": "Saudi Arabia",
  Indonesia: "Indonesia",
  Egypt: "Egypt",
  Japan: "Japan",
  Philippines: "Philippines",
  Chile: "Chile",
  "Papua New Guinea": "Papua New Guinea",
};

/** The five oceans, placed by hand on open water. */
export const OCEAN_LABELS: readonly AtlasPlace[] = [
  { name: "Atlantic Ocean", lat: 28, lon: -40, kind: "ocean" },
  { name: "Pacific Ocean", lat: 0, lon: -150, kind: "ocean" },
  { name: "Indian Ocean", lat: -20, lon: 80, kind: "ocean" },
  { name: "Arctic Ocean", lat: 82, lon: 0, kind: "ocean" },
  { name: "Southern Ocean", lat: -62, lon: 40, kind: "ocean" },
];

export function countryDisplayName(name: unknown): string | null {
  if (typeof name !== "string") return null;
  return COUNTRY_LABELS[name] ?? null;
}

/** Centre of the longest ring. Good enough for a 1:110m country label. */
export function longestRingCentroid(
  rings: readonly (readonly (readonly [number, number])[])[]
): { lon: number; lat: number } | null {
  let best: readonly (readonly [number, number])[] | null = null;
  for (const ring of rings) {
    if (ring.length < 3) continue;
    if (!best || ring.length > best.length) best = ring;
  }
  if (!best) return null;
  const last = best.length - 1;
  const closed =
    best[0]?.[0] === best[last]?.[0] && best[0]?.[1] === best[last]?.[1];
  const end = closed ? last : best.length;
  if (end < 3) return null;
  let lon = 0;
  let lat = 0;
  for (let i = 0; i < end; i++) {
    const point = best[i];
    if (!point) continue;
    lon += point[0];
    lat += point[1];
  }
  return { lon: lon / end, lat: lat / end };
}

export interface LabelCandidate {
  kind: "country" | "ocean";
  /** 1 faces the camera, 0 is the limb, negative is the far side. */
  facing: number;
  x: number;
  y: number;
  /** Half the painted pill, in screen pixels. Omitted keeps a center gap. */
  halfW?: number;
  halfH?: number;
}

export interface LabelBox {
  x: number;
  y: number;
  halfW: number;
  halfH: number;
}

export interface ScreenRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface ScreenMark {
  x: number;
  y: number;
  radius: number;
}

function labelHitsMark(
  center: { x: number; y: number },
  half: { w: number; h: number },
  mark: ScreenMark,
  gap: number
): boolean {
  const nearestX = Math.min(
    Math.max(mark.x, center.x - half.w),
    center.x + half.w
  );
  const nearestY = Math.min(
    Math.max(mark.y, center.y - half.h),
    center.y + half.h
  );
  const dx = nearestX - mark.x;
  const dy = nearestY - mark.y;
  const limit = mark.radius + gap;
  return dx * dx + dy * dy < limit * limit;
}

/**
 * Move a label so its box clears nearby marks.
 * A name sitting on a mark steps away, preferring up, then the
 * sides. A label that is already clear stays put.
 */
export function shiftLabelOffMarks(
  center: { x: number; y: number },
  half: { w: number; h: number },
  marks: readonly ScreenMark[],
  gap = 10
): { x: number; y: number } {
  if (!marks.some((mark) => labelHitsMark(center, half, mark, gap))) {
    return { x: center.x, y: center.y };
  }
  const directions = [
    { x: 0, y: -1 },
    { x: 1, y: -0.4 },
    { x: -1, y: -0.4 },
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: 1 },
  ];
  let best: { x: number; y: number; cost: number } | null = null;
  for (const dir of directions) {
    const len = Math.hypot(dir.x, dir.y) || 1;
    const ux = dir.x / len;
    const uy = dir.y / len;
    let need = 0;
    for (const mark of marks) {
      if (!labelHitsMark(center, half, mark, gap)) continue;
      const reach =
        mark.radius + gap + Math.abs(ux) * half.w + Math.abs(uy) * half.h + 2;
      const along = (center.x - mark.x) * ux + (center.y - mark.y) * uy;
      need = Math.max(need, reach - along);
    }
    const next = { x: center.x + ux * need, y: center.y + uy * need };
    if (marks.some((mark) => labelHitsMark(next, half, mark, gap))) continue;
    const cost = need + (uy > 0 ? 48 : 0);
    if (!best || cost < best.cost) best = { x: next.x, y: next.y, cost };
  }
  if (!best) return { x: center.x, y: center.y - (half.h + gap + 36) };
  return { x: best.x, y: best.y };
}

/**
 * On-screen disk of the globe while the camera looks at its centre.
 * A degree near the limb is only a few pixels, so the geocentric angle
 * is the wrong test for whether the letters stay on the picture.
 */
export function globeDiskPx(input: {
  camLen: number;
  fovRad: number;
  height: number;
  cx: number;
  cy: number;
  radius?: number;
}): { cx: number; cy: number; radius: number } {
  const globe = input.radius ?? 1;
  const alpha = Math.asin(
    Math.min(0.999, globe / Math.max(globe + 1e-4, input.camLen))
  );
  const radius =
    (Math.tan(alpha) / Math.tan(input.fovRad / 2)) * (input.height / 2);
  return { cx: input.cx, cy: input.cy, radius };
}

/** Every corner of the word sits inside the disk, with a little room. */
export function labelInsideDisk(
  box: LabelBox,
  disk: { cx: number; cy: number; radius: number },
  margin = 8
): boolean {
  const limit = disk.radius - margin;
  if (!(limit > 0)) return false;
  const limit2 = limit * limit;
  const xs = [box.x - box.halfW, box.x + box.halfW];
  const ys = [box.y - box.halfH, box.y + box.halfH];
  for (const x of xs) {
    for (const y of ys) {
      const dx = x - disk.cx;
      const dy = y - disk.cy;
      if (dx * dx + dy * dy > limit2) return false;
    }
  }
  return true;
}

/**
 * The whole word has to sit on the picture, clear of the panels.
 * A name that runs under the side panel or the timeline reads as cut off.
 */
export function labelClearsFrame(
  box: LabelBox,
  viewport: { width: number; height: number },
  obstacles: readonly ScreenRect[],
  margin = 8
): boolean {
  const left = box.x - box.halfW;
  const right = box.x + box.halfW;
  const top = box.y - box.halfH;
  const bottom = box.y + box.halfH;
  if (
    left < margin ||
    top < margin ||
    right > viewport.width - margin ||
    bottom > viewport.height - margin
  ) {
    return false;
  }
  for (const rect of obstacles) {
    const clear =
      right < rect.left - margin ||
      left > rect.right + margin ||
      bottom < rect.top - margin ||
      top > rect.bottom + margin;
    if (!clear) return false;
  }
  return true;
}

/** A screen rectangle a compare label has to miss. A seam is the split line. */
export interface CompareBlock extends ScreenRect {
  seam?: boolean;
}

function missesBlock(
  center: { x: number; y: number },
  half: { w: number; h: number },
  rect: ScreenRect,
  margin: number
): boolean {
  const left = center.x - half.w;
  const right = center.x + half.w;
  const top = center.y - half.h;
  const bottom = center.y + half.h;
  return (
    right < rect.left - margin ||
    left > rect.right + margin ||
    bottom < rect.top - margin ||
    top > rect.bottom + margin
  );
}

/**
 * Move a country or ocean name so the compare line and its badges do not
 * cut it. The split is drawn twice, once for each month, so a pill that
 * crosses the line is sliced. A name that already sits clear stays put.
 * One that cannot sit wholly on the picture, off the line and the badges,
 * comes back null and the caller leaves it off.
 */
export function settleLabelOffCompare(
  center: { x: number; y: number },
  half: { w: number; h: number },
  input: {
    blocks: readonly CompareBlock[];
    viewport: { width: number; height: number };
    chrome?: readonly ScreenRect[];
    disk?: { cx: number; cy: number; radius: number } | null;
    margin?: number;
    /** Limb and panel test. Defaults to `half`. */
    frameHalf?: { w: number; h: number };
  }
): { x: number; y: number } | null {
  const margin = input.margin ?? 8;
  const frame = input.frameHalf ?? half;
  const chrome = input.chrome ?? [];
  const fits = (spot: { x: number; y: number }): boolean => {
    const box = { x: spot.x, y: spot.y, halfW: frame.w, halfH: frame.h };
    if (!labelClearsFrame(box, input.viewport, chrome, margin)) return false;
    if (input.disk && !labelInsideDisk(box, input.disk, margin)) return false;
    return input.blocks.every((block) =>
      missesBlock(spot, half, block, margin)
    );
  };
  if (input.blocks.length === 0 || fits(center)) {
    return { x: center.x, y: center.y };
  }

  const seams = input.blocks.filter((block) => block.seam);
  const pads = input.blocks.filter((block) => !block.seam);
  const spots: { x: number; y: number }[] = [];
  for (const pad of pads) {
    spots.push({ x: center.x, y: pad.top - margin - half.h - 1 });
    spots.push({ x: center.x, y: pad.bottom + margin + half.h + 1 });
  }
  for (const seam of seams) {
    const leftX = seam.left - margin - half.w - 1;
    const rightX = seam.right + margin + half.w + 1;
    spots.push({ x: leftX, y: center.y }, { x: rightX, y: center.y });
    for (const pad of pads) {
      const above = pad.top - margin - half.h - 1;
      const below = pad.bottom + margin + half.h + 1;
      spots.push(
        { x: leftX, y: above },
        { x: leftX, y: below },
        { x: rightX, y: above },
        { x: rightX, y: below }
      );
    }
  }

  let best: { x: number; y: number; cost: number } | null = null;
  for (const spot of spots) {
    if (!fits(spot)) continue;
    let penalty = 0;
    for (const seam of seams) {
      const mid = (seam.left + seam.right) / 2;
      if (Math.abs(center.x - mid) <= 1) {
        const roomLeft = mid;
        const roomRight = input.viewport.width - mid;
        const preferLeft = roomLeft >= roomRight;
        if (preferLeft && spot.x > mid) penalty += 2;
        if (!preferLeft && spot.x < mid) penalty += 2;
        continue;
      }
      if (center.x < mid && spot.x > mid) penalty += 500;
      if (center.x > mid && spot.x < mid) penalty += 500;
    }
    const dx = spot.x - center.x;
    const dy = spot.y - center.y;
    const cost = Math.hypot(dx, dy) + penalty + (dy < 0 ? 24 : 0);
    if (!best || cost < best.cost) best = { x: spot.x, y: spot.y, cost };
  }
  return best ? { x: best.x, y: best.y } : null;
}

function labelsCrowd(
  a: LabelCandidate,
  b: LabelCandidate,
  centerGap: number,
  boxGap: number
): boolean {
  const aw = a.halfW;
  const ah = a.halfH;
  const bw = b.halfW;
  const bh = b.halfH;
  if (
    aw !== undefined &&
    ah !== undefined &&
    bw !== undefined &&
    bh !== undefined
  ) {
    return (
      Math.abs(a.x - b.x) < aw + bw + boxGap &&
      Math.abs(a.y - b.y) < ah + bh + boxGap
    );
  }
  return (a.x - b.x) ** 2 + (a.y - b.y) ** 2 < centerGap * centerGap;
}

/**
 * Which names to draw this frame. The most face-on win, and two names that
 * would sit on top of each other collapse to one. A fade too faint to read
 * is left off, so a resting view never shows a ghost of a name.
 */
export function pickAtlasLabels(
  items: readonly LabelCandidate[],
  options: {
    countryOpacity: number;
    oceanOpacity: number;
    limit?: number;
    minGapPx?: number;
    /** Extra pixels between pill boxes. Used when a name reports its size. */
    boxGapPx?: number;
    minFacing?: number;
  }
): boolean[] {
  const limit = options.limit ?? 5;
  const gap = options.minGapPx ?? 76;
  const boxGap = options.boxGapPx ?? 12;
  const minFacing = options.minFacing ?? 0.5;
  const ranked = items
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => {
      const fade =
        item.kind === "ocean" ? options.oceanOpacity : options.countryOpacity;
      return fade >= READABLE_LABEL_OPACITY && item.facing >= minFacing;
    })
    .sort((a, b) => b.item.facing - a.item.facing);
  const chosen: LabelCandidate[] = [];
  const on = items.map(() => false);
  for (const { item, index } of ranked) {
    if (chosen.length >= limit) break;
    const crowded = chosen.some((point) =>
      labelsCrowd(item, point, gap, boxGap)
    );
    if (crowded) continue;
    chosen.push(item);
    on[index] = true;
  }
  return on;
}
