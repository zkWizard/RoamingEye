import { describe, expect, it } from "vitest";
import {
  dayPartForHour,
  distanceFlightWords,
  distanceMiles,
  flightMinutes,
  formatFlightTime,
  localClock,
  localTimeLine,
  populationWords,
  regionFromDisplayName,
  timeDifferenceWords,
} from "./comparePlaces";

const PARIS = { lat: 48.8566, lon: 2.3522 };
const TOKYO = { lat: 35.6762, lon: 139.6503 };

describe("time difference wording", () => {
  it("says who is ahead in plain hours", () => {
    expect(timeDifferenceWords("Paris", 1, "Tokyo", 9)).toBe(
      "Tokyo is 8 hours ahead of Paris"
    );
    expect(timeDifferenceWords("Tokyo", 9, "Paris", 1)).toBe(
      "Paris is 8 hours behind Tokyo"
    );
  });

  it("handles a half hour and the same clock", () => {
    expect(timeDifferenceWords("Paris", 1, "Delhi", 5.5)).toBe(
      "Delhi is 4 and a half hours ahead of Paris"
    );
    expect(timeDifferenceWords("Austin", -6, "Miami", -6)).toBe(
      "Austin and Miami keep the same time"
    );
  });

  it("names morning, afternoon, evening, and night", () => {
    expect(dayPartForHour(8)).toBe("morning");
    expect(dayPartForHour(14)).toBe("afternoon");
    expect(dayPartForHour(18)).toBe("evening");
    expect(dayPartForHour(23)).toBe("night");
    const noonUtc = Date.parse("2026-12-20T12:00:00Z");
    expect(localTimeLine(localClock(noonUtc, 9))).toBe("9:00 pm, night");
    expect(localTimeLine(localClock(noonUtc, 1))).toBe("1:00 pm, afternoon");
  });
});

describe("distance and flight time", () => {
  it("measures Paris to Tokyo near 6,030 miles and about 12 hours", () => {
    const miles = distanceMiles(PARIS.lat, PARIS.lon, TOKYO.lat, TOKYO.lon);
    expect(miles).toBeGreaterThan(5900);
    expect(miles).toBeLessThan(6200);
    const words = distanceFlightWords(miles);
    expect(words).toMatch(/miles, about 12h \d+m by plane/);
    expect(words).not.toContain("\u2014");
  });

  it("turns cruise time into hours and minutes", () => {
    expect(flightMinutes(6030)).toBeGreaterThan(700);
    expect(flightMinutes(6030)).toBeLessThan(760);
    expect(formatFlightTime(730)).toBe("12h 10m");
    expect(formatFlightTime(60)).toBe("1h");
    expect(formatFlightTime(45)).toBe("45m");
  });
});

describe("plain place facts", () => {
  it("rounds population the way a person would say it", () => {
    expect(populationWords(2_103_778)).toBe("2.1 million");
    expect(populationWords(850_000)).toBe("850 thousand");
    expect(populationWords(12_400_000)).toBe("12.4 million");
  });

  it("prints Fahrenheit beside Celsius for the live weather", async () => {
    const { weatherLine } = await import("./comparePlaces");
    expect(weatherLine(7, "overcast")).toBe("7\u00b0C (45\u00b0F), overcast");
    expect(weatherLine(null, "rain")).toBe("rain");
  });

  it("reads country and region from a geocoder line", () => {
    expect(
      regionFromDisplayName(
        "Paris, Ile-de-France, Metropolitan France, France",
        "Paris"
      )
    ).toBe("Metropolitan France, France");
    expect(regionFromDisplayName("Tokyo, Japan", "Tokyo")).toBe("Japan");
  });
});
