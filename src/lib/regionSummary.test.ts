import { describe, expect, it } from "vitest";
import {
  REGION_CHECKING,
  REGION_LOAD_FAILED,
  REGION_NO_READING,
  REGION_TOO_FEW,
  boundsAreaKm2,
  formatRegionSize,
  regionChangeSentence,
} from "./regionSummary";

const amazon = { south: -5.4, west: -63.8, north: -2.2, east: -60.2 };

function monthsFrom(
  startYear: number,
  count: number
): { year: number; month: number }[] {
  const months: { year: number; month: number }[] = [];
  for (let i = 0; i < count; i++) {
    months.push({
      year: startYear + Math.floor(i / 12),
      month: (i % 12) + 1,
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
    expect(line).toMatch(/square miles/);
    expect(line).toMatch(/square kilometers/);
    expect(line).not.toMatch(/[\u2014\u2013]/);
  });

  it("prints both units for a sample area", () => {
    const line = formatRegionSize(amazon);
    expect(line).toMatch(/^About /);
    expect(line).toMatch(/square miles and .+ square kilometers\.$/);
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

  it("says greenery held steady when the early and late years match", () => {
    const months = monthsFrom(2000, 120);
    const values = months.map(() => 0.78);
    expect(regionChangeSentence({ layerId: "ndvi", months, values })).toBe(
      "This area is lush green. It is about as green now as in the early years from 2000 to 2009."
    );
  });

  it("says greenery dropped when the later years are lower", () => {
    const months = monthsFrom(2000, 120);
    const values = months.map((_, index) => (index < 60 ? 0.8 : 0.5));
    const sentence = regionChangeSentence({
      layerId: "ndvi",
      months,
      values,
    });
    expect(sentence).toMatch(/less green now/);
    expect(sentence).toMatch(/2000 to 2009/);
    expect(sentence).not.toMatch(/NDVI|trend|GIBS/i);
  });

  it("talks about warmth in everyday degrees", () => {
    const months = monthsFrom(2001, 72);
    const values = months.map((_, index) => (index < 36 ? 295 : 297.2));
    const sentence = regionChangeSentence({
      layerId: "lst",
      months,
      values,
    });
    expect(sentence).toMatch(/ground here is about 24 °C/);
    expect(sentence).toMatch(/warmer now/);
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
