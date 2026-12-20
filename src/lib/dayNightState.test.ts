import { describe, expect, it } from "vitest";
import {
  INITIAL_DAY_NIGHT,
  dateFromUtcMinutes,
  formatLocalClock,
  formatSliderClock,
  formatTimeOffset,
  formatUtcClock,
  isDayNightOpen,
  playButtonLabel,
  reduceDayNight,
  shownInstant,
  utcMinutesOfDay,
  wrapDayMinutes,
} from "./dayNightState";

const noon = new Date("2026-12-20T12:00:00Z");
const afternoon = new Date("2026-12-20T15:42:00Z");

describe("24 hour time offset formatting", () => {
  it("reads the UTC clock in everyday words", () => {
    expect(formatUtcClock(afternoon)).toBe("3:42 pm UTC");
    expect(formatUtcClock(noon)).toBe("12:00 pm UTC");
    expect(formatUtcClock(new Date("2026-12-20T00:05:00Z"))).toBe(
      "12:05 am UTC"
    );
  });

  it("names the slider hour from minutes after midnight", () => {
    expect(formatSliderClock(0)).toBe("12:00 am");
    expect(formatSliderClock(15 * 60 + 42)).toBe("3:42 pm");
    expect(formatSliderClock(1440)).toBe("12:00 am");
  });

  it("says live, ahead, or behind against the real clock", () => {
    expect(formatTimeOffset(afternoon, afternoon)).toBe("Live now");
    expect(formatTimeOffset(afternoon, new Date("2026-12-20T17:42:00Z"))).toBe(
      "2 hours ahead"
    );
    expect(formatTimeOffset(afternoon, new Date("2026-12-20T15:02:00Z"))).toBe(
      "40 minutes behind"
    );
    expect(formatTimeOffset(afternoon, new Date("2026-12-20T16:43:00Z"))).toBe(
      "1 hour 1 minute ahead"
    );
  });

  it("builds a UTC instant from slider minutes", () => {
    expect(dateFromUtcMinutes(afternoon, 90).toISOString()).toBe(
      "2026-12-20T01:30:00.000Z"
    );
    expect(utcMinutesOfDay(afternoon)).toBeCloseTo(15 * 60 + 42, 5);
    expect(wrapDayMinutes(-10)).toBe(1430);
  });

  it("formats the visitor clock from local hours", () => {
    const local = new Date(2026, 11, 20, 9, 7, 0);
    expect(formatLocalClock(local)).toBe("9:07 am your time");
  });
});

describe("Day and Night UI state", () => {
  it("opens live, then follows play, pause, slide, and now", () => {
    let state = reduceDayNight(INITIAL_DAY_NIGHT, { type: "open", now: noon });
    expect(state.phase).toBe("live");
    expect(isDayNightOpen(state)).toBe(true);
    expect(playButtonLabel(state)).toBe("Play 24h");
    expect(shownInstant(state, noon)).toBe(noon);

    state = reduceDayNight(state, { type: "play" });
    expect(state.phase).toBe("play");
    expect(playButtonLabel(state)).toBe("Pause");

    state = reduceDayNight(state, {
      type: "tick",
      now: noon,
      deltaMinutes: 30,
    });
    expect(state.minutes).toBeCloseTo(12 * 60 + 30, 5);

    state = reduceDayNight(state, { type: "pause" });
    expect(state.phase).toBe("scrub");

    state = reduceDayNight(state, { type: "slide", minutes: 18 * 60 });
    expect(state.phase).toBe("scrub");
    expect(state.minutes).toBe(18 * 60);
    expect(shownInstant(state, noon).toISOString()).toBe(
      "2026-12-20T18:00:00.000Z"
    );

    state = reduceDayNight(state, { type: "now", now: afternoon });
    expect(state.phase).toBe("live");
    expect(state.minutes).toBeCloseTo(utcMinutesOfDay(afternoon), 5);

    state = reduceDayNight(state, { type: "close" });
    expect(state.phase).toBe("off");
    expect(isDayNightOpen(state)).toBe(false);
  });

  it("ignores play and slide while the mode is off", () => {
    expect(reduceDayNight(INITIAL_DAY_NIGHT, { type: "play" }).phase).toBe(
      "off"
    );
    expect(
      reduceDayNight(INITIAL_DAY_NIGHT, { type: "slide", minutes: 10 }).phase
    ).toBe("off");
  });

  it("keeps a live clock in step with now", () => {
    let state = reduceDayNight(INITIAL_DAY_NIGHT, { type: "open", now: noon });
    state = reduceDayNight(state, { type: "sync", now: afternoon });
    expect(state.minutes).toBeCloseTo(utcMinutesOfDay(afternoon), 5);
  });
});
