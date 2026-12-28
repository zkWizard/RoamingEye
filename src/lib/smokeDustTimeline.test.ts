import { describe, expect, it } from "vitest";
import {
  SMOKE_DUST_PHONE_DISTANCE,
  SMOKE_DUST_PHONE_LON,
  SMOKE_DUST_SHOWCASE_DISTANCE,
  SMOKE_DUST_SPARSE_NOTE,
  smokeDustCardTime,
  smokeDustMonthShowsStream,
  smokeDustShowcaseMonth,
  smokeDustShowsSparseNote,
} from "./smokeDustTimeline";

describe("smoke and dust showcase month", () => {
  it("opens October 2026 on August 2026, the latest summer month", () => {
    expect(smokeDustShowcaseMonth({ year: 2026, month: 10 })).toEqual({
      year: 2026,
      month: 8,
    });
    expect(smokeDustCardTime({ year: 2026, month: 10 })).toBe("2026-08-01");
  });

  it("keeps a summer record end on that summer month", () => {
    expect(smokeDustShowcaseMonth({ year: 2026, month: 7 })).toEqual({
      year: 2026,
      month: 7,
    });
  });

  it("treats May through August as dust stream months", () => {
    expect(smokeDustMonthShowsStream(5)).toBe(true);
    expect(smokeDustMonthShowsStream(8)).toBe(true);
    expect(smokeDustMonthShowsStream(4)).toBe(false);
    expect(smokeDustMonthShowsStream(10)).toBe(false);
  });

  it("frames the Atlantic far enough out for a phone", () => {
    expect(SMOKE_DUST_SHOWCASE_DISTANCE).toBeGreaterThan(1.9);
    expect(SMOKE_DUST_SHOWCASE_DISTANCE).toBeLessThan(2.2);
    expect(SMOKE_DUST_PHONE_LON).toBeLessThan(-22);
    expect(SMOKE_DUST_PHONE_LON).toBeGreaterThan(-28);
    expect(SMOKE_DUST_PHONE_DISTANCE).toBeGreaterThan(1.9);
    expect(SMOKE_DUST_PHONE_DISTANCE).toBeLessThan(2.2);
  });

  it("says so when an autumn month is past the dust season", () => {
    expect(
      smokeDustShowsSparseNote({ year: 2026, month: 10 }, 18, -28, false)
    ).toBe(true);
    expect(
      smokeDustShowsSparseNote({ year: 2026, month: 8 }, 18, -28, false)
    ).toBe(false);
    expect(
      smokeDustShowsSparseNote({ year: 2026, month: 10 }, 18, -28, true)
    ).toBe(false);
    expect(
      smokeDustShowsSparseNote({ year: 2026, month: 10 }, -20, -28, false)
    ).toBe(false);
    expect(SMOKE_DUST_SPARSE_NOTE).toBe(
      "Sahara dust is easiest to see in summer. Try a summer month."
    );
    expect(SMOKE_DUST_SPARSE_NOTE).not.toContain("\u2014");
  });
});
