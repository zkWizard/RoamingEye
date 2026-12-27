import { describe, expect, it } from "vitest";
import {
  FINDER_LEAD,
  FINDER_NOTE,
  formatTempPair,
  placesCountLine,
  weatherBadge,
  weatherLine,
} from "./copy";
import { rainNote } from "./moods";

describe("where to go copy", () => {
  it("shows both Fahrenheit and Celsius", () => {
    expect(formatTempPair(0)).toBe("32°F (0°C)");
    expect(formatTempPair(28)).toBe("82°F (28°C)");
  });

  it("uses plain rain and mood words", () => {
    expect(rainNote("dry")).toBe("Mostly dry");
    expect(rainNote("light")).toBe("Light showers");
    expect(weatherLine("wet")).toBe("Often wet");
    expect(weatherBadge("warm", "dry")).toBe("Warm and sunny");
    expect(weatherBadge("snow", "snow")).toBe("Snowy and cozy");
  });

  it("invites a month or mood tap in everyday words", () => {
    expect(FINDER_LEAD).toBe("Pick a month or a mood, then fly there.");
    expect(FINDER_NOTE).toContain("Usual weather");
    expect(FINDER_LEAD.includes("\u2014")).toBe(false);
    expect(placesCountLine(5, "July")).toBe("5 places for July");
    expect(placesCountLine(1, "January")).toBe("1 place for January");
  });
});
