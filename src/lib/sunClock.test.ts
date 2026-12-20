import { describe, expect, it } from "vitest";
import {
  goldenHourOn,
  setGoldenHour,
  setSunClock,
  sunClockIsLive,
  sunClockNow,
} from "./sunClock";

describe("sun clock override", () => {
  it("follows the wall clock until a time is pinned", () => {
    setSunClock(null);
    setGoldenHour(false);
    expect(sunClockIsLive()).toBe(true);
    const pinned = new Date("2026-12-20T04:00:00Z");
    setSunClock(pinned);
    expect(sunClockIsLive()).toBe(false);
    expect(sunClockNow().toISOString()).toBe(pinned.toISOString());
    setSunClock(null);
    expect(sunClockIsLive()).toBe(true);
  });

  it("remembers the golden hour switch", () => {
    setGoldenHour(true);
    expect(goldenHourOn()).toBe(true);
    setGoldenHour(false);
    expect(goldenHourOn()).toBe(false);
  });
});
