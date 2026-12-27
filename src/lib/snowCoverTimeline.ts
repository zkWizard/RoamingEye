import { LAYERS, type YearMonth } from "./timeline";

/**
 * Snow cover opens on a winter month over the Canada and United States
 * snow line, where yellow thin snow and red full cover both read.
 *
 * The newest month can be late spring or summer, when the north is mostly
 * bare. A shared link that names a month stays on that month, and the
 * timeline can still visit any published month.
 */

/**
 * The snow line across Canada and the northern United States. Distance is
 * from the centre of Earth. Far enough out that the snow colours stay on,
 * and the snow belt plus the bare land south of it both stay in the open
 * part of a laptop and a phone. Stay inside 2.2 so a phone keeps this frame.
 */
export const SNOW_COVER_SHOWCASE_LAT = 48;
export const SNOW_COVER_SHOWCASE_LON = -95;
export const SNOW_COVER_SHOWCASE_DISTANCE = 2.12;

/** One plain sentence when the chosen month has little snow left. */
export const SNOW_COVER_SPARSE_NOTE =
  "This month has little snow. Try a winter month to see where snow covers the land.";

/** South, west, north, east. WMS 1.3 EPSG:4326 uses latitude first. */
export const SNOW_COVER_CARD_BBOX = "40,-140,72,-55";

function monthIndex(ym: YearMonth): number {
  return ym.year * 12 + (ym.month - 1);
}

function fromIndex(index: number): YearMonth {
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

function unpublished(ym: YearMonth): boolean {
  return (LAYERS.snow.unpublished ?? []).some(
    (gap) => gap.year === ym.year && gap.month === ym.month
  );
}

/** November through March, when northern snow cover is easy to see. */
export function snowCoverMonthShowsSnow(month: number): boolean {
  return month === 11 || month === 12 || (month >= 1 && month <= 3);
}

/** June through September, when the northern map is clearly thin. */
export function snowCoverMonthHasLittleSnow(ym: YearMonth): boolean {
  return ym.month >= 6 && ym.month <= 9;
}

/** The sparse note belongs on a northern view of those thin months. */
export function snowCoverShowsSparseNote(
  ym: YearMonth,
  lat: number,
  photoShowing: boolean
): boolean {
  return !photoShowing && lat >= 0 && snowCoverMonthHasLittleSnow(ym);
}

/**
 * Latest published winter month at or before the record end.
 * With the November 2026 pin, that month is November 2026.
 */
export function snowCoverShowcaseMonth(
  latest: YearMonth = LAYERS.snow.latest ?? { year: 2026, month: 11 }
): YearMonth {
  let index = monthIndex(latest);
  const start = monthIndex(LAYERS.snow.start);
  while (index >= start) {
    const ym = fromIndex(index);
    if (snowCoverMonthShowsSnow(ym.month) && !unpublished(ym)) return ym;
    index -= 1;
  }
  return latest;
}

/** Card preview date, first of the showcase month. */
export function snowCoverCardTime(
  latest: YearMonth = LAYERS.snow.latest ?? { year: 2026, month: 11 }
): string {
  const ym = snowCoverShowcaseMonth(latest);
  return `${ym.year}-${String(ym.month).padStart(2, "0")}-01`;
}
