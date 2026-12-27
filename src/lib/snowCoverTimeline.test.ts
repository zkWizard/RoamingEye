import { describe, expect, it } from "vitest";
import {
  SNOW_COVER_SHOWCASE_DISTANCE,
  SNOW_COVER_SPARSE_NOTE,
  snowCoverCardTime,
  snowCoverMonthHasLittleSnow,
  snowCoverMonthShowsSnow,
  snowCoverShowcaseMonth,
  snowCoverShowsSparseNote,
} from "./snowCoverTimeline";

describe("snow cover showcase month", () => {
  it("opens November 2026 on that winter month", () => {
    expect(snowCoverShowcaseMonth({ year: 2026, month: 11 })).toEqual({
      year: 2026,
      month: 11,
    });
    expect(snowCoverCardTime({ year: 2026, month: 11 })).toBe("2026-11-01");
  });

  it("walks a summer record end back to the latest winter month", () => {
    expect(snowCoverShowcaseMonth({ year: 2026, month: 7 })).toEqual({
      year: 2026,
      month: 3,
    });
  });

  it("skips a winter month the record never published", () => {
    expect(snowCoverShowcaseMonth({ year: 2016, month: 2 })).toEqual({
      year: 2016,
      month: 1,
    });
  });

  it("treats November through March as snow months", () => {
    expect(snowCoverMonthShowsSnow(11)).toBe(true);
    expect(snowCoverMonthShowsSnow(3)).toBe(true);
    expect(snowCoverMonthShowsSnow(4)).toBe(false);
    expect(snowCoverMonthShowsSnow(8)).toBe(false);
  });

  it("frames the snow line far enough out for a phone", () => {
    expect(SNOW_COVER_SHOWCASE_DISTANCE).toBeGreaterThan(1.9);
    expect(SNOW_COVER_SHOWCASE_DISTANCE).toBeLessThan(2.2);
  });

  it("says so when a summer month has little snow", () => {
    expect(snowCoverMonthHasLittleSnow({ year: 2026, month: 7 })).toBe(true);
    expect(snowCoverMonthHasLittleSnow({ year: 2026, month: 11 })).toBe(false);
    expect(snowCoverShowsSparseNote({ year: 2026, month: 7 }, 42, false)).toBe(
      true
    );
    expect(snowCoverShowsSparseNote({ year: 2026, month: 7 }, -20, false)).toBe(
      false
    );
    expect(snowCoverShowsSparseNote({ year: 2026, month: 7 }, 42, true)).toBe(
      false
    );
    expect(SNOW_COVER_SPARSE_NOTE).toBe(
      "This month has little snow. Try a winter month to see where snow covers the land."
    );
    expect(SNOW_COVER_SPARSE_NOTE).not.toContain("\u2014");
  });
});
