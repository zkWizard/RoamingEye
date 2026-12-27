/**
 * What Play shows on the timeline: the frames, the large readout, and the
 * one plain line that says what the visitor is watching.
 *
 * Monthly layers offer two runs. "Watch the years change" keeps the same
 * calendar month and steps across the published record, so each picture is
 * the same season. "Watch the seasons" is about two years of months, ending
 * at the month on screen or shifted forward near the start of the record.
 * Yearly layers play every published year. Daily rain keeps the recent days.
 *
 * This module loads with the Play UI, not with the entry chunk.
 */

import { MONTH_NAMES, formatYm, ymToIndex, type YearMonth } from "./timeline";

export type PlayUnit = "month" | "year" | "day";
export type PlayMode = "years" | "seasons" | "record" | "days";

export const PLAY_YEARS_LABEL = "Watch the years change";
export const PLAY_SEASONS_LABEL = "Watch the seasons";
export const PLAY_AGAIN_LABEL = "Play again";
export const PLAY_SEASONS_HINT = "Month by month";

const FULL_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

/** First visit starts here: the long record, same month, year after year. */
export const DEFAULT_MONTHLY_PLAY: PlayMode = "years";

/** About two years of months, ending at the month on screen. */
const SEASONS_BACK = 24;

/** Years and yearly records hold long enough to follow. */
export const YEARS_HOLD_MS = 550;

export function playModeForUnit(unit: PlayUnit): PlayMode {
  if (unit === "year") return "record";
  if (unit === "day") return "days";
  return DEFAULT_MONTHLY_PLAY;
}

export function monthlyPlayNeedsChoice(
  unit: PlayUnit,
  months: readonly YearMonth[],
  index: number
): boolean {
  if (unit !== "month") return false;
  const month = months[Math.min(months.length - 1, Math.max(0, index))]?.month;
  if (month === undefined) return false;
  return sameMonthIndexes(months, month).length >= 2;
}

function span(from: number, to: number): number[] {
  const start = Math.max(0, from);
  const end = Math.max(start, to);
  const out: number[] = [];
  for (let i = start; i <= end; i++) out.push(i);
  return out;
}

/** Published entries that share this calendar month, oldest first. */
export function sameMonthIndexes(
  months: readonly YearMonth[],
  month: number
): number[] {
  const out: number[] = [];
  for (let i = 0; i < months.length; i++) {
    if (months[i]?.month === month) out.push(i);
  }
  return out;
}

function calendarMonths(from: YearMonth, to: YearMonth): number {
  return ymToIndex(to) - ymToIndex(from);
}

/**
 * About 24 calendar months. When the month on screen has that much record
 * behind it, the run ends there. Near the start, the window shifts forward
 * so Play still has a full stretch to show.
 */
function seasonsSteps(months: readonly YearMonth[], at: number): number[] {
  const last = months.length - 1;
  if (last < 1) return months.length === 1 ? [0] : [];
  const here = Math.min(last, Math.max(0, at));
  const current = months[here];
  if (!current) return [];

  let start = here;
  while (start > 0) {
    const prev = months[start - 1];
    if (!prev || calendarMonths(prev, current) > SEASONS_BACK) break;
    start -= 1;
  }

  let end = here;
  const first = months[start];
  if (first) {
    while (end < last) {
      const next = months[end + 1];
      if (!next || calendarMonths(first, next) > SEASONS_BACK) break;
      if (calendarMonths(first, months[end]!) >= SEASONS_BACK) break;
      end += 1;
    }
  }

  const steps = span(start, end);
  return steps.length >= 2 ? steps : span(0, last);
}

/**
 * Frames for a visitor Play. Unpublished months are already absent from
 * `months`, so a skipped month never enters the run.
 */
export function visitorPlaySteps(
  months: readonly YearMonth[],
  index: number,
  unit: PlayUnit,
  mode: PlayMode,
  rainFrom = 0
): number[] {
  const last = months.length - 1;
  if (last < 1) return months.length === 1 ? [0] : [];
  const at = Math.min(last, Math.max(0, index));

  if (unit === "year" || mode === "record") return span(0, last);

  if (unit === "day" || mode === "days") {
    const from = at >= last ? Math.max(0, rainFrom) : at;
    return span(from, last);
  }

  if (mode === "years") {
    const month = months[at]?.month ?? 1;
    const years = sameMonthIndexes(months, month);
    // A short same-month record cannot carry a years caption. Play seasons.
    return years.length >= 2 ? years : seasonsSteps(months, at);
  }

  return seasonsSteps(months, at);
}

/** Remaining frames of a paused run, starting at the month on screen. */
export function resumePlaySteps(
  steps: readonly number[],
  index: number
): number[] {
  const at = steps.indexOf(index);
  if (at >= 0) return steps.slice(at);
  const next = steps.findIndex((step) => step >= index);
  return next < 0 ? [] : steps.slice(next);
}

export function upcomingPlaySteps(
  steps: readonly number[],
  current: number,
  count = 4
): number[] {
  const at = steps.indexOf(current);
  const start = at < 0 ? 0 : at + 1;
  return steps.slice(start, start + Math.max(0, count));
}

function fullMonth(ym: YearMonth): string {
  return FULL_MONTHS[ym.month - 1] ?? MONTH_NAMES[ym.month - 1] ?? "";
}

function rainDayLabel(ym: YearMonth): string {
  const mon = MONTH_NAMES[ym.month - 1] ?? "";
  return ym.day !== undefined ? `${mon} ${ym.day}` : formatYm(ym);
}

function yearsHaveGaps(
  months: readonly YearMonth[],
  steps: readonly number[]
): boolean {
  const first = months[steps[0] ?? 0];
  const last = months[steps[steps.length - 1] ?? 0];
  if (!first || !last) return false;
  return steps.length < last.year - first.year + 1;
}

/** Large readout while a run is on screen. */
export function playReadout(
  ym: YearMonth,
  unit: PlayUnit,
  mode: PlayMode
): string {
  if (unit === "year" || mode === "record" || mode === "years") {
    return String(ym.year);
  }
  if (unit === "day" || mode === "days") return rainDayLabel(ym);
  return `${fullMonth(ym)} ${ym.year}`;
}

/** One short line under the large readout. */
export function playCaption(
  months: readonly YearMonth[],
  steps: readonly number[],
  unit: PlayUnit,
  mode: PlayMode
): string {
  const first = months[steps[0] ?? 0];
  const last = months[steps[steps.length - 1] ?? 0];
  if (!first || !last) return "";

  if (unit === "year" || mode === "record") {
    return `Every year from ${first.year} to ${last.year}`;
  }
  if (unit === "day" || mode === "days") {
    const allDays = steps.every((i) => months[i]?.day !== undefined);
    if (allDays) {
      return `Day by day from ${rainDayLabel(first)} to ${rainDayLabel(last)}`;
    }
    return `From ${rainDayLabel(first)} to ${rainDayLabel(last)}`;
  }
  if (mode === "years") {
    const month = fullMonth(first);
    const spanYears = `${first.year} to ${last.year}`;
    return yearsHaveGaps(months, steps)
      ? `${month}, ${spanYears}`
      : `Every ${month}, ${spanYears}`;
  }
  return `Month by month from ${fullMonth(first)} ${first.year} to ${fullMonth(last)} ${last.year}`;
}

/** Second line on the years choice. */
export function playYearsHint(
  months: readonly YearMonth[],
  index: number
): string {
  const steps = visitorPlaySteps(months, index, "month", "years");
  return playCaption(months, steps, "month", "years");
}

/** Second line on the seasons choice, naming the window Play will show. */
export function playSeasonsHint(
  months: readonly YearMonth[],
  index: number
): string {
  const steps = visitorPlaySteps(months, index, "month", "seasons");
  return playCaption(months, steps, "month", "seasons");
}

/**
 * Hold for one picture. Years stay long enough to follow. Reduced motion
 * holds longer still, and never flashes.
 */
export function playHoldMs(
  reduceMotion: boolean,
  mode: PlayMode,
  baseMs: number
): number {
  const years = mode === "years" || mode === "record";
  const hold = years ? Math.max(baseMs, YEARS_HOLD_MS) : baseMs;
  if (!reduceMotion) return hold;
  return Math.max(hold, years ? 1100 : 900);
}

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}
