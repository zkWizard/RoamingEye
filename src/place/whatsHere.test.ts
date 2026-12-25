import { describe, expect, it } from "vitest";
import {
  clockAt,
  daylightLine,
  localTimeLine,
  milesFromKm,
  nearestNamedCity,
  oceanDisplayName,
  seasonWord,
  sunriseLocal,
  weatherFallback,
  whatsHereSummary,
  whatsHereTitle,
  whatsHereView,
} from "./whatsHere";

const KYOTO = {
  city: { name: "Kyoto", lat: 35.03, lon: 135.75, country: "Japan" },
  distanceKm: 3.2,
};

const HONOLULU_WEST = nearestNamedCity(21.3, -167.4, []);

describe("ocean and land naming", () => {
  it("names a nearby city on land in everyday words", () => {
    expect(
      whatsHereTitle({
        lat: 35.03,
        lon: 135.75,
        country: "Japan",
        region: "Kyoto",
        nearest: KYOTO,
      })
    ).toBe("Kyoto, Japan");
    expect(
      whatsHereTitle({
        lat: 35.2,
        lon: 135.9,
        country: "Japan",
        region: "Kyoto",
        nearest: { ...KYOTO, distanceKm: 22 },
      })
    ).toBe("Near Kyoto, Japan");
  });

  it("falls back to the region, then the country, when no city is close", () => {
    expect(
      whatsHereTitle({
        lat: 36.4,
        lon: 138.2,
        country: "Japan",
        region: "Nagano",
        nearest: {
          city: { name: "Tokyo", lat: 35.69, lon: 139.75, country: "Japan" },
          distanceKm: 210,
        },
      })
    ).toBe("Nagano, Japan");
    expect(
      whatsHereTitle({
        lat: 36.4,
        lon: 138.2,
        country: "Japan",
        region: null,
        nearest: null,
      })
    ).toBe("Japan");
    expect(
      whatsHereTitle({
        lat: 35.21,
        lon: 135.75,
        country: "Japan",
        region: "Kyoto",
        nearest: { ...KYOTO, distanceKm: 18 },
        reverseName: "京都市",
      })
    ).toBe("Near Kyoto, Japan");
  });

  it("names open water and how far it sits from a known city", () => {
    expect(oceanDisplayName(21.3, -167.4)).toBe("North Pacific Ocean");
    expect(HONOLULU_WEST?.city.name).toBe("Honolulu");
    const title = whatsHereTitle({
      lat: 21.3,
      lon: -167.4,
      country: null,
      region: null,
      nearest: HONOLULU_WEST,
    });
    expect(title).toMatch(/^North Pacific Ocean, \d+ miles west of Honolulu$/);
    expect(milesFromKm(HONOLULU_WEST!.distanceKm)).toBeGreaterThan(500);
  });

  it("keeps a narrow sea ahead of the ocean name", () => {
    expect(oceanDisplayName(35.5, 134.5)).toBe("Sea of Japan");
    expect(
      whatsHereTitle({
        lat: 25.0,
        lon: -90.0,
        country: null,
        region: null,
        nearest: nearestNamedCity(25, -90, []),
      })
    ).toMatch(/^Gulf of Mexico/);
  });
});

describe("local time and daylight copy", () => {
  it("says the hour and whether it is morning, afternoon, evening, or night", () => {
    const evening = clockAt(Date.parse("2026-12-20T10:31:00Z"), 9);
    expect(evening?.dayPart).toBe("evening");
    expect(localTimeLine(evening!)).toBe("It's 7:31 in the evening.");
    const morning = clockAt(Date.parse("2026-12-20T00:10:00Z"), 9);
    expect(localTimeLine(morning!)).toBe("It's 9:10 in the morning.");
    const night = clockAt(Date.parse("2026-12-20T14:05:00Z"), 9);
    expect(localTimeLine(night!)).toBe("It's 11:05 at night.");
  });

  it("states sunrise, sunset, and whether it is daylight", () => {
    const clock = clockAt(Date.parse("2026-12-20T03:00:00Z"), 9);
    const line = daylightLine(
      35.03,
      135.75,
      new Date("2026-12-20T03:00:00Z"),
      clock,
      "2026-12-20T06:50",
      "2026-12-20T16:45"
    );
    expect(line).toBe(
      "Daylight right now. Sun up at 6:50 am, down at 4:45 pm."
    );
    const night = clockAt(Date.parse("2026-12-20T12:00:00Z"), 9);
    expect(
      daylightLine(
        35.03,
        135.75,
        new Date("2026-12-20T12:00:00Z"),
        night,
        "2026-12-20T06:50",
        "2026-12-20T16:45"
      )
    ).toMatch(/^After sunset/);
  });

  it("falls back to season and daylight when live weather is missing", () => {
    const clock = clockAt(Date.parse("2026-12-20T10:00:00Z"), 9);
    expect(seasonWord(35, 12)).toBe("Winter");
    expect(weatherFallback(35, 12, clock)).toMatch(/Winter evening/);
    expect(
      sunriseLocal(35.03, 135.75, new Date("2026-12-20T03:00:00Z"))
    ).not.toBeNull();
  });

  it("uses An before afternoon and evening in the warm-belt fallback", () => {
    const afternoon = clockAt(Date.parse("2026-12-20T05:00:00Z"), 9);
    expect(afternoon?.dayPart).toBe("afternoon");
    expect(weatherFallback(1.3, 12, afternoon)).toBe(
      "Live weather is unavailable. An afternoon in the warm belt, with the usual tropical daylight."
    );
    const evening = clockAt(Date.parse("2026-12-20T10:00:00Z"), 9);
    expect(weatherFallback(1.3, 12, evening)).toMatch(
      /^Live weather is unavailable\. An evening/
    );
    const morning = clockAt(Date.parse("2026-12-20T00:10:00Z"), 9);
    expect(weatherFallback(1.3, 12, morning)).toMatch(
      /^Live weather is unavailable\. A morning/
    );
  });
});

describe("summary and card rendering", () => {
  it("writes a warm one-line summary for land and for open ocean", () => {
    expect(
      whatsHereSummary({
        title: "Kyoto, Japan",
        onLand: true,
        nearestKm: 3,
        dayPart: "evening",
        tempC: 24,
        month: 12,
        lat: 35,
      })
    ).toBe("Warm evening in Kyoto.");
    expect(
      whatsHereSummary({
        title: "North Pacific Ocean, 620 miles west of Honolulu",
        onLand: false,
        nearestKm: 1000,
        dayPart: "afternoon",
        tempC: 22,
        month: 12,
        lat: 21,
      })
    ).toBe("Open ocean, far from land.");
  });

  it("renders the card lines a person sees, with coordinates last", () => {
    const view = whatsHereView({
      title: "Near Kyoto, Japan",
      summary: "Warm evening in Kyoto.",
      time: "It's 7:31 in the evening.",
      weather: "Right now, 18°C and clear.",
      sun: "Daylight right now. Sun up at 6:50 am, down at 4:45 pm.",
      lat: 35.03,
      lon: 135.75,
    });
    expect(view.kicker).toBe("What's here?");
    expect(view.title).toBe("Near Kyoto, Japan");
    expect(view.summary).toBe("Warm evening in Kyoto.");
    expect(view.time).toContain("evening");
    expect(view.weather).toContain("18°C");
    expect(view.sun).toContain("Sun up");
    expect(view.coords).toBe("35.03°N, 135.75°E");
    expect(view.zoomLabel).toBe("Look closer");
    expect(view.compareLabel).toBe("Compare over time");
    expect(view.historyLabel).toBe("See history chart");
    expect(view.title.startsWith("35")).toBe(false);
  });
});
