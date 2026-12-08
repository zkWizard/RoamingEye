import { describe, expect, it } from "vitest";
import {
  precipitationCycleClause,
  precipitationRecordClause,
  probePrecipitationAnnualTotals,
  probePrecipitationCycle,
  probePrecipitationRecordMargin,
  probePrecipitationSeasonalTiming,
} from "./probePrecipitationCycle";
import { PROBE_SCALES } from "./probe";
import type { YearMonth } from "./timeline";

/**
 * The rain map is the first day of the month, in mm/hr. These bridges used
 * to integrate a monthly-mean rate into a water depth. They stay silent now,
 * because one day is not a month.
 */
function series(): {
  months: YearMonth[];
  values: number[];
  shares: number[];
} {
  const months: YearMonth[] = [];
  const values: number[] = [];
  const shares: number[] = [];
  for (let year = 2000; year < 2006; year++) {
    for (let month = 1; month <= 12; month++) {
      months.push({ year, month });
      values.push(month === 7 ? 10 : 1);
      shares.push(1);
    }
  }
  return { months, values, shares };
}

describe("probe precipitation cycle on a one-day rain rate", () => {
  const { months, values, shares } = series();

  it("does not invent a monthly water cycle from one day", () => {
    expect(probePrecipitationCycle("precip", months, values)).toBeNull();
    expect(
      probePrecipitationSeasonalTiming("precip", months, values)
    ).toBeNull();
    expect(probePrecipitationAnnualTotals("precip", months, values)).toBeNull();
    expect(
      probePrecipitationRecordMargin("precip", months, values, shares)
    ).toBeNull();
  });

  it("stays silent for every other layer and for an empty series", () => {
    for (const layer of ["soil", "snow", "ndvi", "airtemp", "sst"] as const) {
      expect(probePrecipitationCycle(layer, months, values)).toBeNull();
      expect(
        probePrecipitationSeasonalTiming(layer, months, values)
      ).toBeNull();
      expect(probePrecipitationAnnualTotals(layer, months, values)).toBeNull();
      expect(
        probePrecipitationRecordMargin(layer, months, values, shares)
      ).toBeNull();
    }
    expect(probePrecipitationCycle("precip", [], [])).toBeNull();
    expect(
      probePrecipitationRecordMargin("precip", months, values, null)
    ).toBeNull();
  });

  it("adds no status-line text when the cycle is withheld", () => {
    expect(precipitationCycleClause(null)).toBeNull();
    expect(precipitationRecordClause(null, null)).toBe("");
  });

  it("renders rain in mm/hr on a log scale", () => {
    expect(PROBE_SCALES.precip.unit).toBe("mm/hr");
    expect(PROBE_SCALES.precip.log).toBe(true);
  });
});
