import { describe, expect, it } from "vitest";
import {
  REGION_CHECKING,
  REGION_LOAD_FAILED,
  REGION_NO_READING,
  REGION_TOO_FEW,
  boundsAreaKm2,
  formatRegionSize,
  regionChangeSentence,
  regionProgressSentence,
} from "./regionSummary";

const amazon = { south: -5.4, west: -63.8, north: -2.2, east: -60.2 };

function monthsFrom(
  startYear: number,
  count: number,
  startMonth = 1
): { year: number; month: number }[] {
  const months: { year: number; month: number }[] = [];
  for (let i = 0; i < count; i++) {
    const index = startMonth - 1 + i;
    months.push({
      year: startYear + Math.floor(index / 12),
      month: (index % 12) + 1,
    });
  }
  return months;
}

describe("region size", () => {
  it("measures a known box in square kilometers and square miles", () => {
    const oneDegree = { south: 0, west: 0, north: 1, east: 1 };
    const km2 = boundsAreaKm2(oneDegree);
    expect(km2).toBeGreaterThan(12_000);
    expect(km2).toBeLessThan(12_400);
    const line = formatRegionSize(oneDegree);
    expect(line).toMatch(/sq mi/);
    expect(line).toMatch(/km²/);
    expect(line).not.toMatch(/[\u2014\u2013]/);
  });

  it("prints both units for a sample area", () => {
    const line = formatRegionSize(amazon);
    expect(line).toBe("About 55,000 sq mi (142,000 km²).");
  });

  it("says so when a box has no area", () => {
    expect(formatRegionSize({ south: 10, west: 10, north: 10, east: 12 })).toBe(
      "This area is too small to measure."
    );
  });
});

describe("regionChangeSentence", () => {
  it("says the map has no reading when every month is empty", () => {
    expect(
      regionChangeSentence({
        layerId: "ndvi",
        months: monthsFrom(2000, 12),
        values: Array.from({ length: 12 }, () => null),
      })
    ).toBe(REGION_NO_READING);
  });

  it("does not invent a change from a handful of months", () => {
    expect(
      regionChangeSentence({
        layerId: "ndvi",
        months: monthsFrom(2024, 4),
        values: [0.7, 0.72, 0.71, 0.69],
      })
    ).toBe(REGION_TOO_FEW);
  });

  it("names the early and late years when greenery held steady", () => {
    const months = monthsFrom(2000, 120);
    const values = months.map(() => 0.78);
    expect(regionChangeSentence({ layerId: "ndvi", months, values })).toBe(
      "This area is lush green. It is about as green in 2007 to 2009 as it was in 2000 to 2002."
    );
  });

  it("says greenery dropped and names both year windows", () => {
    const months = monthsFrom(2000, 120);
    const values = months.map((_, index) => (index < 60 ? 0.8 : 0.5));
    const sentence = regionChangeSentence({
      layerId: "ndvi",
      months,
      values,
    });
    expect(sentence).toMatch(/less green in 2007 to 2009/);
    expect(sentence).toMatch(/2000 to 2002/);
    expect(sentence).not.toMatch(/early years/);
    expect(sentence).not.toMatch(/NDVI|trend|GIBS/i);
  });

  it("does not call a seasonal swing a change", () => {
    const months = monthsFrom(2000, 15);
    const values = months.map((month) => (month.month <= 6 ? 0.8 : 0.4));
    const sentence = regionChangeSentence({
      layerId: "ndvi",
      months,
      values,
    });
    expect(sentence).toMatch(/about as green in January to March 2001/);
    expect(sentence).toMatch(/January to March 2000/);
    expect(sentence).not.toMatch(/less green|greener/);
  });

  it("talks about warmth in everyday degrees and names the years", () => {
    const months = monthsFrom(2001, 72);
    const values = months.map((_, index) => (index < 36 ? 295 : 297.2));
    const sentence = regionChangeSentence({
      layerId: "lst",
      months,
      values,
    });
    expect(sentence).toMatch(/ground here is about 24 °C/);
    expect(sentence).toMatch(/warmer in 2004 to 2006/);
    expect(sentence).toMatch(/2001 to 2003/);
  });

  it("counts clear rain pixels as dry instead of averaging only the rainy ones", () => {
    const months = monthsFrom(2000, 72);
    const values = months.map(() => 2);
    const validFractions = months.map(() => 0.08);
    const sentence = regionChangeSentence({
      layerId: "precip",
      months,
      values,
      validFractions,
    });
    expect(sentence).toMatch(/mostly dry/);
    expect(sentence).not.toMatch(/heavier rain/);
    expect(sentence).toMatch(/2003 to 2005/);
    expect(sentence).toMatch(/2000 to 2002/);
  });

  it("treats a loaded rain month with no rainy pixels as dry", () => {
    const months = monthsFrom(2000, 72);
    const values = months.map(() => null);
    const validFractions = months.map(() => 0);
    const sentence = regionChangeSentence({
      layerId: "precip",
      months,
      values,
      validFractions,
    });
    expect(sentence).toMatch(/mostly dry/);
    expect(sentence).toMatch(/about as wet/);
  });

  it("stays honest for maps that are not a simple up or down line", () => {
    expect(
      regionChangeSentence({
        layerId: "terrain",
        months: [],
        values: [],
      })
    ).toMatch(/does not change over time/);
    expect(
      regionChangeSentence({
        layerId: "landcover",
        months: [],
        values: [],
      })
    ).toMatch(/what covers the land/);
    expect(
      regionChangeSentence({
        layerId: "water",
        months: [],
        values: [],
      })
    ).toMatch(/surface water/);
  });

  it("keeps the waiting and missing lines free of jargon and dashes", () => {
    const blob = [
      REGION_CHECKING,
      REGION_NO_READING,
      REGION_LOAD_FAILED,
      REGION_TOO_FEW,
      formatRegionSize(amazon),
      regionChangeSentence({
        layerId: "ndvi",
        months: monthsFrom(2000, 48),
        values: monthsFrom(2000, 48).map(() => 0.7),
      }),
    ].join(" ");
    expect(blob).not.toMatch(/[\u2014\u2013]/);
    expect(blob).not.toMatch(/NDVI|GIBS|MODIS|bbox|anomaly/i);
  });
});

describe("regionProgressSentence", () => {
  it("keeps checking until a real month arrives", () => {
    expect(
      regionProgressSentence({
        layerId: "ndvi",
        months: monthsFrom(2026, 3, 9),
        values: [null, null, null],
      })
    ).toBe(REGION_CHECKING);
  });

  it("names the latest real reading while earlier years are still loading", () => {
    expect(
      regionProgressSentence({
        layerId: "ndvi",
        months: monthsFrom(2026, 2, 10),
        values: [0.8, 0.82],
      })
    ).toBe("This area is lush green. Still reading the earlier years.");
  });

  it("keeps the earlier-years line until the change years have readings", () => {
    const months = monthsFrom(2019, 72);
    const values = months.map((month) => (month.year === 2024 ? 0.78 : null));
    const sentence = regionProgressSentence({
      layerId: "ndvi",
      months,
      values,
    });
    expect(sentence).toBe(
      "This area is lush green. Still reading the earlier years."
    );
    expect(sentence).not.toMatch(/about as green/);
  });

  it("gives the finished change line once the early and late years are in", () => {
    const months = monthsFrom(2016, 108);
    const values = months.map(() => 0.78);
    const partial = months.map((month) =>
      month.year <= 2018 || month.year >= 2022 ? 0.78 : null
    );
    expect(
      regionProgressSentence({ layerId: "ndvi", months, values: partial })
    ).toBe(regionChangeSentence({ layerId: "ndvi", months, values }));
    expect(
      regionProgressSentence({ layerId: "ndvi", months, values: partial })
    ).toMatch(/about as green in 2022 to 2024 as it was in 2016 to 2018/);
  });

  it("does not compare only the late years while the early years are still empty", () => {
    const months = monthsFrom(2019, 72);
    const values = months.map((month) => (month.year >= 2022 ? 0.78 : null));
    const sentence = regionProgressSentence({
      layerId: "ndvi",
      months,
      values,
    });
    expect(sentence).toBe(
      "This area is lush green. Still reading the earlier years."
    );
    expect(sentence).not.toMatch(/about as green/);
  });

  it("keeps the early takeaway equal to the finished line on a long record", () => {
    const months = monthsFrom(2000, 320, 3).filter(
      (month) => !(month.year === 2025 && month.month === 4)
    );
    const values = months.map(() => 0.78);
    const partial = months.map((month) =>
      month.year === 2001 ||
      month.year === 2002 ||
      month.year === 2003 ||
      month.year === 2022 ||
      month.year === 2023 ||
      month.year === 2024 ||
      (month.year === 2026 && month.month === 11)
        ? 0.78
        : null
    );
    expect(
      regionProgressSentence({ layerId: "ndvi", months, values: partial })
    ).toBe(regionChangeSentence({ layerId: "ndvi", months, values }));
  });

  it("does not let a later year rewrite the early takeaway", () => {
    const months = monthsFrom(2000, 320, 3).filter(
      (month) => !(month.year === 2025 && month.month === 4)
    );
    const finished = months.map(() => 0.78);
    const partial = months.map((month) => {
      if (
        month.year === 2001 ||
        month.year === 2002 ||
        month.year === 2003 ||
        month.year === 2022 ||
        month.year === 2023 ||
        month.year === 2024
      ) {
        return 0.78;
      }
      // A full later year with a different reading must not move the line
      // the finished chart will print from the comparison years.
      if (month.year === 2014) return 0.2;
      return null;
    });
    expect(
      regionProgressSentence({ layerId: "ndvi", months, values: partial })
    ).toBe(regionChangeSentence({ layerId: "ndvi", months, values: finished }));
  });

  it("moves to the next complete year when a comparison month is missing", () => {
    const months = monthsFrom(2000, 320, 3).filter(
      (month) => !(month.year === 2025 && month.month === 4)
    );
    const finished = months.map((month) =>
      month.year === 2001 && month.month === 4 ? null : 0.78
    );
    const settled = months.map(
      (month) =>
        month.year === 2001 ||
        month.year === 2002 ||
        month.year === 2003 ||
        month.year === 2004 ||
        month.year === 2022 ||
        month.year === 2023 ||
        month.year === 2024
    );
    const partial = months.map((_month, index) =>
      settled[index] ? finished[index] : null
    );
    expect(
      regionProgressSentence({
        layerId: "ndvi",
        months,
        values: partial,
        settledByMonth: settled,
      })
    ).toBe(regionChangeSentence({ layerId: "ndvi", months, values: finished }));
    expect(
      regionProgressSentence({
        layerId: "ndvi",
        months,
        values: partial,
        settledByMonth: settled,
      })
    ).toMatch(/2002 to 2004/);
  });

  it("does not treat a failed rain month as dry", () => {
    const months = monthsFrom(2016, 108);
    const failed = months.map(
      (month) => month.year === 2016 && month.month === 6
    );
    const partial = months.map((month, index) =>
      month.year <= 2018 || month.year >= 2022
        ? failed[index]
          ? null
          : 1.2
        : null
    );
    const settled = months.map(
      (month) => month.year <= 2018 || month.year >= 2022
    );
    const fractions = months.map((_month, index) => {
      if (!settled[index]) return null;
      return failed[index] ? 0 : 1;
    });
    const early = regionProgressSentence({
      layerId: "precip",
      months,
      values: partial,
      validFractions: fractions,
      failedByMonth: failed,
      settledByMonth: settled,
    });
    expect(early).toMatch(/Still reading the earlier years/);
    expect(early).not.toBe(
      regionChangeSentence({
        layerId: "precip",
        months,
        values: partial.map((value, index) =>
          failed[index] ? 0 : (value ?? 1.2)
        ),
        validFractions: months.map(() => 1),
      })
    );
  });

  it("uses the newest settled year's readings, not the first month that landed", () => {
    const months = monthsFrom(2023, 24);
    const values = months.map((month) => {
      if (month.year === 2024 && month.month === 1) return 0.2;
      if (month.year === 2024) return 0.8;
      return null;
    });
    expect(regionProgressSentence({ layerId: "ndvi", months, values })).toBe(
      "This area is lush green. Still reading the earlier years."
    );
  });
});
