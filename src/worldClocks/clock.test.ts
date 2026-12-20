import { describe, expect, it } from "vitest";
import {
  dayOffsetLabel,
  dayPeriod,
  formatClockFace,
  formatHourLabel,
  instantAtViewerHour,
  zonedParts,
} from "./clock";

const AFTERNOON_UTC = new Date("2026-12-20T17:30:00Z");

describe("world clock conversion", () => {
  it("prints each city's own clock from an IANA zone", () => {
    expect(formatClockFace(AFTERNOON_UTC, "America/New_York")).toBe("12:30 pm");
    expect(formatClockFace(AFTERNOON_UTC, "Europe/London")).toBe("5:30 pm");
    expect(formatClockFace(AFTERNOON_UTC, "Asia/Tokyo")).toBe("2:30 am");
    expect(formatClockFace(AFTERNOON_UTC, "Asia/Kolkata")).toBe("11:00 pm");
  });

  it("reads hour and calendar day in that zone", () => {
    expect(zonedParts(AFTERNOON_UTC, "Asia/Tokyo")).toEqual({
      year: 2026,
      month: 12,
      day: 21,
      hour: 2,
      minute: 30,
    });
    expect(zonedParts(AFTERNOON_UTC, "America/New_York").hour).toBe(12);
  });

  it("names the part of day in plain words", () => {
    expect(dayPeriod(8)).toBe("Morning");
    expect(dayPeriod(14)).toBe("Afternoon");
    expect(dayPeriod(19)).toBe("Evening");
    expect(dayPeriod(23)).toBe("Late night");
    expect(dayPeriod(2)).toBe("Late night");
  });

  it("marks tomorrow and yesterday against the viewer's day", () => {
    expect(
      dayOffsetLabel(AFTERNOON_UTC, "America/New_York", "America/New_York")
    ).toBe("Today");
    expect(
      dayOffsetLabel(AFTERNOON_UTC, "Asia/Tokyo", "America/New_York")
    ).toBe("Tomorrow");
    const tokyoMorning = new Date("2026-12-20T01:00:00Z");
    expect(
      dayOffsetLabel(tokyoMorning, "America/Los_Angeles", "Asia/Tokyo")
    ).toBe("Yesterday");
  });

  it("builds an instant for a chosen hour in the viewer's zone", () => {
    const instant = instantAtViewerHour(15, AFTERNOON_UTC, "America/New_York");
    expect(zonedParts(instant, "America/New_York")).toMatchObject({
      year: 2026,
      month: 12,
      day: 20,
      hour: 15,
      minute: 0,
    });
    expect(formatHourLabel(15)).toBe("3:00 pm");
    expect(formatHourLabel(0)).toBe("12:00 am");
  });
});
