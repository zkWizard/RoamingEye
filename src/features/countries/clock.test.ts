import { describe, expect, it } from "vitest";
import { formatCapitalTime } from "./clock";

const NOON_UTC = new Date("2026-12-20T12:00:00Z");

describe("capital local time", () => {
  it("shows the capital clock, not the visitor zone", () => {
    expect(formatCapitalTime(NOON_UTC, "Asia/Tokyo")).toBe("9:00 pm");
    expect(formatCapitalTime(NOON_UTC, "America/New_York")).toBe("7:00 am");
    expect(formatCapitalTime(NOON_UTC, "Europe/Paris")).toBe("1:00 pm");
  });

  it("handles a half-hour zone and a bad clock", () => {
    expect(formatCapitalTime(NOON_UTC, "Asia/Kolkata")).toBe("5:30 pm");
    expect(formatCapitalTime(new Date("not a date"), "Asia/Tokyo")).toBe(
      "Not available"
    );
    expect(formatCapitalTime(NOON_UTC, "Not/AZone")).toBe("Not available");
  });
});
