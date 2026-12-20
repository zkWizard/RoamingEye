import { describe, expect, it } from "vitest";
import { formatTempPair, weatherBadge, weatherLine } from "./copy";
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
});
