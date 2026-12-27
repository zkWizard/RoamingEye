import {
  LAYERS,
  compareYm,
  monthRangeForLayer,
  nearestMonthIndex,
  type LayerConfig,
  type YearMonth,
} from "./timeline";

/**
 * Day-by-day rain for recent weeks.
 *
 * GetCapabilities on 26 December 2026 lists no monthly or multi-day IMERG
 * accumulation. The usable layer is the daily rate, IMERG_Precipitation_Rate.
 * DescribeDomains that day ended at 2026-12-25, inside one contiguous range
 * that starts 2026-05-27. The scrubber therefore steps every published day
 * across the last 60 days, pulled back to the first of that month so a month
 * is either all published days or a single first-day entry. Older months stay
 * one entry each, labelled as one day, because that is all the picture is.
 *
 * GIBS advertises a few interior day gaps. Those dates answer HTTP 404 with
 * no CORS header, so the timeline omits them rather than asking for a blank
 * tile. If the newest compiled or probed day is itself unpublished, the
 * scrubber walks back to the latest published day.
 */

/** Inclusive length of the day-by-day stretch before the month snap. */
export const RAIN_DAILY_DAYS = 60;

/**
 * Newest published IMERG day. DescribeDomains on 26 December 2026 ended
 * 2026-12-25, and that day's tile answered HTTP 200. Boot can move this
 * forward. It never moves backward.
 */
const COMPILED_RAIN_DAY: YearMonth = { year: 2026, month: 12, day: 25 };

/**
 * Days GIBS does not distribute inside the IMERG record. Measured from
 * WMTS GetCapabilities on 26 December 2026 and confirmed with tile
 * requests: each of these dates answers 404, and the neighbouring days
 * answer 200.
 */
export const RAIN_UNPUBLISHED_DAYS: readonly YearMonth[] = [
  { year: 2025, month: 10, day: 23 },
  { year: 2025, month: 10, day: 24 },
  { year: 2025, month: 10, day: 25 },
  { year: 2025, month: 10, day: 26 },
  { year: 2025, month: 10, day: 27 },
  { year: 2025, month: 10, day: 28 },
  { year: 2025, month: 10, day: 29 },
  { year: 2026, month: 2, day: 3 },
  { year: 2026, month: 2, day: 10 },
  { year: 2026, month: 2, day: 11 },
  { year: 2026, month: 5, day: 25 },
  { year: 2026, month: 5, day: 26 },
];

let rainLatestDay: YearMonth = { ...COMPILED_RAIN_DAY };

export function rainLatestDayStamp(): YearMonth {
  return {
    year: rainLatestDay.year,
    month: rainLatestDay.month,
    day: rainLatestDay.day,
  };
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function stamp(day: YearMonth): number {
  return Date.UTC(day.year, day.month - 1, day.day ?? 1);
}

export function compareDays(a: YearMonth, b: YearMonth): number {
  return stamp(a) - stamp(b);
}

function addDays(day: YearMonth, delta: number): YearMonth {
  const date = new Date(Date.UTC(day.year, day.month - 1, day.day ?? 1));
  date.setUTCDate(date.getUTCDate() + delta);
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  };
}

function sameDay(a: YearMonth, b: YearMonth): boolean {
  return (
    a.year === b.year && a.month === b.month && (a.day ?? 1) === (b.day ?? 1)
  );
}

/** True when GIBS published this IMERG day. */
export function rainDayPublished(day: YearMonth): boolean {
  if (day.day === undefined || day.day < 1 || day.day > 31) return false;
  const start = { ...LAYERS.precip.start, day: 1 };
  if (compareDays(day, start) < 0) return false;
  return !RAIN_UNPUBLISHED_DAYS.some((gap) => sameDay(gap, day));
}

/**
 * Latest published IMERG day on or before `day`. Walks back across a gap
 * so a missing newest day never becomes the date the globe asks for.
 */
export function lastPublishedRainDay(day: YearMonth): YearMonth {
  const start = { ...LAYERS.precip.start, day: 1 };
  let cursor: YearMonth = {
    year: day.year,
    month: day.month,
    day: day.day ?? 1,
  };
  while (compareDays(cursor, start) >= 0) {
    if (rainDayPublished(cursor)) return cursor;
    cursor = addDays(cursor, -1);
  }
  return start;
}

/** Move the newest rain day forward. A stale answer does not rewind it. */
export function setRainLatestDay(day: YearMonth): boolean {
  if (day.day === undefined || day.day < 1 || day.day > 31) return false;
  const published = lastPublishedRainDay(day);
  if (compareDays(published, rainLatestDay) <= 0) return false;
  rainLatestDay = {
    year: published.year,
    month: published.month,
    day: published.day,
  };
  return true;
}

/** Test hook. Production boot does not call this. */
export function resetRainLatestDay(): void {
  rainLatestDay = { ...COMPILED_RAIN_DAY };
}

/**
 * Test hook. Lets a unit test place the newest day inside an older window
 * so gap skipping can be checked. Production boot does not call this.
 */
export function pinRainLatestDayForTest(day: YearMonth): void {
  rainLatestDay = {
    year: day.year,
    month: day.month,
    day: day.day ?? 1,
  };
}

/**
 * Date the rain globe should ask GIBS for. A bare month is not a valid
 * IMERG TIME, and a day past the published end answers 404. Surprise me
 * and the scrubber both go through this so Pacific Northwest rain never
 * requests precip as a month token.
 */
export function rainFetchDate(ym: YearMonth): YearMonth {
  if (ym.day !== undefined) return lastPublishedRainDay(ym);
  const latest = rainRecordEnd();
  if (ym.year === latest.year && ym.month === latest.month) return latest;
  return lastPublishedRainDay({ year: ym.year, month: ym.month, day: 1 });
}

/**
 * The last day the rain scrubber may offer. The compiled day and the layer's
 * latest month can move independently: a newer month with no parsed day ends
 * on that month's first day, and a day past the layer's latest month is not
 * offered. An unpublished end walks back to the latest published day.
 */
export function rainRecordEnd(): YearMonth {
  const latest = LAYERS.precip.latest ?? {
    year: rainLatestDay.year,
    month: rainLatestDay.month,
  };
  const pinned = { year: rainLatestDay.year, month: rainLatestDay.month };
  const order = compareYm(latest, pinned);
  let end: YearMonth;
  if (order > 0) end = { year: latest.year, month: latest.month, day: 1 };
  else if (order < 0) {
    end = {
      year: latest.year,
      month: latest.month,
      day: daysInMonth(latest.year, latest.month),
    };
  } else {
    const last = daysInMonth(latest.year, latest.month);
    end = {
      year: latest.year,
      month: latest.month,
      day: Math.min(rainLatestDay.day ?? 1, last),
    };
  }
  return lastPublishedRainDay(end);
}

function dailyWindowStart(end: YearMonth): YearMonth {
  const back = addDays(end, -(RAIN_DAILY_DAYS - 1));
  const snapped = { year: back.year, month: back.month, day: 1 };
  const recordStart = { ...LAYERS.precip.start, day: 1 };
  return compareDays(snapped, recordStart) < 0 ? recordStart : snapped;
}

/**
 * One older-month entry. The usual address is the first day. If that day
 * sits in a GIBS gap, the entry uses the next published day in the month,
 * or the month is omitted when the whole month is unpublished.
 */
function olderMonthEntry(month: YearMonth): YearMonth | null {
  const last = daysInMonth(month.year, month.month);
  for (let day = 1; day <= last; day++) {
    const candidate = { year: month.year, month: month.month, day };
    if (!rainDayPublished(candidate)) continue;
    return day === 1 ? { year: month.year, month: month.month } : candidate;
  }
  return null;
}

/**
 * Months for the scrubber. Every layer but rain is the scientific month
 * list. Rain is one first-day entry per older month, then one entry per
 * published day through the newest published day.
 */
export function scrubberMonths(layer: LayerConfig): YearMonth[] {
  if (layer.id !== "precip") return monthRangeForLayer(layer);
  const end = rainRecordEnd();
  const windowStart = dailyWindowStart(end);
  const windowMonth = { year: windowStart.year, month: windowStart.month };
  const monthly = monthRangeForLayer(layer)
    .filter((month) => compareYm(month, windowMonth) < 0)
    .map(olderMonthEntry)
    .filter((month): month is YearMonth => month !== null);
  const daily: YearMonth[] = [];
  let cursor = windowStart;
  while (compareDays(cursor, end) <= 0) {
    if (rainDayPublished(cursor)) {
      daily.push({ year: cursor.year, month: cursor.month, day: cursor.day });
    }
    cursor = addDays(cursor, 1);
  }
  const out = [...monthly, ...daily];
  return out.length > 0 ? out : [end];
}

/** First day-by-day entry, or the start of the list when there is none. */
export function rainDailyStartIndex(months: readonly YearMonth[]): number {
  const index = months.findIndex((month) => month.day !== undefined);
  return index < 0 ? 0 : index;
}

/**
 * Where a year-month (and optional day) lands on a scrubber list.
 * A bare latest month opens on the newest day. An older bare month opens on
 * its first-day entry. A named day opens on that day.
 */
export function scrubberIndex(
  months: readonly YearMonth[],
  target: YearMonth
): number {
  if (months.length === 0) return 0;
  if (target.day !== undefined) {
    const exact = months.findIndex(
      (month) =>
        month.year === target.year &&
        month.month === target.month &&
        month.day === target.day
    );
    if (exact >= 0) return exact;
    let best = -1;
    let bestDist = Number.POSITIVE_INFINITY;
    months.forEach((month, index) => {
      if (
        month.year !== target.year ||
        month.month !== target.month ||
        month.day === undefined ||
        target.day === undefined
      ) {
        return;
      }
      const dist = Math.abs(month.day - target.day);
      if (dist < bestDist) {
        bestDist = dist;
        best = index;
      }
    });
    if (best >= 0) return best;
  }
  if (target.day === undefined) {
    const monthView = months.findIndex(
      (month) =>
        month.year === target.year &&
        month.month === target.month &&
        month.day === undefined
    );
    if (monthView >= 0) return monthView;
    const last = months[months.length - 1];
    if (
      last &&
      last.year === target.year &&
      last.month === target.month &&
      last.day !== undefined
    ) {
      return months.length - 1;
    }
    const firstDay = months.findIndex(
      (month) =>
        month.year === target.year &&
        month.month === target.month &&
        month.day === 1
    );
    if (firstDay >= 0) return firstDay;
  }
  return nearestMonthIndex([...months], target);
}

/** What one press of a rain stepper moves to. */
export function rainStepWord(from: YearMonth, to: YearMonth): "day" | "month" {
  if (from.day !== undefined && to.day !== undefined) return "day";
  return "month";
}
