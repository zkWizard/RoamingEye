import { describe, expect, it } from "vitest";
import {
  DATA_FEED_MAX_AGE_MS,
  assessDataDelay,
  parseLayerUpdatedAt,
  relativeAgePhrase,
  windCardDelayCopy,
  type DataFeedId,
} from "./dataDelay";

const NOW = Date.parse("2026-12-02T08:36:00Z");

describe("feed delay thresholds", () => {
  it("keeps every cadence in one table", () => {
    expect(DATA_FEED_MAX_AGE_MS).toEqual({
      earthquakes: 60 * 60 * 1000,
      fires: 12 * 60 * 60 * 1000,
      trueColor: 2 * 24 * 60 * 60 * 1000,
      wind: 36 * 60 * 60 * 1000,
      cyclones: 12 * 60 * 60 * 1000,
      radar: 30 * 60 * 1000,
      weather: 3 * 60 * 60 * 1000,
    });
  });

  it("stays quiet at the threshold and speaks just past it", () => {
    const feeds = Object.keys(DATA_FEED_MAX_AGE_MS) as DataFeedId[];
    for (const feed of feeds) {
      const limit = DATA_FEED_MAX_AGE_MS[feed];
      const onTime = assessDataDelay({ feed, updatedAt: NOW - limit }, NOW);
      const late = assessDataDelay({ feed, updatedAt: NOW - limit - 1 }, NOW);
      expect(onTime.delayed, feed).toBe(false);
      expect(onTime.text, feed).toBe("");
      expect(late.delayed, feed).toBe(true);
      expect(late.text, feed).toMatch(/^Data delayed, last updated /);
    }
  });
});

describe("relative age wording", () => {
  it("uses minutes, hours, and days, never a raw hour count", () => {
    expect(relativeAgePhrase(0)).toBe("just now");
    expect(relativeAgePhrase(59_999)).toBe("just now");
    expect(relativeAgePhrase(60_000)).toBe("1 minute ago");
    expect(relativeAgePhrase(20 * 60_000)).toBe("20 minutes ago");
    expect(relativeAgePhrase(60 * 60_000)).toBe("1 hour ago");
    expect(relativeAgePhrase(2.5 * 60 * 60_000)).toBe("2 hours ago");
    expect(relativeAgePhrase(23 * 60 * 60_000)).toBe("23 hours ago");
    expect(relativeAgePhrase(24 * 60 * 60_000)).toBe("1 day ago");
    expect(relativeAgePhrase(2 * 24 * 60 * 60_000)).toBe("2 days ago");
    expect(relativeAgePhrase(10 * 24 * 60 * 60_000)).toBe("10 days ago");
  });

  it("says the wind grid from the audit is 10 days late, not 242 hours", () => {
    const state = assessDataDelay(
      { feed: "wind", updatedAt: "2026-11-22T06:15:00Z" },
      NOW
    );
    expect(state.delayed).toBe(true);
    expect(state.text).toBe("Data delayed, last updated 10 days ago");
    expect(state.text).not.toMatch(/\d+ h/);
  });

  it("says the cyclone snapshot from the audit was last updated 2 days ago", () => {
    const state = assessDataDelay(
      { feed: "cyclones", updatedAt: "2026-11-30T03:31:47.802Z" },
      NOW
    );
    expect(state.delayed).toBe(true);
    expect(state.text).toBe("Data delayed, last updated 2 days ago");
  });

  it("treats yesterday's true-colour day as still inside two days", () => {
    const state = assessDataDelay(
      { feed: "trueColor", updatedAt: Date.parse("2026-12-01T00:00:00Z") },
      NOW
    );
    expect(state.delayed).toBe(false);
    expect(state.ageLabel).toBe("Updated 1 day ago");
  });

  it("accepts an epoch millisecond timestamp and an ISO string the same way", () => {
    const iso = assessDataDelay(
      { feed: "weather", updatedAt: "2026-12-02T04:00:00Z" },
      NOW
    );
    const epoch = assessDataDelay(
      { feed: "weather", updatedAt: Date.parse("2026-12-02T04:00:00Z") },
      NOW
    );
    expect(iso).toEqual(epoch);
    expect(iso.delayed).toBe(true);
    expect(iso.text).toBe("Data delayed, last updated 4 hours ago");
  });

  it("does not call a missing or future time delayed", () => {
    expect(parseLayerUpdatedAt(null)).toBeNull();
    expect(parseLayerUpdatedAt("not-a-time")).toBeNull();
    expect(parseLayerUpdatedAt("")).toBeNull();
    const missing = assessDataDelay(
      { feed: "earthquakes", updatedAt: null },
      NOW
    );
    expect(missing.delayed).toBe(false);
    expect(missing.text).toBe("");
    expect(missing.ageLabel).toBe("Updated time unknown");
    const future = assessDataDelay(
      { feed: "radar", updatedAt: NOW + 5 * 60_000 },
      NOW
    );
    expect(future.delayed).toBe(false);
    expect(future.ageLabel).toBe("Updated just now");
  });

  it("uses the feed's own cadence for the same age", () => {
    const updatedAt = NOW - 2 * 60 * 60 * 1000;
    expect(
      assessDataDelay({ feed: "earthquakes", updatedAt }, NOW).delayed
    ).toBe(true);
    expect(assessDataDelay({ feed: "weather", updatedAt }, NOW).delayed).toBe(
      false
    );
    expect(assessDataDelay({ feed: "fires", updatedAt }, NOW).delayed).toBe(
      false
    );
  });
});

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

describe("wind card delay copy", () => {
  function at(feed: DataFeedId, ageMs: number) {
    return assessDataDelay({ feed, updatedAt: NOW - ageMs }, NOW);
  }

  it("uses one line when both ages round to the same words", () => {
    const copy = windCardDelayCopy(
      at("wind", 3 * DAY_MS + 2 * HOUR_MS),
      at("radar", 3 * DAY_MS + 20 * HOUR_MS)
    );
    expect(copy).toEqual({
      windText: "Wind and radar delayed, last updated 3 days ago",
      windDelayed: true,
      radarText: "",
      radarDelayed: false,
    });
  });

  it("names each feed when the ages do not match", () => {
    const copy = windCardDelayCopy(
      at("wind", 4 * DAY_MS),
      at("radar", 3 * DAY_MS)
    );
    expect(copy.windText).toBe("Wind delayed, last updated 4 days ago");
    expect(copy.windDelayed).toBe(true);
    expect(copy.radarText).toBe("Radar delayed, last updated 3 days ago");
    expect(copy.radarDelayed).toBe(true);
  });

  it("keeps the plain wind sentence when radar is on time", () => {
    const copy = windCardDelayCopy(
      at("wind", 3 * DAY_MS),
      at("radar", 10 * 60_000)
    );
    expect(copy.windText).toBe("Data delayed, last updated 3 days ago");
    expect(copy.windDelayed).toBe(true);
    expect(copy.radarText).toBe("");
    expect(copy.radarDelayed).toBe(false);
  });

  it("names radar alone when the wind field is still fresh", () => {
    const copy = windCardDelayCopy(
      at("wind", HOUR_MS),
      at("radar", 2 * HOUR_MS)
    );
    expect(copy.windText).toBe("Updated 1 hour ago");
    expect(copy.windDelayed).toBe(false);
    expect(copy.radarText).toBe("Radar delayed, last updated 2 hours ago");
    expect(copy.radarDelayed).toBe(true);
  });

  it("leaves radar off the card until that feed is present", () => {
    const copy = windCardDelayCopy(at("wind", 3 * DAY_MS), null);
    expect(copy.windText).toBe("Data delayed, last updated 3 days ago");
    expect(copy.radarText).toBe("");
  });
});
