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
 * GetCapabilities on 8 December 2026 lists no monthly or multi-day IMERG
 * accumulation. The usable layer is the daily rate, IMERG_Precipitation_Rate.
 * DescribeDomains that day ended at 2026-12-07, inside one contiguous range
 * that starts 2026-05-27. The scrubber therefore steps every day across the
 * last 60 days, pulled back to the first of that month so a month is either
 * all days or a single first-day entry. Older months stay one entry each,
 * labelled as one day, because that is all the picture is.
 */

/** Inclusive length of the day-by-day stretch before the month snap. */
export const RAIN_DAILY_DAYS = 60;

/**
 * Newest published IMERG day. DescribeDomains on 8 December 2026 ended
 * 2026-12-07. Boot can move this forward. It never moves backward.
 */
const COMPILED_RAIN_DAY: YearMonth = { year: 2026, month: 12, day: 7 };

let rainLatestDay: YearMonth = { ...COMPILED_RAIN_DAY };

export function rainLatestDayStamp(): YearMonth {
  return {
    year: rainLatestDay.year,
    month: rainLatestDay.month,
    day: rainLatestDay.day,
  };
}

/** Move the newest rain day forward. A stale answer does not rewind it. */
export function setRainLatestDay(day: YearMonth): boolean {
  if (day.day === undefined || day.day < 1 || day.day > 31) return false;
  if (compareDays(day, rainLatestDay) <= 0) return false;
  rainLatestDay = { year: day.year, month: day.month, day: day.day };
  return true;
}

/** Test hook. Production boot does not call this. */
export function resetRainLatestDay(): void {
  rainLatestDay = { ...COMPILED_RAIN_DAY };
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

/**
 * The last day the rain scrubber may offer. The compiled day and the layer's
 * latest month can move independently: a newer month with no parsed day ends
 * on that month's first day, and a day past the layer's latest month is not
 * offered.
 */
export function rainRecordEnd(): YearMonth {
  const latest = LAYERS.precip.latest ?? {
    year: rainLatestDay.year,
    month: rainLatestDay.month,
  };
  const pinned = { year: rainLatestDay.year, month: rainLatestDay.month };
  const order = compareYm(latest, pinned);
  if (order > 0) return { year: latest.year, month: latest.month, day: 1 };
  if (order < 0) {
    return {
      year: latest.year,
      month: latest.month,
      day: daysInMonth(latest.year, latest.month),
    };
  }
  const last = daysInMonth(latest.year, latest.month);
  return {
    year: latest.year,
    month: latest.month,
    day: Math.min(rainLatestDay.day ?? 1, last),
  };
}

function dailyWindowStart(end: YearMonth): YearMonth {
  const back = addDays(end, -(RAIN_DAILY_DAYS - 1));
  const snapped = { year: back.year, month: back.month, day: 1 };
  const recordStart = { ...LAYERS.precip.start, day: 1 };
  return compareDays(snapped, recordStart) < 0 ? recordStart : snapped;
}

/**
 * Months for the scrubber. Every layer but rain is the scientific month
 * list. Rain is one first-day entry per older month, then one entry per day
 * through the newest published day.
 */
export function scrubberMonths(layer: LayerConfig): YearMonth[] {
  if (layer.id !== "precip") return monthRangeForLayer(layer);
  const end = rainRecordEnd();
  const windowStart = dailyWindowStart(end);
  const windowMonth = { year: windowStart.year, month: windowStart.month };
  const monthly = monthRangeForLayer(layer).filter(
    (month) => compareYm(month, windowMonth) < 0
  );
  const daily: YearMonth[] = [];
  let cursor = windowStart;
  while (compareDays(cursor, end) <= 0) {
    daily.push({ year: cursor.year, month: cursor.month, day: cursor.day });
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
