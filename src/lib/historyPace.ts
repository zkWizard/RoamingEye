import { regionComparisonWindows } from "./regionSummary";
import type { YearMonth } from "./timeline";

/**
 * How a drawn history chart walks a long record.
 *
 * The old walk started in the first year and fetched a full-Earth picture for
 * every month. The line therefore grew from the left, and a visitor saw it
 * stop near 2014 while the axis already ran to the latest year and the card
 * still said it was checking. A slow or rate-limited month held its worker
 * for a long retry, so the years after it waited too.
 *
 * The chart now asks for the latest month first, then the early and late
 * years the change line compares, then the rest of the record from the
 * newest year backward. One failed month is a gap. It is retried once, then
 * the rest of the record continues.
 */

/** A full-year sample is a dozen months. Longer than that is a history chart. */
export const HISTORY_SERIES_MIN = 24;

/**
 * In-flight months for one drawn chart.
 *
 * NASA GIBS speaks HTTP/2, so a drawn chart can keep more months in flight
 * than the old six-connection limit. The globe preview and sharp tiles pause
 * while the chart loads, so these requests are the main GIBS traffic. Point
 * probes do not pause that preview, so they keep their own worker count.
 */
export const HISTORY_CONCURRENCY = 10;

/** Per attempt. A hung month must not sit on the worker for the default 15s twice. */
export const HISTORY_ATTEMPT_MS = 8_000;

/** Quiet pause before the single retry of a transport failure. */
export const HISTORY_RETRY_WAIT_MS = 400;

/**
 * A 429 can name a long Retry-After. Honour a short pause, then move on,
 * so one limited month cannot freeze the years around it.
 */
export const HISTORY_RATE_LIMIT_WAIT_MS = 1_500;

/** Enough pixels for the sampling grid, and small enough that a 300-month run finishes. */
export const HISTORY_REGION_MIN_EDGE = 48;
export const HISTORY_REGION_MAX_EDGE = 64;

export function historyRegionImageSize(
  latitudeCells: number,
  longitudeCells: number
): { width: number; height: number } {
  const edge = (cells: number): number => {
    const scaled = Math.round(Math.max(1, cells) * 2);
    return Math.min(
      HISTORY_REGION_MAX_EDGE,
      Math.max(HISTORY_REGION_MIN_EDGE, scaled)
    );
  };
  return {
    width: edge(longitudeCells),
    height: edge(latitudeCells),
  };
}

/**
 * Month indexes, newest year first. Months inside a year keep their original
 * order, so a year draws as one growing segment.
 *
 * Every index appears once. Dropping a failed index leaves every other year
 * in the list, including years older and newer than the failure.
 */
export function historySampleOrder(
  months: readonly { year: number }[]
): number[] {
  const years: number[] = [];
  const byYear = new Map<number, number[]>();
  for (let index = 0; index < months.length; index++) {
    const year = months[index].year;
    const bucket = byYear.get(year);
    if (bucket) bucket.push(index);
    else {
      years.push(year);
      byYear.set(year, [index]);
    }
  }
  const order: number[] = [];
  for (let i = years.length - 1; i >= 0; i--) {
    const bucket = byYear.get(years[i]);
    if (bucket) order.push(...bucket);
  }
  return order;
}

/**
 * Drawn-region order: the latest month, then the years the change line
 * compares, then every other month from the newest year backward.
 *
 * Every index appears once. The finished chart still reads every month.
 */
export function historyTakeawayOrder(months: readonly YearMonth[]): number[] {
  if (months.length === 0) return [];
  const newestFirst = historySampleOrder(months);
  const windows = regionComparisonWindows(months);
  const focusYears = new Set<number>();
  if (windows) {
    for (const year of windows.early) focusYears.add(year);
    for (const year of windows.late) focusYears.add(year);
  }
  const order: number[] = [];
  const seen = new Set<number>();
  const push = (index: number): void => {
    if (seen.has(index)) return;
    seen.add(index);
    order.push(index);
  };
  push(months.length - 1);
  for (let index = 0; index < months.length; index++) {
    if (focusYears.has(months[index].year)) push(index);
  }
  for (const index of newestFirst) push(index);
  return order;
}

export type HistoryAttempt = "retry" | "gap" | "stop";

/**
 * What to do after one month's picture failed.
 *
 * `stop` is the visitor closing the chart. `gap` records the month as missing
 * and the worker takes the next index. `retry` is the single extra try.
 */
export function nextHistoryAttempt(input: {
  attempt: number;
  aborted: boolean;
  definitive: boolean;
}): HistoryAttempt {
  if (input.aborted) return "stop";
  if (input.definitive) return "gap";
  if (input.attempt < 1) return "retry";
  return "gap";
}

export async function fetchHistoryImage(
  url: string,
  signal: AbortSignal | undefined,
  load: (url: string) => Promise<Blob>,
  options: {
    wait?: (ms: number) => Promise<void>;
    isAborted?: (err: unknown) => boolean;
    isDefinitive?: (err: unknown) => boolean;
    retryDelay?: (err: unknown) => number;
  } = {}
): Promise<Blob> {
  const wait =
    options.wait ??
    ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const isAborted = options.isAborted ?? (() => Boolean(signal?.aborted));
  const isDefinitive = options.isDefinitive ?? (() => false);
  const retryDelay = options.retryDelay ?? (() => HISTORY_RETRY_WAIT_MS);
  let attempt = 0;
  for (;;) {
    try {
      return await load(url);
    } catch (err) {
      const decision = nextHistoryAttempt({
        attempt,
        aborted: isAborted(err) || Boolean(signal?.aborted),
        definitive: isDefinitive(err),
      });
      if (decision !== "retry") throw err;
      attempt += 1;
      await wait(retryDelay(err));
      if (signal?.aborted) {
        throw signal.reason instanceof Error
          ? signal.reason
          : new DOMException("History chart closed", "AbortError");
      }
    }
  }
}
