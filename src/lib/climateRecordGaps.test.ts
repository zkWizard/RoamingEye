import { describe, expect, it } from "vitest";
import { summarizeMonthlyClimate, type ClimateMetricId } from "./climate";
import {
  CLIMATE_RECORD_GAPS,
  climateRecordGap,
  climateRecordGapMonths,
  formatClimateRecordGap,
  isUndistributedClimateMonth,
  type ClimateRecordGap,
} from "./climateRecordGaps";
import { LAYERS, type YearMonth } from "./timeline";

/** A published, usable climate summary at a chosen month. */
function summaryOf(
  metricId: ClimateMetricId,
  dataMonth: YearMonth,
  value: number | null = 289.4,
  availableThrough: YearMonth = { year: 2026, month: 5 }
) {
  return summarizeMonthlyClimate(
    { metricId, dataMonth, value, validFraction: 0.8 },
    availableThrough
  );
}

/** Months that were omitted on 2026-08-11 and backfilled by 2026-12-25. */
const BACKFILLED_AIR_TEMP_MONTHS: YearMonth[] = [
  { year: 2023, month: 12 },
  { year: 2024, month: 1 },
  { year: 2024, month: 5 },
];

describe("measured distribution gaps", () => {
  it("pins no interior months for 2 m air temperature, as re-measured", () => {
    expect(climateRecordGapMonths("air-temperature-2m")).toEqual([]);
    expect(CLIMATE_RECORD_GAPS["air-temperature-2m"]).toEqual([]);
  });

  it("declares the precipitation and soil-moisture records contiguous, as measured", () => {
    expect(CLIMATE_RECORD_GAPS["precipitation-rate"]).toEqual([]);
    expect(CLIMATE_RECORD_GAPS["soil-moisture"]).toEqual([]);
  });

  it("treats the backfilled air-temperature months as distributed", () => {
    for (const month of BACKFILLED_AIR_TEMP_MONTHS) {
      expect(
        climateRecordGap(summaryOf("air-temperature-2m", month))
      ).toMatchObject({ status: "within-distributed-record" });
    }
    expect(LAYERS.airtemp.start).toEqual({ year: 1980, month: 1 });
  });

  it("does not apply one metric's gaps to another", () => {
    expect(
      isUndistributedClimateMonth(
        "air-temperature-2m",
        BACKFILLED_AIR_TEMP_MONTHS[0]
      )
    ).toBe(false);
    expect(
      isUndistributedClimateMonth(
        "precipitation-rate",
        BACKFILLED_AIR_TEMP_MONTHS[0]
      )
    ).toBe(false);
  });

  it("returns copies, so a caller cannot mutate the pinned set", () => {
    const months = climateRecordGapMonths("precipitation-rate");
    months.push({ year: 2024, month: 7 });
    expect(climateRecordGapMonths("precipitation-rate")).toEqual([]);
  });
});

describe("refining a summary against its source's distribution", () => {
  it("passes a distributed month through untouched", () => {
    const summary = summaryOf(
      "air-temperature-2m",
      { year: 2024, month: 1 },
      null
    );
    expect(summary.publicationStatus).toBe("published");
    expect(summary.coverage.status).toBe("no-data");

    const gap = climateRecordGap(summary);
    expect(gap).toMatchObject({
      kind: "climate-record-gap",
      isForecast: false,
      status: "within-distributed-record",
      publicationStatus: "published",
      sourceLayer: "MERRA2_2m_Air_Temperature_Monthly",
      bounds: null,
      reason: null,
    });
  });

  it("retains the cited dataset unchanged", () => {
    const gap = climateRecordGap(
      summaryOf("air-temperature-2m", { year: 2024, month: 5 })
    );
    expect(gap.source).toEqual(LAYERS.airtemp.dataset);
  });

  it("declines to judge a month outside the record", () => {
    const early = climateRecordGap(
      summaryOf("air-temperature-2m", { year: 1979, month: 12 })
    );
    expect(early).toMatchObject({
      status: "not-applicable",
      publicationStatus: "before-source-record",
      reason: "before-source-record",
      bounds: null,
    });

    const ahead = climateRecordGap(
      summaryOf("air-temperature-2m", { year: 2026, month: 9 })
    );
    expect(ahead).toMatchObject({
      status: "not-applicable",
      publicationStatus: "not-yet-published",
      reason: "not-yet-published",
    });
  });

  it("never reports a gap for a contiguous metric", () => {
    const gap = climateRecordGap(
      summaryOf("precipitation-rate", { year: 2024, month: 1 }, 0.0001)
    );
    expect(gap.status).toBe("within-distributed-record");
    expect(gap.sourceLayer).toBe("IMERG_Precipitation_Rate");
  });

  it("carries no observed value: it describes availability, not the atmosphere", () => {
    const gap = climateRecordGap(
      summaryOf("air-temperature-2m", { year: 2024, month: 5 }, 289.4)
    );
    expect(Object.keys(gap)).not.toContain("observedValue");
  });

  it("snapshots the data month against later mutation by the caller", () => {
    const month = { year: 2024, month: 5 };
    const gap = climateRecordGap(summaryOf("air-temperature-2m", month));
    month.month = 6;
    expect(gap.dataMonth).toEqual({ year: 2024, month: 5 });
  });
});

describe("formatting a gap verdict", () => {
  it("names the gap as a distribution fact and offers the neighbours", () => {
    const verdict: ClimateRecordGap = {
      kind: "climate-record-gap",
      isForecast: false,
      source: LAYERS.airtemp.dataset!,
      sourceLayer: "MERRA2_2m_Air_Temperature_Monthly",
      dataMonth: { year: 2024, month: 5 },
      status: "not-distributed-by-source",
      bounds: {
        before: { year: 2024, month: 4 },
        after: { year: 2024, month: 6 },
      },
      publicationStatus: "not-distributed",
      reason: null,
    };
    const text = formatClimateRecordGap(verdict);
    expect(text).toContain("May 2024 was never distributed");
    expect(text).toContain("not a missing observation");
    expect(text).toContain("Apr 2024 and Jun 2024");
    expect(text).toContain("M2TMNXSLV v5.12.4");
    // No causal or meteorological claim about the absent month.
    expect(text).not.toMatch(/because|due to|caused|warm|cold/i);
  });

  it("states plainly that a distributed month is inside the record", () => {
    const text = formatClimateRecordGap(
      climateRecordGap(
        summaryOf("air-temperature-2m", { year: 2024, month: 6 })
      )
    );
    expect(text).toContain("Jun 2024 is inside the distributed record");
    expect(text).toContain("MERRA2_2m_Air_Temperature_Monthly");
  });

  it("says why no check applies rather than implying one passed", () => {
    const text = formatClimateRecordGap(
      climateRecordGap(
        summaryOf("air-temperature-2m", { year: 2026, month: 9 })
      )
    );
    expect(text).toContain("No distribution check");
    expect(text).toContain("not-yet-published");
  });
});
