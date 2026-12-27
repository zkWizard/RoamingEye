import { describe, expect, it } from "vitest";
import type { YearMonth } from "./timeline";
import {
  DEFAULT_MONTHLY_PLAY,
  monthlyPlayNeedsChoice,
  playCaption,
  playHoldMs,
  playModeForUnit,
  playReadout,
  playSeasonsHint,
  playYearsHint,
  resumePlaySteps,
  sameMonthIndexes,
  upcomingPlaySteps,
  visitorPlaySteps,
  YEARS_HOLD_MS,
} from "./timePlay";

function monthsFrom(
  start: YearMonth,
  count: number,
  skip: YearMonth[] = []
): YearMonth[] {
  const out: YearMonth[] = [];
  let year = start.year;
  let month = start.month;
  while (out.length < count) {
    const ym = { year, month };
    if (!skip.some((gap) => gap.year === year && gap.month === month)) {
      out.push(ym);
    }
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return out;
}

describe("visitor Play", () => {
  it("defaults a first monthly visit to the years run", () => {
    expect(DEFAULT_MONTHLY_PLAY).toBe("years");
    expect(playModeForUnit("month")).toBe("years");
    expect(playModeForUnit("year")).toBe("record");
    expect(playModeForUnit("day")).toBe("days");
  });

  it("steps the same calendar month and skips a month the layer never published", () => {
    const months = monthsFrom({ year: 2000, month: 3 }, 30, [
      { year: 2001, month: 4 },
    ]);
    const april = months.findIndex((ym) => ym.year === 2002 && ym.month === 4);
    const steps = visitorPlaySteps(months, april, "month", "years");
    expect(steps.map((i) => months[i])).toEqual([
      { year: 2000, month: 4 },
      { year: 2002, month: 4 },
    ]);
    expect(sameMonthIndexes(months, 4)).toEqual(steps);
  });

  it("keeps the seasons run on about two calendar years ending at the month on screen", () => {
    const months = monthsFrom({ year: 2000, month: 1 }, 40);
    const last = months.length - 1;
    const newest = visitorPlaySteps(months, last, "month", "seasons");
    expect(newest[0]).toBe(last - 24);
    expect(newest[newest.length - 1]).toBe(last);
    expect(newest).toHaveLength(25);

    const nearEnd = visitorPlaySteps(months, last - 2, "month", "seasons");
    expect(nearEnd[0]).toBe(last - 2 - 24);
    expect(nearEnd[nearEnd.length - 1]).toBe(last - 2);
    expect(nearEnd).toHaveLength(25);
  });

  it("shifts the seasons window forward when fewer than two years sit behind the month", () => {
    const months = monthsFrom({ year: 2000, month: 1 }, 40);
    const oldest = visitorPlaySteps(months, 0, "month", "seasons");
    expect(oldest[0]).toBe(0);
    expect(oldest[oldest.length - 1]).toBe(24);
    expect(oldest.length).toBeGreaterThanOrEqual(2);

    const early = visitorPlaySteps(months, 3, "month", "seasons");
    expect(early[0]).toBe(0);
    expect(early[early.length - 1]).toBe(24);
    expect(playSeasonsHint(months, 3)).toBe(
      "Month by month from January 2000 to January 2002"
    );
  });

  it("plays a yearly layer across the full record", () => {
    const months = Array.from({ length: 24 }, (_, i) => ({
      year: 2001 + i,
      month: 1,
    }));
    expect(visitorPlaySteps(months, 23, "year", "record")).toEqual(
      Array.from({ length: 24 }, (_, i) => i)
    );
  });

  it("keeps daily rain on the recent days", () => {
    const months: YearMonth[] = [
      { year: 2026, month: 9 },
      { year: 2026, month: 10 },
      { year: 2026, month: 11, day: 1 },
      { year: 2026, month: 11, day: 2 },
      { year: 2026, month: 11, day: 3 },
    ];
    expect(visitorPlaySteps(months, 4, "day", "days", 2)).toEqual([2, 3, 4]);
  });

  it("skips the years choice when that month has fewer than two years", () => {
    const months = monthsFrom({ year: 2025, month: 11 }, 8);
    const last = months.length - 1;
    expect(monthlyPlayNeedsChoice("month", months, last)).toBe(false);
    expect(visitorPlaySteps(months, last, "month", "years")).toEqual(
      visitorPlaySteps(months, last, "month", "seasons")
    );
  });

  it("names the run in plain words and warms the next few frames", () => {
    const months = monthsFrom({ year: 2000, month: 11 }, 26);
    const lastNovember = months.findIndex(
      (ym) => ym.year === 2002 && ym.month === 11
    );
    const years = visitorPlaySteps(months, lastNovember, "month", "years");
    expect(playCaption(months, years, "month", "years")).toBe(
      "Every November, 2000 to 2002"
    );
    expect(playYearsHint(months, lastNovember)).toBe(
      "Every November, 2000 to 2002"
    );
    expect(playReadout(months[0]!, "month", "years")).toBe("2000");
    expect(upcomingPlaySteps(years, years[0]!, 3)).toEqual(years.slice(1, 4));

    const gapped = monthsFrom({ year: 2000, month: 11 }, 26, [
      { year: 2001, month: 11 },
    ]);
    const gappedLast = gapped.findIndex(
      (ym) => ym.year === 2002 && ym.month === 11
    );
    const gappedYears = visitorPlaySteps(gapped, gappedLast, "month", "years");
    expect(playCaption(gapped, gappedYears, "month", "years")).toBe(
      "November, 2000 to 2002"
    );

    const seasons = visitorPlaySteps(
      months,
      months.length - 1,
      "month",
      "seasons"
    );
    expect(playCaption(months, seasons, "month", "seasons")).toMatch(
      /^Month by month from /
    );
    expect(playSeasonsHint(months, months.length - 1)).toBe(
      playCaption(months, seasons, "month", "seasons")
    );
    expect(playReadout(months[seasons[0]!]!, "month", "seasons")).toMatch(
      /^(January|February|March|April|May|June|July|August|September|October|November|December) \d{4}$/
    );
  });

  it("does not call a mixed rain run Day by day, and dates days like Dec 26", () => {
    const months: YearMonth[] = [
      { year: 2026, month: 3 },
      { year: 2026, month: 4 },
      { year: 2026, month: 12, day: 25 },
      { year: 2026, month: 12, day: 26 },
    ];
    expect(playReadout(months[0]!, "day", "days")).toBe("Mar 2026");
    expect(playReadout(months[3]!, "day", "days")).toBe("Dec 26");
    expect(playCaption(months, [0, 1, 2, 3], "day", "days")).toBe(
      "From Mar 2026 to Dec 26"
    );
    expect(playCaption(months, [2, 3], "day", "days")).toBe(
      "Day by day from Dec 25 to Dec 26"
    );
  });

  it("resumes a paused years run from the month on screen", () => {
    expect(resumePlaySteps([2, 14, 26, 38], 14)).toEqual([14, 26, 38]);
    expect(resumePlaySteps([2, 14, 26, 38], 15)).toEqual([26, 38]);
  });

  it("holds each year long enough to follow, and longer with reduced motion", () => {
    expect(playHoldMs(false, "years", 220)).toBe(YEARS_HOLD_MS);
    expect(playHoldMs(false, "seasons", 220)).toBe(220);
    expect(playHoldMs(true, "years", 220)).toBe(1100);
    expect(playHoldMs(true, "seasons", 220)).toBe(900);
  });
});
