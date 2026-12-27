import { describe, expect, it } from "vitest";
import type { YearMonth } from "./timeline";
import { recentReplayIndex } from "./timePlayer";
import {
  DEFAULT_MONTHLY_PLAY,
  playCaption,
  playHoldMs,
  playModeForUnit,
  playReadout,
  sameMonthIndexes,
  upcomingPlaySteps,
  visitorPlaySteps,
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

  it("keeps the seasons run on the last two years of months", () => {
    const months = monthsFrom({ year: 2000, month: 1 }, 40);
    const last = months.length - 1;
    const steps = visitorPlaySteps(months, last, "month", "seasons");
    expect(steps[0]).toBe(recentReplayIndex(months.length, "month"));
    expect(steps[steps.length - 1]).toBe(last);
    expect(steps).toHaveLength(25);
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

  it("names the run in plain words and warms the next few frames", () => {
    const months = monthsFrom({ year: 2000, month: 11 }, 26);
    const lastNovember = months.findIndex(
      (ym) => ym.year === 2002 && ym.month === 11
    );
    const years = visitorPlaySteps(months, lastNovember, "month", "years");
    expect(playCaption(months, years, "month", "years")).toBe(
      "Every November from 2000 to 2002"
    );
    expect(playReadout(months[0]!, "month", "years")).toBe("2000");
    expect(upcomingPlaySteps(years, years[0]!, 3)).toEqual(years.slice(1, 4));

    const seasons = visitorPlaySteps(
      months,
      months.length - 1,
      "month",
      "seasons"
    );
    expect(playCaption(months, seasons, "month", "seasons")).toMatch(
      /^Month by month from /
    );
    expect(playReadout(months[seasons[0]!]!, "month", "seasons")).toMatch(
      /^(January|February|March|April|May|June|July|August|September|October|November|December) \d{4}$/
    );
  });

  it("holds each picture longer when reduced motion is on", () => {
    expect(playHoldMs(false, 220)).toBe(220);
    expect(playHoldMs(true, 220)).toBe(900);
  });
});
