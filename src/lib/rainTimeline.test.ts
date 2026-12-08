import { describe, expect, it } from "vitest";
import {
  LAYERS,
  formatTimelineLabel,
  gibsDay,
  monthRangeForLayer,
} from "./timeline";
import {
  RAIN_DAILY_DAYS,
  rainDailyStartIndex,
  rainRecordEnd,
  rainStepWord,
  resetRainLatestDay,
  scrubberIndex,
  scrubberMonths,
  setRainLatestDay,
} from "./rainTimeline";

describe("rain scrubber", () => {
  it("keeps the scientific month list one entry per month", () => {
    const months = monthRangeForLayer(LAYERS.precip);
    expect(months.at(-1)).toEqual({ year: 2026, month: 12 });
    expect(months.at(-1)?.day).toBeUndefined();
    expect(months[0]).toEqual({ year: 2000, month: 6 });
  });

  it("opens on the newest published day and steps at least 60 days", () => {
    resetRainLatestDay();
    const months = scrubberMonths(LAYERS.precip);
    expect(months.at(-1)).toEqual({ year: 2026, month: 12, day: 7 });
    expect(rainRecordEnd()).toEqual({ year: 2026, month: 12, day: 7 });
    const daily = months.filter((month) => month.day !== undefined);
    expect(daily.length).toBeGreaterThanOrEqual(RAIN_DAILY_DAYS);
    expect(daily[0]).toEqual({ year: 2026, month: 10, day: 1 });
    expect(daily.at(-1)).toEqual({ year: 2026, month: 12, day: 7 });
    const september = months.filter(
      (month) => month.year === 2026 && month.month === 9
    );
    expect(september).toEqual([{ year: 2026, month: 9 }]);
    expect(
      months.some(
        (month) =>
          month.year === 2026 && month.month === 10 && month.day === undefined
      )
    ).toBe(false);
  });

  it("labels a recent day plainly and an older month as one day", () => {
    expect(
      formatTimelineLabel(LAYERS.precip, { year: 2026, month: 12, day: 7 })
    ).toBe("Rain on 7 Dec");
    expect(formatTimelineLabel(LAYERS.precip, { year: 2026, month: 3 })).toBe(
      "Rain on 1 Mar 2026, one day"
    );
    expect(gibsDay({ year: 2026, month: 12, day: 7 })).toBe("2026-12-07");
    expect(gibsDay({ year: 2026, month: 3 })).toBe("2026-03-01");
  });

  it("resolves a bare latest month to the newest day, and an older month to its first day", () => {
    const months = scrubberMonths(LAYERS.precip);
    expect(months[scrubberIndex(months, { year: 2026, month: 12 })]).toEqual({
      year: 2026,
      month: 12,
      day: 7,
    });
    expect(months[scrubberIndex(months, { year: 2026, month: 3 })]).toEqual({
      year: 2026,
      month: 3,
    });
    expect(
      months[scrubberIndex(months, { year: 2026, month: 12, day: 3 })]
    ).toEqual({ year: 2026, month: 12, day: 3 });
    expect(
      months[scrubberIndex(months, { year: 2026, month: 10, day: 1 })]
    ).toEqual({ year: 2026, month: 10, day: 1 });
    const start = rainDailyStartIndex(months);
    expect(months[start].day).toBe(1);
    expect(rainStepWord(months[start - 1], months[start])).toBe("month");
    expect(rainStepWord(months[start], months[start + 1])).toBe("day");
  });

  it("moves the newest day forward and refuses a rewind", () => {
    resetRainLatestDay();
    expect(setRainLatestDay({ year: 2026, month: 12, day: 1 })).toBe(false);
    expect(setRainLatestDay({ year: 2026, month: 12, day: 9 })).toBe(true);
    expect(scrubberMonths(LAYERS.precip).at(-1)).toEqual({
      year: 2026,
      month: 12,
      day: 9,
    });
    resetRainLatestDay();
    expect(rainRecordEnd().day).toBe(7);
  });
});
