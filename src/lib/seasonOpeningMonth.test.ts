import { describe, expect, it } from "vitest";
import { seasonOpeningMonth } from "./seasonOpeningMonth";
import { snowCoverMonthShowsSnow } from "./snowCoverTimeline";
import { smokeDustMonthShowsStream } from "./smokeDustTimeline";
import { snowWaterMonthShowsSnowpack } from "./snowWaterTimeline";
import type { YearMonth } from "./timeline";

function monthsFrom(start: YearMonth, end: YearMonth): YearMonth[] {
  const out: YearMonth[] = [];
  let year = start.year;
  let month = start.month;
  while (year < end.year || (year === end.year && month <= end.month)) {
    out.push({ year, month });
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return out;
}

const snowMonths = monthsFrom(
  { year: 2018, month: 1 },
  { year: 2026, month: 11 }
);
const smokeMonths = monthsFrom(
  { year: 2018, month: 1 },
  { year: 2026, month: 10 }
);
const snowWaterMonths = monthsFrom(
  { year: 2018, month: 1 },
  { year: 2025, month: 8 }
);

describe("season opening month", () => {
  it("moves a plain newest visit to the latest clear season", () => {
    expect(
      seasonOpeningMonth(
        smokeMonths,
        { year: 2026, month: 10 },
        { year: 2026, month: 10 },
        true,
        { year: 2026, month: 8 },
        smokeDustMonthShowsStream
      )
    ).toEqual({ year: 2026, month: 8 });
  });

  it("keeps a winter month the visitor already chose", () => {
    expect(
      seasonOpeningMonth(
        snowMonths,
        { year: 2019, month: 1 },
        { year: 2026, month: 11 },
        true,
        { year: 2026, month: 11 },
        snowCoverMonthShowsSnow
      )
    ).toEqual({ year: 2019, month: 1 });
  });

  it("keeps the chosen year and opens a nearby winter month", () => {
    expect(
      seasonOpeningMonth(
        snowMonths,
        { year: 2018, month: 7 },
        { year: 2026, month: 11 },
        true,
        { year: 2026, month: 11 },
        snowCoverMonthShowsSnow
      )
    ).toEqual({ year: 2018, month: 11 });
  });

  it("keeps the chosen year and opens a nearby summer dust month", () => {
    expect(
      seasonOpeningMonth(
        smokeMonths,
        { year: 2018, month: 3 },
        { year: 2026, month: 11 },
        true,
        { year: 2026, month: 8 },
        smokeDustMonthShowsStream
      )
    ).toEqual({ year: 2018, month: 5 });
    expect(
      seasonOpeningMonth(
        smokeMonths,
        { year: 2018, month: 10 },
        { year: 2026, month: 11 },
        true,
        { year: 2026, month: 8 },
        smokeDustMonthShowsStream
      )
    ).toEqual({ year: 2018, month: 8 });
  });

  it("opens snow water on March when a plain visit is still on November greenery", () => {
    expect(
      seasonOpeningMonth(
        snowWaterMonths,
        { year: 2026, month: 11 },
        { year: 2026, month: 11 },
        true,
        { year: 2025, month: 3 },
        snowWaterMonthShowsSnowpack
      )
    ).toEqual({ year: 2025, month: 3 });
  });

  it("does not jump to the latest year when the visit started on an older month", () => {
    expect(
      seasonOpeningMonth(
        smokeMonths,
        { year: 2020, month: 10 },
        { year: 2020, month: 10 },
        false,
        { year: 2026, month: 8 },
        smokeDustMonthShowsStream
      )
    ).toEqual({ year: 2020, month: 8 });
  });
});
