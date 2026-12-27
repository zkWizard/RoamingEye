/**
 * Year labels under the timeline. A yearly record such as Land cover has
 * one tick per year, so a naive ruler prints every year and the numbers
 * run together. These helpers keep the first and last years and thin the
 * rest to the track width.
 */

/** Approximate width of a four-digit year label in CSS pixels. */
export const YEAR_LABEL_WIDTH_PX = 28;
/** Least air between neighbouring year labels. */
export const YEAR_LABEL_GAP_PX = 8;

const NICE_STRIDES = [2, 5, 10, 20, 25, 50] as const;

/** Distinct years in timeline order. Monthly records repeat a year. */
export function yearsOnTimeline(months: readonly { year: number }[]): number[] {
  const years: number[] = [];
  for (const entry of months) {
    if (years[years.length - 1] !== entry.year) years.push(entry.year);
  }
  return years;
}

function centerX(
  year: number,
  first: number,
  last: number,
  trackWidth: number
): number {
  const span = Math.max(1, last - first);
  return ((year - first) / span) * trackWidth;
}

function labelsFit(
  years: readonly number[],
  first: number,
  last: number,
  trackWidth: number
): boolean {
  for (let i = 1; i < years.length; i += 1) {
    const gap =
      centerX(years[i]!, first, last, trackWidth) -
      centerX(years[i - 1]!, first, last, trackWidth) -
      YEAR_LABEL_WIDTH_PX;
    if (gap < YEAR_LABEL_GAP_PX) return false;
  }
  return true;
}

function strideLabels(
  years: readonly number[],
  stride: number,
  first: number,
  last: number,
  trackWidth: number
): number[] {
  const picked: number[] = [first];
  for (const year of years) {
    if (year === first || year === last) continue;
    if (year % stride !== 0) continue;
    picked.push(year);
  }
  picked.push(last);
  while (
    picked.length > 2 &&
    !labelsFit(picked.slice(0, 2), first, last, trackWidth)
  ) {
    picked.splice(1, 1);
  }
  while (
    picked.length > 2 &&
    !labelsFit(picked.slice(-2), first, last, trackWidth)
  ) {
    picked.splice(-2, 1);
  }
  return picked;
}

/**
 * Years to print under the track. Always keeps the first and last year.
 * Other labels use the densest even stride that still leaves a gap,
 * preferring every year, then 2, then 5, and so on.
 */
export function labeledTimelineYears(
  years: readonly number[],
  trackWidth: number
): number[] {
  if (years.length === 0) return [];
  if (years.length === 1) return [years[0]!];
  const width = trackWidth > 0 ? trackWidth : 640;
  const first = years[0]!;
  const last = years[years.length - 1]!;
  if (labelsFit(years, first, last, width)) return [...years];

  for (const stride of NICE_STRIDES) {
    const picked = strideLabels(years, stride, first, last, width);
    if (labelsFit(picked, first, last, width)) return picked;
  }

  return labelsFit([first, last], first, last, width) ? [first, last] : [first];
}
