import { ymToIndex, type YearMonth } from "./timeline";

/**
 * Pick the month a guided Earth view should open on.
 *
 * A plain visit that is still on the newest month can move to the latest
 * clear season. A visitor who already chose another month keeps that year,
 * and the view moves only to a nearby month in the same season.
 */

function sameMonth(a: YearMonth, b: YearMonth): boolean {
  return a.year === b.year && a.month === b.month;
}

function publishedMonth(
  months: readonly YearMonth[],
  ym: YearMonth
): YearMonth | undefined {
  return months.find((month) => sameMonth(month, ym));
}

function nearerSeasonMonth(
  months: readonly YearMonth[],
  anchor: YearMonth,
  inSeason: (month: number) => boolean
): YearMonth | undefined {
  const season = months.filter((month) => inSeason(month.month));
  if (season.length === 0) return undefined;
  const sameYear = season.filter((month) => month.year === anchor.year);
  const pool = sameYear.length > 0 ? sameYear : season;
  const anchorIndex = ymToIndex(anchor);
  let best = pool[0]!;
  let bestGap = Math.abs(ymToIndex(best) - anchorIndex);
  for (const month of pool) {
    const gap = Math.abs(ymToIndex(month) - anchorIndex);
    if (gap < bestGap) {
      best = month;
      bestGap = gap;
      continue;
    }
    if (gap !== bestGap) continue;
    // A tie keeps the later month once the year is past midsummer, and the
    // earlier month before that, so July snow opens on the coming winter
    // and March dust opens on the coming summer.
    if (
      anchor.month >= 7 ? month.month > best.month : month.month < best.month
    ) {
      best = month;
    }
  }
  return best;
}

export function seasonOpeningMonth(
  months: readonly YearMonth[],
  current: YearMonth | undefined,
  arrival: YearMonth | undefined,
  arrivedOnNewest: boolean,
  showcase: YearMonth,
  inSeason: (month: number) => boolean
): YearMonth {
  if (current && inSeason(current.month) && publishedMonth(months, current)) {
    return current;
  }
  if (arrivedOnNewest && current && arrival && sameMonth(current, arrival)) {
    return publishedMonth(months, showcase) ?? showcase;
  }
  const anchor = current ?? arrival ?? showcase;
  return nearerSeasonMonth(months, anchor, inSeason) ?? showcase;
}
