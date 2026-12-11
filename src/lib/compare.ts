import {
  MONTH_NAMES,
  addMonths,
  formatTimelineLabel,
  gibsWmsUrl,
  nearestMonthIndex,
  ymEqual,
  ymToIndex,
  type LayerConfig,
  type YearMonth,
} from "./timeline";

/**
 * Comparison (A/B) mode model: the pure logic behind the swipe divider that
 * shows two months of the same layer side by side. The core change-detection
 * workflow (pre/post eruption, drought years, decade-apart snowlines).
 *
 * Opening Compare pins an earlier month on the left. The timeline keeps
 * driving the right side. Drag the divider to sweep between them.
 */

/** The divider never reaches the edges, so both sides stay visible. */
export const MIN_SPLIT = 0.08;
export const MAX_SPLIT = 0.92;

export function clampSplit(fraction: number): number {
  if (!Number.isFinite(fraction)) return 0.5;
  return Math.min(MAX_SPLIT, Math.max(MIN_SPLIT, fraction));
}

/** Map a pointer x within the viewport to a clamped split fraction. */
export function splitFromPointer(clientX: number, width: number): number {
  if (width <= 0) return 0.5;
  return clampSplit(clientX / width);
}

/**
 * Accessible description of the comparison, e.g. "Aug 2019 vs Aug 2024" — and
 * "2001 vs 2020" for an annual product.
 *
 * Labelled at the layer's own publishing cadence, like every other date the
 * app renders (the scrubber readout and the provenance line both go through
 * `formatTimelineLabel`). Annual layers enumerate as `{year, month: 1}`
 * placeholders (`monthRangeForLayer`), so formatting a comparison with the
 * plain month formatter printed "Jan 2001 vs Jan 2020" over a land-cover
 * swipe: a January that MCD12Q1 does not resolve. An annual IGBP composite
 * classifies a whole year, and a change-detection view that dates each side
 * to a month claims the product separates months — the same fabricated
 * precision the app refuses everywhere else, and contradicted on screen by
 * its own scrubber reading a bare year.
 */
export function compareCaption(
  layer: LayerConfig,
  pinned: YearMonth,
  live: YearMonth
): string {
  return `${formatTimelineLabel(layer, pinned)} vs ${formatTimelineLabel(layer, live)}`;
}

/**
 * Date field for the provenance readout: one month normally, and both months
 * — pinned (left, "before") first — while a comparison is on screen.
 *
 * The provenance line is the app's citation surface. It is the only readout
 * styled `user-select: text` precisely because researchers copy it into notes
 * and methods sections (see `.provenance` in style.css), so it travels off
 * screen in a way the divider's own date chips never do. While a comparison
 * was showing it still named `months[currentIndex]` alone, which dated a
 * two-month change-detection view to a single month: the globe drew August
 * 2019 left of the divider and August 2024 right of it, and the line a reader
 * would paste under the figure said only "Aug 2024". Half the imagery on
 * screen had no provenance at all, and the half that did was attributed to
 * the wrong side of the seam for everything left of the divider.
 *
 * Same provenance drop already fixed for the PNG filename (`exportMonthStamp`)
 * and the copied GetMap URL (`imageryUrlExport`), on the third and last
 * surface that carries a comparison's dates out of the app.
 *
 * Both sides format through `formatTimelineLabel`, so an annual product reads
 * "2001 vs 2020" rather than claiming a January that MCD12Q1 cannot resolve,
 * and the dedupe is on the BUILT LABELS rather than the months. A fresh
 * Compare opens on an earlier month, but a shared link can still pin the
 * month already on screen, and one image on both sides is one month of
 * provenance, not two.
 */
export function provenanceMonths(
  layer: LayerConfig,
  live: YearMonth,
  pinned?: YearMonth
): string {
  const liveLabel = formatTimelineLabel(layer, live);
  if (!pinned) return liveLabel;
  const pinnedLabel = formatTimelineLabel(layer, pinned);
  return pinnedLabel === liveLabel
    ? liveLabel
    : compareCaption(layer, pinned, live);
}

/**
 * Resolve a shared link's `pin=` month onto a slot the active layer actually
 * publishes, or `undefined` when the layer's record does not cover it.
 *
 * A deep link records the pinned month as a calendar year-month
 * (`viewState.ts`), but a layer's timeline is a list of published *slots*, and
 * for an annual product those slots are not consecutive months: MCD12Q1
 * enumerates as `{year, month: 1}` once per year (`monthRangeForLayer`), so 24
 * entries span 277 calendar months. main.ts restored the pin by subtracting
 * calendar indices (`ymToIndex(pin) - ymToIndex(months[0])`) and treating the
 * difference as a slot index — arithmetic that is only correct when the
 * timeline is dense monthly, and it failed both ways on land cover:
 *
 * - a genuine pin from 2003 onward computed an index past the end of a
 *   24-entry timeline, so every shared land-cover comparison silently came
 *   back with no comparison at all;
 * - a pin naming a month the product does not resolve (`pin=2001-07`) landed
 *   inside the array by accident and was pinned verbatim, putting a July of an
 *   annual composite on the left of the divider — a month MCD12Q1 cannot
 *   separate, requested as though it were an observation.
 *
 * The restore therefore snaps to the nearest published slot, the same
 * nearest-entry rule the timeline month already restores through
 * (`nearestMonthIndex` in main.ts), and keeps the containment check the
 * original code was reaching for by testing the record's *span* rather than an
 * index: a pin outside the published record is still declined rather than
 * snapped onto an endpoint, so a link never invents a comparison the sender
 * did not make.
 */
export function resolvePinnedMonth(
  months: YearMonth[],
  pin: YearMonth
): YearMonth | undefined {
  if (months.length === 0) return undefined;
  const wanted = ymToIndex(pin);
  if (
    wanted < ymToIndex(months[0]) ||
    wanted > ymToIndex(months[months.length - 1])
  ) {
    return undefined;
  }
  if (pin.day !== undefined) {
    const exact = months.findIndex(
      (entry) =>
        entry.year === pin.year &&
        entry.month === pin.month &&
        entry.day === pin.day
    );
    if (exact >= 0) return months[exact];
  }
  return months[nearestMonthIndex(months, pin)];
}

/** Comparing a month to itself shows nothing — callers surface a hint. */
export function isTrivialCompare(pinned: YearMonth, live: YearMonth): boolean {
  return ymEqual(pinned, live) && (pinned.day ?? 1) === (live.day ?? 1);
}

/** A decade, in months. A long record opens about this far back. */
const DECADE_MONTHS = 120;
/** Half a year. A record shorter than a year opens about this far back. */
const HALF_YEAR_MONTHS = 6;
/** A record shorter than this is treated as sub-year. */
const YEAR_MONTHS = 12;

/**
 * The date a Then or Now badge prints. The chips in CompareControls use this
 * so the opening choice and the words on screen cannot drift apart.
 */
export function compareChipDate(layer: LayerConfig, ym: YearMonth): string {
  if (layer.cadence === "annual") return String(ym.year);
  const mon = MONTH_NAMES[ym.month - 1];
  if (ym.day !== undefined) return `${ym.day} ${mon} ${ym.year}`;
  return `${mon} ${ym.year}`;
}

function withDay(ym: YearMonth, day: number | undefined): YearMonth {
  if (day === undefined) return { year: ym.year, month: ym.month };
  return { year: ym.year, month: ym.month, day };
}

function slotTime(ym: YearMonth): number {
  return Date.UTC(ym.year, ym.month - 1, ym.day ?? 1);
}

function closestDifferent(
  layer: LayerConfig,
  months: readonly YearMonth[],
  from: number,
  to: number,
  step: number,
  target: YearMonth,
  avoid: string
): number {
  const wanted = slotTime(target);
  let best = -1;
  let bestDist = Number.POSITIVE_INFINITY;
  for (let index = from; step > 0 ? index < to : index > to; index += step) {
    if (compareChipDate(layer, months[index]) === avoid) continue;
    const dist = Math.abs(slotTime(months[index]) - wanted);
    if (dist < bestDist) {
      bestDist = dist;
      best = index;
    }
  }
  return best;
}

/**
 * The two sides Compare shows when it opens.
 *
 * THEN is an earlier published step than NOW. A record of ten years or more
 * opens about ten years back, keeping the same month when that step exists.
 * A shorter record opens on its earliest step. A record shorter than a year
 * opens about six months back, or on the earliest step when six months would
 * fall off the start. When the month already on screen is the earliest
 * distinct date, NOW moves forward so the two badges still differ.
 * One published step cannot differ.
 */
export function defaultCompareSides(
  layer: LayerConfig,
  months: readonly YearMonth[],
  nowIndex: number
): { thenIndex: number; nowIndex: number } {
  const count = months.length;
  if (count < 2) return { thenIndex: 0, nowIndex: 0 };
  const live = Math.min(count - 1, Math.max(0, nowIndex));
  const span = ymToIndex(months[count - 1]) - ymToIndex(months[0]);
  const back =
    span >= DECADE_MONTHS
      ? DECADE_MONTHS
      : span < YEAR_MONTHS
        ? HALF_YEAR_MONTHS
        : span;
  const now = months[live];
  const avoid = compareChipDate(layer, now);
  const earlier = closestDifferent(
    layer,
    months,
    live - 1,
    -1,
    -1,
    withDay(addMonths(now, -back), now.day),
    avoid
  );
  if (earlier >= 0) return { thenIndex: earlier, nowIndex: live };

  const later = closestDifferent(
    layer,
    months,
    live + 1,
    count,
    1,
    withDay(addMonths(now, back), now.day),
    avoid
  );
  if (later >= 0) return { thenIndex: live, nowIndex: later };
  return { thenIndex: live, nowIndex: live };
}

/**
 * Month field for an exported figure's filename: `"2024-08"` normally, and
 * `"compare_2019-08-left_2024-08-right"` while a comparison is on screen.
 *
 * A comparison PNG holds two months of imagery, but the divider and its two
 * date chips are DOM overlays — the canvas readback that produces the file
 * captures the imagery and neither label. The filename is then the figure's
 * only surviving provenance, so it has to say both months and which side of
 * the seam each one is on; naming the live month alone would date a two-month
 * change-detection figure to a single month once it is in a slide deck. The
 * deep link already records the pin (main.ts `currentViewState`), and every
 * CSV export carries that link — the PNG is the surface that was dropping it.
 *
 * A trivial comparison shows one month on both sides, so it stamps as one.
 */
export function exportMonthStamp(live: YearMonth, pinned?: YearMonth): string {
  if (!pinned || isTrivialCompare(pinned, live)) return isoYm(live);
  return `compare_${isoYm(pinned)}-left_${isoYm(live)}-right`;
}

/**
 * Clipboard payload for the "Copy picture link" action: the GIBS WMS GetMap
 * URL for every month the view is actually built from, pinned ("before", left
 * of the divider) first.
 *
 * Same provenance drop as `exportMonthStamp` fixed for the PNG, on the other
 * export action. A comparison draws two months of imagery from two separate
 * GetMap requests (scene/CompareController loads the pinned one itself), but
 * the copied URL named only `months[currentIndex]` — so the artifact a user
 * pastes into a notebook or a methods section reproduced one side of a
 * change-detection view and silently discarded the other, with nothing in the
 * URL to say a second month was on screen. Both requests are already made by
 * the app; this hands over the pair it actually used rather than half of it.
 *
 * The dedupe is on the built URLs, not on the months, so the two cases that
 * genuinely render one image — a self-comparison, and a `static` (time-less)
 * layer whose URL carries no TIME param — collapse to a single line by
 * construction and cannot drift away from what `gibsWmsUrl` emits.
 */
export function imageryUrlExport(
  layer: LayerConfig,
  live: YearMonth,
  pinned?: YearMonth
): string {
  const liveUrl = gibsWmsUrl(layer, live);
  if (!pinned) return liveUrl;
  const pinnedUrl = gibsWmsUrl(layer, pinned);
  return pinnedUrl === liveUrl ? liveUrl : `${pinnedUrl}\n${liveUrl}`;
}

function isoYm(ym: YearMonth): string {
  const month = `${ym.year}-${String(ym.month).padStart(2, "0")}`;
  return ym.day ? `${month}-${String(ym.day).padStart(2, "0")}` : month;
}

/** A rectangle in viewport pixels. */
export interface ScreenBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Where the split line, its handle, and the two date badges sit. */
export interface CompareLineFit {
  /** CSS top, px. The line starts under the logo, search, and menus. */
  top: number;
  /** CSS bottom, px. The line stops above the timeline. */
  bottom: number;
  /** Handle center, px from the top of the line, in a clear stretch. */
  handle: number;
  /** Max width of the left date badge, px. */
  leftChip: number;
  /** Max width of the right date badge, px. */
  rightChip: number;
}

/** Width of the invisible grab strip. CSS uses the same number. */
const STRIP = 44;
/** Gap between the grab strip and a date badge. CSS uses the same number. */
const CHIP_OUTSET = 14;
const FROM_LINE = STRIP / 2 + CHIP_OUTSET;
const SCREEN_GAP = 12;
const HANDLE = 44;

function hasSize(box: ScreenBox): boolean {
  return box.right - box.left > 1 && box.bottom - box.top > 1;
}

function crosses(box: ScreenBox, x: number): boolean {
  return x >= box.left - 6 && x <= box.right + 6;
}

/**
 * Place the split so it stays off the logo, the search, the menus, and the
 * timeline. A side panel may cover the line. The handle then sits in the
 * tallest open stretch, where a finger can still grab it.
 */
export function fitCompareLine(
  width: number,
  height: number,
  split: number,
  above: ScreenBox[],
  below: ScreenBox[],
  avoid: ScreenBox[],
  cover: ScreenBox[]
): CompareLineFit {
  let top = SCREEN_GAP;
  for (const box of above) {
    if (!hasSize(box)) continue;
    top = Math.max(top, box.bottom + SCREEN_GAP);
  }
  let floor = height - SCREEN_GAP;
  for (const box of below) {
    if (!hasSize(box)) continue;
    floor = Math.min(floor, box.top - SCREEN_GAP);
  }
  const splitX = Math.min(width, Math.max(0, split * width));
  for (const box of avoid) {
    if (!hasSize(box) || !crosses(box, splitX)) continue;
    const next = box.top - SCREEN_GAP;
    if (next - top >= HANDLE + SCREEN_GAP) floor = Math.min(floor, next);
  }
  if (floor < top + HANDLE) floor = Math.min(height - SCREEN_GAP, top + HANDLE);

  const open: Array<[number, number]> = [];
  let cursor = top;
  const covers = cover
    .filter(
      (box) =>
        hasSize(box) &&
        crosses(box, splitX) &&
        box.bottom > top &&
        box.top < floor
    )
    .sort((a, b) => a.top - b.top);
  for (const box of covers) {
    const cutTop = Math.max(top, box.top);
    const cutBottom = Math.min(floor, box.bottom);
    if (cutTop - cursor >= HANDLE) open.push([cursor, cutTop]);
    cursor = Math.max(cursor, cutBottom);
  }
  if (floor - cursor >= HANDLE) open.push([cursor, floor]);
  if (open.length === 0) open.push([top, Math.max(floor, top + HANDLE)]);

  let best = open[0];
  for (const span of open) {
    if (span[1] - span[0] > best[1] - best[0]) best = span;
  }

  let rightEdge = width - SCREEN_GAP;
  for (const box of cover) {
    if (!hasSize(box)) continue;
    if (box.top < top + 72 && box.left > splitX) {
      rightEdge = Math.min(rightEdge, box.left - SCREEN_GAP);
    }
  }

  return {
    top,
    bottom: Math.max(0, height - floor),
    handle: Math.max(HANDLE / 2, (best[0] + best[1]) / 2 - top),
    leftChip: Math.max(0, splitX - FROM_LINE - SCREEN_GAP),
    rightChip: Math.max(0, rightEdge - splitX - FROM_LINE),
  };
}
