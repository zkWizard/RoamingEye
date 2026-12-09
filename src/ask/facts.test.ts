import { describe, expect, it } from "vitest";
import {
  biggestQuake,
  currentWeatherUrl,
  dayPhrase,
  fireCountSentence,
  greennessSentence,
  issSentence,
  parseCurrentWeather,
  quakeBiggestSentence,
  quakeCountSentence,
  quakesInWindow,
  rainSentence,
  sourceAge,
  windFromWords,
  windSentence,
  type QuakeFact,
} from "./facts";

const NOW = Date.UTC(2026, 11, 8, 12);

function quake(
  partial: Partial<QuakeFact> & Pick<QuakeFact, "magnitude" | "time">
): QuakeFact {
  return {
    lat: 0,
    lon: 0,
    place: null,
    ...partial,
  };
}

describe("earthquake windows", () => {
  const events = [
    quake({
      magnitude: 5.1,
      time: NOW - 2 * 60 * 60 * 1000,
      place: "10 km NE of Ridgecrest, CA",
    }),
    quake({
      magnitude: 6.4,
      time: NOW - 3 * 24 * 60 * 60 * 1000,
      place: "63 km SW of Kokopo, Papua New Guinea",
    }),
    quake({ magnitude: 4.6, time: NOW - 10 * 24 * 60 * 60 * 1000 }),
  ];

  it("counts the last 24 hours and the last 7 days", () => {
    expect(quakesInWindow(events, NOW, "day")).toHaveLength(1);
    expect(quakesInWindow(events, NOW, "week")).toHaveLength(2);
    expect(quakeCountSentence(1, "day")).toBe(
      "1 earthquake of magnitude 4.5 or larger in the last 24 hours."
    );
    expect(quakeCountSentence(0, "week")).toBe(
      "No earthquakes of magnitude 4.5 or larger in the last 7 days."
    );
    expect(quakeCountSentence(12, "day", 9, "in the Pacific")).toBe(
      "12 earthquakes of magnitude 4.5 or larger in the last 24 hours. Most of them are in the Pacific."
    );
    expect(quakeCountSentence(12, "day", 4, "around Japan")).toBe(
      "12 earthquakes of magnitude 4.5 or larger in the last 24 hours. The biggest group is around Japan."
    );
    expect(quakeCountSentence(12, "day", 12, "in the Pacific")).toBe(
      "12 earthquakes of magnitude 4.5 or larger in the last 24 hours."
    );
    expect(quakeCountSentence(12, "day", 9)).toBe(
      "12 earthquakes of magnitude 4.5 or larger in the last 24 hours."
    );
    expect(quakeCountSentence(12, "day", 9, "in the Pacific")).not.toContain(
      "Turn the globe"
    );
  });

  it("names the largest reported magnitude in the window", () => {
    const week = quakesInWindow(events, NOW, "week");
    expect(biggestQuake(week)?.magnitude).toBe(6.4);
    expect(quakeBiggestSentence(biggestQuake(week), "week")).toBe(
      "The biggest quake in the last 7 days is magnitude 6.4, 63 km SW of Kokopo, Papua New Guinea."
    );
  });
});

describe("fire sentences", () => {
  it("counts hot spots, and says when the box is only a box", () => {
    expect(fireCountSentence(842, "Australia", false)).toBe(
      "842 fire hot spots in Australia."
    );
    expect(fireCountSentence(1, "Australia", false)).toBe(
      "1 fire hot spot in Australia."
    );
    expect(fireCountSentence(0, "Queensland", true)).toBe(
      "No fire hot spots in the map box for Queensland in this pass."
    );
  });

  it("reads a calendar day", () => {
    expect(dayPhrase("2026-12-07")).toBe("7 Dec 2026");
    expect(dayPhrase("not a day")).toBeNull();
  });
});

describe("Open-Meteo current", () => {
  it("builds a keyless current-conditions URL", () => {
    expect(currentWeatherUrl(51.507, -0.128)).toBe(
      "https://api.open-meteo.com/v1/forecast?latitude=51.507&longitude=-0.128" +
        "&current=temperature_2m,weather_code,precipitation,wind_speed_10m,wind_direction_10m" +
        "&wind_speed_unit=kmh&timezone=auto"
    );
  });

  it("says whether it is raining, with the wind beside it", () => {
    const wet = parseCurrentWeather({
      utc_offset_seconds: 0,
      current: {
        time: "2026-12-08T12:00",
        temperature_2m: 11.2,
        weather_code: 61,
        precipitation: 0.4,
        wind_speed_10m: 18.2,
        wind_direction_10m: 270,
      },
    });
    expect(wet).not.toBeNull();
    expect(rainSentence("London", wet!)).toBe(
      "Yes. London has light rain, 11°C."
    );
    expect(windSentence("Chicago", wet!)).toBe(
      "Chicago wind is 18 km/h from the west."
    );
    expect(windFromWords(0)).toBe("the north");
    expect(windFromWords(360)).toBe("the north");
  });

  it("says no when the sky is dry", () => {
    const dry = parseCurrentWeather({
      current: {
        time: "2026-12-08T12:00Z",
        temperature_2m: 3,
        weather_code: 0,
        precipitation: 0,
        wind_speed_10m: 5,
        wind_direction_10m: 45,
      },
    });
    expect(rainSentence("Chicago", dry!)).toBe("No. Chicago is clear, 3°C.");
    expect(dry?.timeMs).toBe(Date.parse("2026-12-08T12:00Z"));
  });

  it("returns null when the feed has no current block", () => {
    expect(parseCurrentWeather({ current: {} })).toBeNull();
    expect(parseCurrentWeather(null)).toBeNull();
  });
});

describe("place sentences", () => {
  it("says which country or ocean the station is over", () => {
    expect(issSentence("Brazil")).toBe("The space station is over Brazil.");
    expect(issSentence("the United States")).toBe(
      "The space station is over the United States."
    );
    expect(issSentence("Pacific Ocean")).toBe(
      "The space station is over the Pacific Ocean."
    );
    expect(issSentence("Red Sea")).toBe(
      "The space station is over the Red Sea."
    );
    expect(issSentence("the coast of Saudi Arabia")).toBe(
      "The space station is over the coast of Saudi Arabia."
    );
    expect(issSentence("Malacca Strait")).toBe(
      "The space station is over the Malacca Strait."
    );
    expect(issSentence("Bay of Bengal")).toBe(
      "The space station is over the Bay of Bengal."
    );
  });

  it("states both greenness readings", () => {
    expect(
      greennessSentence(
        "Amazon",
        { label: "August 2005", value: "0.72" },
        { label: "August 2025", value: "0.64" }
      )
    ).toBe("Amazon greenness was 0.72 in August 2005 and 0.64 in August 2025.");
    expect(
      greennessSentence(
        "Amazon",
        { label: "August 2005", value: null },
        { label: "August 2025", value: null }
      )
    ).toBe("No greenness reading for Amazon in August 2005 or August 2025.");
  });
});

describe("source age", () => {
  const now = Date.UTC(2026, 11, 8, 12);

  it("says when the feed was updated, not the counted window", () => {
    expect(sourceAge("USGS", now, now - 5 * 60 * 1000)).toBe(
      "USGS, updated 5 minutes ago"
    );
    expect(sourceAge("USGS", now, now - 20 * 60 * 1000)).toBe(
      "USGS, updated 20 minutes ago"
    );
    expect(sourceAge("USGS", now, now - 30 * 1000)).toBe(
      "USGS, updated just now"
    );
    expect(sourceAge("USGS", now, now - 3 * 60 * 60 * 1000)).toBe(
      "USGS, updated 3 hours ago"
    );
    expect(sourceAge("Open-Meteo", now, null)).toBe("Open-Meteo");
    expect(sourceAge("USGS", now, now - 3 * 24 * 60 * 60 * 1000)).toBe(
      "USGS, updated 3 days ago"
    );
    expect(sourceAge("Open-Meteo", now, now - 60 * 60 * 1000)).toBe(
      "Open-Meteo, updated 1 hour ago"
    );
  });
});
