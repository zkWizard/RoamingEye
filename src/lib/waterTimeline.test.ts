import { describe, expect, it } from "vitest";
import {
  gibsDay,
  gibsTime,
  gibsWmsUrl,
  LAYERS,
  monthRangeForLayer,
} from "./timeline";
import {
  isWaterUnpublished,
  WATER_CARD_BBOX,
  WATER_CARD_TIME,
  WATER_FALLBACK_DAYS,
  WATER_MID_MONTH_DAY,
  WATER_MEAD_DISTANCE,
  WATER_MEAD_MONTH,
  WATER_SHOWCASE_DISTANCE,
  WATER_SHOWCASE_MONTH,
  WATER_UNPUBLISHED_MONTHS,
  waterAddress,
  waterMonths,
} from "./waterTimeline";

describe("waterAddress", () => {
  it("uses the 15th when that day is the usable mid-month map", () => {
    expect(waterAddress({ year: 2019, month: 6 })).toEqual({
      year: 2019,
      month: 6,
      day: WATER_MID_MONTH_DAY,
    });
    expect(waterAddress({ year: 2024, month: 6 })).toEqual({
      year: 2024,
      month: 6,
      day: 15,
    });
    expect(waterAddress({ year: 2026, month: 12 })).toEqual({
      year: 2026,
      month: 12,
      day: 15,
    });
  });

  it("falls back to the nearest usable day when the 15th is empty", () => {
    expect(waterAddress({ year: 2024, month: 1 })).toEqual({
      year: 2024,
      month: 1,
      day: 14,
    });
    expect(waterAddress({ year: 2024, month: 3 })).toEqual({
      year: 2024,
      month: 3,
      day: 10,
    });
    expect(waterAddress({ year: 2024, month: 4 })).toEqual({
      year: 2024,
      month: 4,
      day: 16,
    });
    expect(WATER_FALLBACK_DAYS).toEqual({
      "2024-01": 14,
      "2024-03": 10,
      "2024-04": 16,
    });
  });

  it("omits the long June 2021 through December 2022 gap", () => {
    expect(WATER_UNPUBLISHED_MONTHS).toHaveLength(19);
    expect(isWaterUnpublished({ year: 2021, month: 5 })).toBe(false);
    expect(isWaterUnpublished({ year: 2021, month: 6 })).toBe(true);
    expect(isWaterUnpublished({ year: 2022, month: 12 })).toBe(true);
    expect(isWaterUnpublished({ year: 2023, month: 1 })).toBe(false);
    expect(waterAddress({ year: 2021, month: 6 })).toBeNull();
    expect(waterAddress({ year: 2022, month: 6 })).toBeNull();
    expect(waterAddress({ year: 2020, month: 9 })).toEqual({
      year: 2020,
      month: 9,
      day: 15,
    });
  });

  it("refuses months outside the pinned record", () => {
    expect(waterAddress({ year: 2015, month: 12 })).toBeNull();
    expect(waterAddress({ year: 2027, month: 1 })).toBeNull();
  });
});

describe("water layer dates", () => {
  it("offers only months with a real addressed day", () => {
    const range = monthRangeForLayer(LAYERS.water);
    expect(range[0]).toEqual({ year: 2016, month: 1, day: 15 });
    expect(range[range.length - 1]).toEqual({
      year: 2026,
      month: 12,
      day: 15,
    });
    expect(range.some((ym) => ym.year === 2021 && ym.month === 6)).toBe(false);
    expect(range.some((ym) => ym.year === 2022 && ym.month === 6)).toBe(false);
    expect(range.some((ym) => ym.year === 2020 && ym.month === 9)).toBe(true);
    expect(range.find((ym) => ym.year === 2024 && ym.month === 1)).toEqual({
      year: 2024,
      month: 1,
      day: 14,
    });
    for (const ym of range) {
      expect(ym.day).toBeGreaterThanOrEqual(1);
      expect(gibsDay(ym)).not.toMatch(/-01$/);
    }
  });

  it("asks GIBS for the addressed day, not the first of the month", () => {
    expect(gibsTime(LAYERS.water, { year: 2024, month: 6 })).toBe("2024-06-15");
    expect(gibsTime(LAYERS.water, { year: 2024, month: 1 })).toBe("2024-01-14");
    expect(gibsTime(LAYERS.ndvi, { year: 2024, month: 6 })).toBe("2024-06-01");
    const url = gibsWmsUrl(LAYERS.water, { year: 2019, month: 6 });
    expect(url).toContain("TIME=2019-06-15");
    expect(url).toContain("LAYERS=OPERA_L3_Dynamic_Surface_Water_Extent-HLS");
  });

  it("pins a Lake Michigan preview and a month that paints that lake", () => {
    expect(WATER_CARD_TIME).toBe("2026-06-15");
    expect(WATER_CARD_BBOX).toBe("41.6,-88.2,46.1,-84.6");
    expect(WATER_SHOWCASE_MONTH).toEqual({ year: 2026, month: 6 });
    expect(waterAddress(WATER_SHOWCASE_MONTH)?.day).toBe(15);
    expect(WATER_SHOWCASE_DISTANCE).toBeGreaterThan(1.4);
    expect(WATER_SHOWCASE_DISTANCE).toBeLessThan(1.7);
    expect(WATER_MEAD_MONTH).toEqual({ year: 2026, month: 8 });
    expect(WATER_MEAD_DISTANCE).toBe(1.82);
  });

  it("keeps waterMonths aligned with the catalog range", () => {
    const months = [];
    for (let year = 2016; year <= 2026; year++) {
      for (let month = 1; month <= 12; month++) {
        months.push({ year, month });
      }
    }
    expect(waterMonths(months)).toEqual(monthRangeForLayer(LAYERS.water));
  });
});
