import { describe, expect, it } from "vitest";
import { formatSunClock, sunsetLocal, sunsetSentence } from "./sunset";

describe("sunsetLocal", () => {
  it("puts an equinox sunset near 6 pm on the equator", () => {
    const clock = sunsetLocal(0, 0, new Date(Date.UTC(2026, 2, 20, 12)));
    expect(clock).not.toBeNull();
    expect(clock!.minutes).toBeGreaterThan(17.5 * 60);
    expect(clock!.minutes).toBeLessThan(18.5 * 60);
  });

  it("sets in the late afternoon in Tokyo in December", () => {
    const clock = sunsetLocal(
      35.68,
      139.76,
      new Date(Date.UTC(2026, 11, 8, 12))
    );
    expect(clock).not.toBeNull();
    expect(formatSunClock(clock!.minutes)).toMatch(/^[45]:\d{2} pm$/);
  });

  it("has no sunset during a polar night", () => {
    expect(sunsetLocal(80, 0, new Date(Date.UTC(2026, 11, 21, 12)))).toBeNull();
  });

  it("does not depend on longitude for local sun time", () => {
    const date = new Date(Date.UTC(2026, 5, 21, 12));
    const tokyo = sunsetLocal(35, 139, date);
    const elsewhere = sunsetLocal(35, -40, date);
    expect(tokyo?.minutes).toBeCloseTo(elsewhere?.minutes ?? -1, 4);
  });
});

describe("sunset sentences", () => {
  it("names the place and the sun clock", () => {
    expect(sunsetSentence("Tokyo", { minutes: 16 * 60 + 32 })).toBe(
      "Sunset in Tokyo is 4:32 pm by the sun clock there."
    );
    expect(sunsetSentence("Tromsø", null)).toBe(
      "The sun does not set in Tromsø today."
    );
  });

  it("formats noon and midnight without a 0 hour", () => {
    expect(formatSunClock(0)).toBe("12:00 am");
    expect(formatSunClock(12 * 60)).toBe("12:00 pm");
  });
});
