import { LAYERS, type YearMonth } from "./timeline";

/**
 * Snow water opens on a month that still holds northern snowpack.
 *
 * The newest published month is often late summer, when the microwave map
 * is a scatter of leftover cells. Winter and early spring are when the
 * Rockies and the rest of the northern snow belt read clearly. A shared
 * link that names a month stays on that month, and the timeline can still
 * visit any published month.
 */

/**
 * Rockies, where winter snow water is easiest to see.
 * Stay far enough out that the 25 km map is still the picture. Closer than
 * that, the coarse cells fade and the satellite photo takes over.
 * Stay inside 2.2 so a phone keeps this frame.
 */
export const SNOW_WATER_SHOWCASE_LAT = 44.5;
export const SNOW_WATER_SHOWCASE_LON = -110.5;
export const SNOW_WATER_SHOWCASE_DISTANCE = 2.05;

/** One plain sentence when the chosen month has little snow left. */
export const SNOW_WATER_SPARSE_NOTE =
  "This month has little snow. Try a winter month to see the snowpack.";

/** South, west, north, east. WMS 1.3 EPSG:4326 uses latitude first. */
export const SNOW_WATER_CARD_BBOX = "40,-120,52,-102";

function monthIndex(ym: YearMonth): number {
  return ym.year * 12 + (ym.month - 1);
}

function fromIndex(index: number): YearMonth {
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

function unpublished(ym: YearMonth): boolean {
  return (LAYERS.swe.unpublished ?? []).some(
    (gap) => gap.year === ym.year && gap.month === ym.month
  );
}

/** November through March, when northern snowpack is still on the ground. */
export function snowWaterMonthShowsSnowpack(month: number): boolean {
  return month === 11 || month === 12 || (month >= 1 && month <= 3);
}

/** July through September, when the northern map is clearly empty. */
export function snowWaterMonthHasLittleSnow(ym: YearMonth): boolean {
  return ym.month >= 7 && ym.month <= 9;
}

/** The sparse note belongs on a northern view of those empty months. */
export function snowWaterShowsSparseNote(
  ym: YearMonth,
  lat: number,
  photoShowing: boolean
): boolean {
  return !photoShowing && lat >= 0 && snowWaterMonthHasLittleSnow(ym);
}

/**
 * Latest published winter or early spring month at or before the record end.
 * With the August 2025 pin, that month is March 2025.
 */
export function snowWaterShowcaseMonth(
  latest: YearMonth = LAYERS.swe.latest ?? { year: 2025, month: 8 }
): YearMonth {
  let index = monthIndex(latest);
  const start = monthIndex(LAYERS.swe.start);
  while (index >= start) {
    const ym = fromIndex(index);
    if (snowWaterMonthShowsSnowpack(ym.month) && !unpublished(ym)) return ym;
    index -= 1;
  }
  return latest;
}

/** Card preview date, first of the showcase month. */
export function snowWaterCardTime(
  latest: YearMonth = LAYERS.swe.latest ?? { year: 2025, month: 8 }
): string {
  const ym = snowWaterShowcaseMonth(latest);
  return `${ym.year}-${String(ym.month).padStart(2, "0")}-01`;
}
