import { describe, expect, it } from "vitest";
import {
  formatCityClock,
  formatLocalClock,
  formatUtcOffsetHours,
  nearbyZoneOffset,
  nearestZoneOffset,
  offsetFromLongitude,
} from "./zoneClock";

const NOON = Date.UTC(2026, 11, 1, 12, 0, 0);

describe("local time", () => {
  it("shifts the clock by the offset, not the viewer's zone", () => {
    expect(formatLocalClock(NOON, 9)).toBe("9:00 pm (UTC+9)");
    expect(formatLocalClock(NOON, -5)).toBe("7:00 am (UTC-5)");
    expect(formatLocalClock(NOON, 5.5)).toBe("5:30 pm (UTC+5:30)");
    expect(formatLocalClock(NOON, -3.5)).toBe("8:30 am (UTC-3:30)");
    expect(formatUtcOffsetHours(0)).toBe("UTC");
    expect(formatCityClock(NOON, 9)).toBe("9:00 pm");
    expect(formatCityClock(NOON, -5)).toBe("7:00 am");
    expect(formatCityClock(Number.NaN, 0)).toBe("Not available");
  });

  it("estimates an offset from longitude until the zone map loads", () => {
    expect(offsetFromLongitude(139.75)).toBe(9);
    expect(offsetFromLongitude(-74)).toBe(-5);
    expect(offsetFromLongitude(0)).toBe(0);
  });

  it("uses the nearest labeled time zone", () => {
    const zones = [
      { offset: 9, lat: 36, lon: 140 },
      { offset: 5.5, lat: 22, lon: 78 },
    ];
    expect(nearestZoneOffset(35.7, 139.7, zones)).toBe(9);
    expect(nearestZoneOffset(19.1, 72.9, zones)).toBe(5.5);
    expect(nearestZoneOffset(0, 0, [])).toBeNull();
  });

  it("ignores a time-zone label that is far from the city", () => {
    const zones = [
      { offset: 11, lat: 53, lon: 139 },
      { offset: 5.75, lat: 28.2, lon: 83.9 },
    ];
    expect(nearbyZoneOffset(35.7, 139.7, zones)).toBeNull();
    expect(nearbyZoneOffset(27.7, 85.3, zones)).toBe(5.75);
  });
});
