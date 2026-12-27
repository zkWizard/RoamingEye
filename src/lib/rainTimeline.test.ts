import { afterEach, describe, expect, it } from "vitest";
import {
  LAYERS,
  formatTimelineLabel,
  gibsDay,
  monthRangeForLayer,
} from "./timeline";
import {
  RAIN_DAILY_DAYS,
  RAIN_UNPUBLISHED_DAYS,
  lastPublishedRainDay,
  pinRainLatestDayForTest,
  rainDailyStartIndex,
  rainDayPublished,
  rainFetchDate,
  rainRecordEnd,
  rainStepWord,
  resetRainLatestDay,
  scrubberIndex,
  scrubberMonths,
  setRainLatestDay,
} from "./rainTimeline";

const compiledLatest = LAYERS.precip.latest
  ? { ...LAYERS.precip.latest }
  : undefined;

afterEach(() => {
  resetRainLatestDay();
  if (compiledLatest) LAYERS.precip.latest = { ...compiledLatest };
});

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
    expect(months.at(-1)).toEqual({ year: 2026, month: 12, day: 25 });
    expect(rainRecordEnd()).toEqual({ year: 2026, month: 12, day: 25 });
    const daily = months.filter((month) => month.day !== undefined);
    expect(daily.length).toBeGreaterThanOrEqual(RAIN_DAILY_DAYS);
    expect(daily[0]).toEqual({ year: 2026, month: 10, day: 1 });
    expect(daily.at(-1)).toEqual({ year: 2026, month: 12, day: 25 });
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
      formatTimelineLabel(LAYERS.precip, { year: 2026, month: 12, day: 25 })
    ).toBe("Rain on 25 Dec");
    expect(formatTimelineLabel(LAYERS.precip, { year: 2026, month: 3 })).toBe(
      "Rain on 1 Mar 2026, one day"
    );
    expect(gibsDay({ year: 2026, month: 12, day: 25 })).toBe("2026-12-25");
    expect(gibsDay({ year: 2026, month: 3 })).toBe("2026-03-01");
  });

  it("resolves a bare latest month to the newest day, and an older month to its first day", () => {
    const months = scrubberMonths(LAYERS.precip);
    expect(months[scrubberIndex(months, { year: 2026, month: 12 })]).toEqual({
      year: 2026,
      month: 12,
      day: 25,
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
    expect(setRainLatestDay({ year: 2026, month: 12, day: 26 })).toBe(true);
    expect(scrubberMonths(LAYERS.precip).at(-1)).toEqual({
      year: 2026,
      month: 12,
      day: 26,
    });
    resetRainLatestDay();
    expect(rainRecordEnd().day).toBe(25);
  });
});

describe("IMERG unpublished days", () => {
  it("treats the measured GIBS gap days as unpublished", () => {
    expect(RAIN_UNPUBLISHED_DAYS).toHaveLength(12);
    for (const gap of RAIN_UNPUBLISHED_DAYS) {
      expect(rainDayPublished(gap)).toBe(false);
    }
    expect(rainDayPublished({ year: 2025, month: 10, day: 22 })).toBe(true);
    expect(rainDayPublished({ year: 2025, month: 10, day: 30 })).toBe(true);
    expect(rainDayPublished({ year: 2026, month: 2, day: 2 })).toBe(true);
    expect(rainDayPublished({ year: 2026, month: 5, day: 24 })).toBe(true);
    expect(rainDayPublished({ year: 2026, month: 5, day: 27 })).toBe(true);
    expect(rainDayPublished({ year: 2026, month: 12, day: 25 })).toBe(true);
  });

  it("walks back from an unpublished newest day to the latest published day", () => {
    expect(lastPublishedRainDay({ year: 2026, month: 5, day: 26 })).toEqual({
      year: 2026,
      month: 5,
      day: 24,
    });
    expect(lastPublishedRainDay({ year: 2025, month: 10, day: 29 })).toEqual({
      year: 2025,
      month: 10,
      day: 22,
    });
    expect(lastPublishedRainDay({ year: 2026, month: 12, day: 25 })).toEqual({
      year: 2026,
      month: 12,
      day: 25,
    });
  });

  it("does not offer gap days on the recent daily stretch", () => {
    pinRainLatestDayForTest({ year: 2026, month: 6, day: 10 });
    LAYERS.precip.latest = { year: 2026, month: 6 };
    const months = scrubberMonths(LAYERS.precip);
    expect(
      months.some(
        (month) =>
          month.year === 2026 &&
          month.month === 5 &&
          (month.day === 25 || month.day === 26)
      )
    ).toBe(false);
    expect(
      months.some(
        (month) => month.year === 2026 && month.month === 5 && month.day === 24
      )
    ).toBe(true);
    expect(
      months.some(
        (month) => month.year === 2026 && month.month === 5 && month.day === 27
      )
    ).toBe(true);
    expect(months.at(-1)).toEqual({ year: 2026, month: 6, day: 10 });
  });

  it("falls back to the previous published day when the newest day is a gap", () => {
    pinRainLatestDayForTest({ year: 2026, month: 5, day: 26 });
    LAYERS.precip.latest = { year: 2026, month: 5 };
    expect(rainRecordEnd()).toEqual({ year: 2026, month: 5, day: 24 });
    expect(scrubberMonths(LAYERS.precip).at(-1)).toEqual({
      year: 2026,
      month: 5,
      day: 24,
    });
  });

  it("keeps an older month on its first day when that day was published", () => {
    const months = scrubberMonths(LAYERS.precip);
    expect(
      months.find((month) => month.year === 2025 && month.month === 10)
    ).toEqual({ year: 2025, month: 10 });
    expect(gibsDay({ year: 2025, month: 10 })).toBe("2025-10-01");
  });

  it("asks GIBS for a published rain day, never a bare month", () => {
    expect(rainFetchDate({ year: 2026, month: 12 })).toEqual({
      year: 2026,
      month: 12,
      day: 25,
    });
    expect(rainFetchDate({ year: 2026, month: 12, day: 25 })).toEqual({
      year: 2026,
      month: 12,
      day: 25,
    });
    expect(rainFetchDate({ year: 2026, month: 3 })).toEqual({
      year: 2026,
      month: 3,
      day: 1,
    });
    expect(gibsDay(rainFetchDate({ year: 2026, month: 12 }))).toBe(
      "2026-12-25"
    );
  });
});
