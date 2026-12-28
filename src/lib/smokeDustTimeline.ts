import { LAYERS, type YearMonth } from "./timeline";

/**
 * Smoke and dust opens on a summer month over the Atlantic, where Sahara
 * dust streams west and the plume is easiest to see.
 *
 * The newest month is often autumn, when that stream is thin and the view
 * looks like a plain photo. A shared link that names a month stays on that
 * month, and the timeline can still visit any published month.
 */

/**
 * Tropical Atlantic, where Sahara dust leaves West Africa. Distance is
 * from the centre of Earth. Far enough out that the dust colours stay on,
 * and the stream plus the coast both stay in the open part of a laptop
 * and a phone. Stay inside 2.2 so a phone keeps this frame.
 */
export const SMOKE_DUST_SHOWCASE_LAT = 17;
export const SMOKE_DUST_SHOWCASE_LON = -20;
export const SMOKE_DUST_SHOWCASE_DISTANCE = 2.12;

/**
 * Phone frame for the same dust stream. The tall narrow view and the
 * camera buttons on the left cover the ocean side of a laptop frame, so
 * the phone looks farther west and a little farther out. The plume then
 * sits in the open map, with the coast still on screen.
 */
export const SMOKE_DUST_PHONE_LAT = 16;
export const SMOKE_DUST_PHONE_LON = -24;
export const SMOKE_DUST_PHONE_DISTANCE = 2.16;

/** One plain sentence when the chosen month is outside the dust season. */
export const SMOKE_DUST_SPARSE_NOTE =
  "Sahara dust is easiest to see in summer. Try a summer month.";

/** South, west, north, east. WMS 1.3 EPSG:4326 uses latitude first. */
export const SMOKE_DUST_CARD_BBOX = "2,-48,34,8";

function monthIndex(ym: YearMonth): number {
  return ym.year * 12 + (ym.month - 1);
}

function fromIndex(index: number): YearMonth {
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

function unpublished(ym: YearMonth): boolean {
  return (LAYERS.aerosol.unpublished ?? []).some(
    (gap) => gap.year === ym.year && gap.month === ym.month
  );
}

/** May through August, when Sahara dust streams across the Atlantic. */
export function smokeDustMonthShowsStream(month: number): boolean {
  return month >= 5 && month <= 8;
}

/** The sparse note belongs on an Atlantic view outside that season. */
export function smokeDustShowsSparseNote(
  ym: YearMonth,
  lat: number,
  lon: number,
  photoShowing: boolean
): boolean {
  if (photoShowing || smokeDustMonthShowsStream(ym.month)) return false;
  return lat >= 0 && lat <= 35 && lon >= -55 && lon <= 15;
}

/**
 * Latest published summer month at or before the record end.
 * With the October 2026 pin, that month is August 2026.
 */
export function smokeDustShowcaseMonth(
  latest: YearMonth = LAYERS.aerosol.latest ?? { year: 2026, month: 10 }
): YearMonth {
  let index = monthIndex(latest);
  const start = monthIndex(LAYERS.aerosol.start);
  while (index >= start) {
    const ym = fromIndex(index);
    if (smokeDustMonthShowsStream(ym.month) && !unpublished(ym)) return ym;
    index -= 1;
  }
  return latest;
}

/** Card preview date, first of the showcase month. */
export function smokeDustCardTime(
  latest: YearMonth = LAYERS.aerosol.latest ?? { year: 2026, month: 10 }
): string {
  const ym = smokeDustShowcaseMonth(latest);
  return `${ym.year}-${String(ym.month).padStart(2, "0")}-01`;
}
