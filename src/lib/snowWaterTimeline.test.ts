import { describe, expect, it } from "vitest";
import { DRAPE_EXIT_DISTANCE } from "./terrainView";
import {
  SNOW_WATER_SHOWCASE_DISTANCE,
  SNOW_WATER_SPARSE_NOTE,
  snowWaterCardTime,
  snowWaterMonthHasLittleSnow,
  snowWaterMonthShowsSnowpack,
  snowWaterShowcaseMonth,
  snowWaterShowsSparseNote,
} from "./snowWaterTimeline";

describe("snow water showcase month", () => {
  it("opens August 2025 on March 2025, the latest early spring month", () => {
    expect(snowWaterShowcaseMonth({ year: 2025, month: 8 })).toEqual({
      year: 2025,
      month: 3,
    });
    expect(snowWaterCardTime({ year: 2025, month: 8 })).toBe("2025-03-01");
  });

  it("keeps a winter record end on that winter month", () => {
    expect(snowWaterShowcaseMonth({ year: 2026, month: 1 })).toEqual({
      year: 2026,
      month: 1,
    });
    expect(snowWaterShowcaseMonth({ year: 2025, month: 12 })).toEqual({
      year: 2025,
      month: 12,
    });
  });

  it("treats November through March as snowpack months", () => {
    expect(snowWaterMonthShowsSnowpack(11)).toBe(true);
    expect(snowWaterMonthShowsSnowpack(3)).toBe(true);
    expect(snowWaterMonthShowsSnowpack(4)).toBe(false);
    expect(snowWaterMonthShowsSnowpack(8)).toBe(false);
  });

  it("frames the Rockies far enough out that the snow map stays visible", () => {
    expect(SNOW_WATER_SHOWCASE_DISTANCE).toBeGreaterThanOrEqual(
      DRAPE_EXIT_DISTANCE
    );
    expect(SNOW_WATER_SHOWCASE_DISTANCE).toBeLessThan(2.2);
  });

  it("says so when a July through September month has little snow", () => {
    expect(snowWaterMonthHasLittleSnow({ year: 2025, month: 8 })).toBe(true);
    expect(snowWaterMonthHasLittleSnow({ year: 2025, month: 5 })).toBe(false);
    expect(snowWaterMonthHasLittleSnow({ year: 2025, month: 3 })).toBe(false);
    expect(
      snowWaterShowsSparseNote({ year: 2025, month: 8 }, 44.5, false)
    ).toBe(true);
    expect(snowWaterShowsSparseNote({ year: 2025, month: 8 }, -20, false)).toBe(
      false
    );
    expect(snowWaterShowsSparseNote({ year: 2025, month: 8 }, 44.5, true)).toBe(
      false
    );
    expect(SNOW_WATER_SPARSE_NOTE).toBe(
      "This month has little snow. Try a winter month to see the snowpack."
    );
    expect(SNOW_WATER_SPARSE_NOTE).not.toContain("\u2014");
  });
});
