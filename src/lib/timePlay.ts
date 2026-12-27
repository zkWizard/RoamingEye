/**
 * What Play shows on the timeline: the frames, the large readout, and the
 * one plain line that says what the visitor is watching.
 *
 * Monthly layers offer two runs. "Watch the years change" keeps the same
 * calendar month and steps across the published record, so each picture is
 * the same season. "Watch the seasons" is the month-by-month run of the last
 * two years. Yearly layers play every published year. Daily rain keeps the
 * recent days.
 */

import { MONTH_NAMES, type YearMonth } from "./timeline";
import { recentReplayIndex } from "./timePlayer";

export type PlayUnit = "month" | "year" | "day";
export type PlayMode = "years" | "seasons" | "record" | "days";

export const PLAY_YEARS_LABEL = "Watch the years change";
export const PLAY_SEASONS_LABEL = "Watch the seasons";
export const PLAY_AGAIN_LABEL = "Play again";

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

export function playModeForUnit(unit: PlayUnit): PlayMode {
  if (unit === "year") return "record";
  if (unit === "day") return "days";
  return DEFAULT_MONTHLY_PLAY;
}

export function monthlyPlayNeedsChoice(unit: PlayUnit): boolean {
  return unit === "month";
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
    return years.length >= 2 ? years : span(0, last);
  }

  const from = at >= last ? recentReplayIndex(months.length, "month") : at;
  return span(from, last);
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

function shortDay(ym: YearMonth): string {
  const day = ym.day ?? 1;
  return `${day} ${MONTH_NAMES[ym.month - 1]}`;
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
  if (unit === "day" || mode === "days") return shortDay(ym);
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
    return `Day by day from ${shortDay(first)} to ${shortDay(last)}`;
  }
  if (mode === "years") {
    return `Every ${fullMonth(first)} from ${first.year} to ${last.year}`;
  }
  return `Month by month from ${fullMonth(first)} ${first.year} to ${fullMonth(last)} ${last.year}`;
}

/** Reduced motion still plays, with a longer hold so pictures do not flash. */
export function playHoldMs(reduceMotion: boolean, baseMs: number): number {
  return reduceMotion ? Math.max(baseMs, 900) : baseMs;
}
