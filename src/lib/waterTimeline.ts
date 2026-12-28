import type { YearMonth } from "./timeline";

/**
 * Daily OPERA surface-water maps, offered one month at a time.
 *
 * GIBS serves OPERA_L3_Dynamic_Surface_Water_Extent-HLS as a daily PNG
 * product. The timeline stays monthly, so each offered month is addressed
 * by a real calendar day: the 15th when that day has a usable map, otherwise
 * the nearest usable day in the same month. A month with no usable day is
 * omitted. The default first-of-month TIME used by monthly composites would
 * ask for days this product does not paint (2016-01-01 is empty).
 *
 * Verified 2026-12-26 against live WMTS GetCapabilities, DescribeDomains,
 * and WMS world maps:
 * advertised ranges 2016-01-07/2024-06-02 and 2024-06-04/2026-12-24, both
 * P1D. Capabilities still list June 2021 through December 2022, but every
 * day in those months paints only a few leftover pixels, so those months
 * are unpublished here. 2024-01-15, 2024-03-15, and 2024-04-15 are likewise
 * empty or nearly empty, and fall back to 14 January, 10 March, and 16 April.
 */

/** Mid-month day used when that day has a usable map. */
export const WATER_MID_MONTH_DAY = 15;

/**
 * Lake Michigan on 15 June 2026. A world GetMap of this daily swath layer
 * is mostly empty strips, so the picture card uses this close preview instead.
 */
export const WATER_CARD_TIME = "2026-06-15";
/** South, west, north, east. WMS 1.3 EPSG:4326 uses latitude first. */
export const WATER_CARD_BBOX = "41.6,-88.2,46.1,-84.6";

/**
 * June 2026 paints Lake Michigan as one lake. Everyday Surface water searches
 * open this month so the view is water, not a blank swath.
 */
export const WATER_SHOWCASE_MONTH = { year: 2026, month: 6 } as const;

export const WATER_SHOWCASE_LAT = 44.0;
export const WATER_SHOWCASE_LON = -87.0;
/**
 * Close enough that Lake Michigan fills the open map beside the view picker
 * and above the dock. The water map stays sharp at this height. Stay inside
 * 2.2 so a phone keeps this frame.
 */
export const WATER_SHOWCASE_DISTANCE = 1.52;

/**
 * August 2026 paints Lake Mead. A search that names Lake Mead, the Lake Mead
 * tour stop, and the Lake Mead wonder use this month.
 */
export const WATER_MEAD_MONTH = { year: 2026, month: 8 } as const;
export const WATER_MEAD_LAT = 36.14;
export const WATER_MEAD_LON = -114.46;
/** The old Lake Mead water search height, far enough that the water map reads. */
export const WATER_MEAD_DISTANCE = 1.82;

/** First month the product can offer. The advertised record starts 2016-01-07. */
export const WATER_START: YearMonth = { year: 2016, month: 1 };

/** Newest month with a verified mid-month (or fallback) day, as of 2026-12-26. */
export const WATER_LATEST: YearMonth = { year: 2026, month: 12 };

/**
 * Months inside the advertised record whose every day is empty or nearly
 * empty. June 2021 through December 2022 is the long gap. Live capabilities
 * on 2026-12-26 no longer split that span out, but the maps are still blank.
 */
export const WATER_UNPUBLISHED_MONTHS: readonly YearMonth[] = [
  { year: 2021, month: 6 },
  { year: 2021, month: 7 },
  { year: 2021, month: 8 },
  { year: 2021, month: 9 },
  { year: 2021, month: 10 },
  { year: 2021, month: 11 },
  { year: 2021, month: 12 },
  { year: 2022, month: 1 },
  { year: 2022, month: 2 },
  { year: 2022, month: 3 },
  { year: 2022, month: 4 },
  { year: 2022, month: 5 },
  { year: 2022, month: 6 },
  { year: 2022, month: 7 },
  { year: 2022, month: 8 },
  { year: 2022, month: 9 },
  { year: 2022, month: 10 },
  { year: 2022, month: 11 },
  { year: 2022, month: 12 },
];

/**
 * Months whose 15th is not a usable map, keyed by year-month.
 * Values are the nearest usable day in that month, verified 2026-12-26.
 */
export const WATER_FALLBACK_DAYS: Readonly<Record<string, number>> = {
  "2024-01": 14,
  "2024-03": 10,
  "2024-04": 16,
};

function monthKey(ym: YearMonth): string {
  return `${ym.year}-${String(ym.month).padStart(2, "0")}`;
}

function monthIndex(ym: YearMonth): number {
  return ym.year * 12 + (ym.month - 1);
}

/** Whether this calendar month is one the water timeline must not offer. */
export function isWaterUnpublished(ym: YearMonth): boolean {
  return WATER_UNPUBLISHED_MONTHS.some(
    (gap) => gap.year === ym.year && gap.month === ym.month
  );
}

/**
 * The calendar day that addresses this month, or null when the month is
 * outside the pinned record or has no usable day.
 */
export function waterAddress(ym: YearMonth): YearMonth | null {
  if (monthIndex(ym) < monthIndex(WATER_START)) return null;
  if (monthIndex(ym) > monthIndex(WATER_LATEST)) return null;
  if (isWaterUnpublished(ym)) return null;
  const fallback = WATER_FALLBACK_DAYS[monthKey(ym)];
  const day = fallback ?? WATER_MID_MONTH_DAY;
  return { year: ym.year, month: ym.month, day };
}

/** Attach the addressed day to every published water month. */
export function waterMonths(months: readonly YearMonth[]): YearMonth[] {
  const out: YearMonth[] = [];
  for (const ym of months) {
    const addressed = waterAddress(ym);
    if (addressed) out.push(addressed);
  }
  return out;
}
