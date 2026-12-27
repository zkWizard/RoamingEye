import { describe, expect, it } from "vitest";
import {
  INITIAL_DAY_NIGHT,
  dateFromLocalMinutes,
  dateFromUtcMinutes,
  formatLocalClock,
  formatSliderClock,
  formatSliderLocalClock,
  formatSliderWorldClock,
  formatTimeOffset,
  formatUtcClock,
  localMinutesOfDay,
  CITY_FLY_DISTANCE,
  DAY_NIGHT_LEAD,
  OPEN_DISTANCE_DESK,
  OPEN_DISTANCE_PHONE,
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
  it("reads the world clock in everyday words", () => {
    expect(formatUtcClock(afternoon)).toBe("3:42 pm world time");
    expect(formatUtcClock(noon)).toBe("12:00 pm world time");
    expect(formatUtcClock(new Date("2026-12-20T00:05:00Z"))).toBe(
      "12:05 am world time"
    );
  });

  it("names the slider hour from minutes after midnight", () => {
    expect(formatSliderClock(0)).toBe("12:00 am");
    expect(formatSliderClock(15 * 60 + 42)).toBe("3:42 pm");
    expect(formatSliderClock(1440)).toBe("12:00 am");
    expect(formatSliderWorldClock(15 * 60 + 42)).toBe("3:42 pm world time");
    expect(formatSliderLocalClock(15 * 60 + 42)).toBe("3:42 pm your time");
  });

  it("places the sun bar on the visitor clock", () => {
    const localAfternoon = new Date(2026, 11, 20, 16, 35, 0);
    expect(localMinutesOfDay(localAfternoon)).toBeCloseTo(16 * 60 + 35, 5);
    const noon = dateFromLocalMinutes(localAfternoon, 12 * 60);
    expect(noon.getHours()).toBe(12);
    expect(noon.getMinutes()).toBe(0);
    expect(noon.getDate()).toBe(20);
    expect(formatLocalClock(noon)).toBe("12:00 pm your time");
  });

  it("says live, later, or earlier against the real clock", () => {
    expect(formatTimeOffset(afternoon, afternoon)).toBe("Live now");
    expect(formatTimeOffset(afternoon, new Date("2026-12-20T17:42:00Z"))).toBe(
      "2 hours later"
    );
    expect(formatTimeOffset(afternoon, new Date("2026-12-20T15:02:00Z"))).toBe(
      "40 minutes earlier"
    );
    expect(formatTimeOffset(afternoon, new Date("2026-12-20T16:43:00Z"))).toBe(
      "1 hour later"
    );
  });

  it("keeps city and opening views above the ground", () => {
    expect(CITY_FLY_DISTANCE).toBeGreaterThan(1.4);
    expect(OPEN_DISTANCE_DESK).toBeGreaterThan(CITY_FLY_DISTANCE);
    expect(OPEN_DISTANCE_PHONE).toBeGreaterThan(OPEN_DISTANCE_DESK);
    expect(DAY_NIGHT_LEAD).toBe(
      "The bright side is day. The dark side is night."
    );
    expect(DAY_NIGHT_LEAD.includes("\u2014")).toBe(false);
  });

  it("keeps a dragged hour on the same world day", () => {
    expect(dateFromUtcMinutes(afternoon, 90).toISOString()).toBe(
      "2026-12-20T01:30:00.000Z"
    );
    expect(
      shownInstant(
        { phase: "scrub", minutes: 30 },
        new Date("2026-12-20T23:50:00Z")
      ).toISOString()
    ).toBe("2026-12-20T00:30:00.000Z");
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
    expect(playButtonLabel(state)).toBe("Play the day");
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
