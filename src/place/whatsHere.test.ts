import { describe, expect, it } from "vitest";
import {
  clockAt,
  daylightLine,
  iceTitle,
  localTimeLine,
  milesFromKm,
  nearestNamedCity,
  oceanDisplayName,
  rangeAt,
  seasonWord,
  sunriseLocal,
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

  it("names open water without crowding the distance into the title", () => {
    expect(oceanDisplayName(21.3, -167.4)).toBe("North Pacific Ocean");
    expect(HONOLULU_WEST?.city.name).toBe("Honolulu");
    const title = whatsHereTitle({
      lat: 21.3,
      lon: -167.4,
      country: null,
      region: null,
      nearest: HONOLULU_WEST,
    });
    expect(title).toBe("North Pacific Ocean");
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
    ).toBe("Gulf of Mexico");
  });

  it("calls the water east of Tokyo the Pacific, not the Sea of Japan", () => {
    expect(oceanDisplayName(35.86, 141.08)).toBe("North Pacific Ocean");
  });

  it("names ice and a mountain range in plain words", () => {
    expect(iceTitle("Greenland", 72.1, 400)).toBe("Ice in Greenland");
    expect(
      whatsHereTitle({
        lat: 72.1,
        lon: -40,
        country: "Greenland",
        region: "Kalaallit Nunaat",
        nearest: null,
        reverseName: "Kalaallit Nunaat",
      })
    ).toBe("Ice in Greenland");
    expect(rangeAt(46.2, 7.75, 2800)).toBe("the Alps");
    expect(rangeAt(46.2, 7.75, null)).toBeNull();
    expect(rangeAt(45.46, 9.19, 131)).toBeNull();
    expect(rangeAt(48.14, 11.58, 521)).toBeNull();
    expect(rangeAt(47.61, -122.33, 79)).toBeNull();
    expect(rangeAt(40.76, -111.89, 1315)).toBeNull();
    expect(rangeAt(-3.75, -73.25, 93)).toBeNull();
    expect(
      whatsHereTitle({
        lat: 46.2,
        lon: 7.75,
        country: "Switzerland",
        region: "Valais",
        nearest: {
          city: { name: "Bern", lat: 46.95, lon: 7.45, country: "Switzerland" },
          distanceKm: 86,
        },
        reverseName: "Ergisch",
        elevationM: 2800,
      })
    ).toBe("The Alps, Switzerland");
    expect(
      whatsHereTitle({
        lat: 46.95,
        lon: 7.45,
        country: "Switzerland",
        region: "Bern",
        nearest: {
          city: { name: "Bern", lat: 46.95, lon: 7.45, country: "Switzerland" },
          distanceKm: 2,
        },
        elevationM: 540,
      })
    ).toBe("Bern, Switzerland");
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

  it("says the sun stays down on a polar night instead of midnight times", () => {
    expect(
      daylightLine(
        72.1,
        -40,
        new Date("2026-12-20T16:00:00Z"),
        clockAt(Date.parse("2026-12-20T16:00:00Z"), -2),
        "2026-12-20T00:00",
        "2026-12-20T00:00"
      )
    ).toBe("The sun stays down here today.");
  });

  it("falls back to the season when live weather is missing", () => {
    expect(seasonWord(35, 12)).toBe("Winter");
    expect(
      sunriseLocal(35.03, 135.75, new Date("2026-12-20T03:00:00Z"))
    ).not.toBeNull();
  });
});

describe("summary and card rendering", () => {
  it("writes a warm one-line summary for land and for open ocean", () => {
    expect(
      whatsHereSummary({
        title: "Kyoto, Japan",
        onLand: true,
        landKnown: true,
        nearestKm: 3,
        dayPart: "evening",
        tempC: 24,
        month: 12,
        lat: 35,
        lon: 135.75,
      })
    ).toBe("Warm evening in Kyoto.");
    expect(
      whatsHereSummary({
        title: "North Pacific Ocean",
        onLand: false,
        landKnown: true,
        nearestKm: 1000,
        nearestName: "Honolulu",
        nearestLat: 21.3069,
        nearestLon: -157.8583,
        dayPart: "afternoon",
        tempC: 22,
        month: 12,
        lat: 21.3,
        lon: -167.4,
      })
    ).toMatch(/Open water, about \d+ miles west of Honolulu/);
  });

  it("does not call a spot open ocean before the land check finishes", () => {
    expect(
      whatsHereSummary({
        title: "Finding this place",
        onLand: false,
        landKnown: false,
        nearestKm: null,
        dayPart: "night",
        tempC: null,
        month: 12,
        lat: 35.7,
        lon: 139.7,
      })
    ).toBe("Winter night here.");
  });

  it("keeps a city summary on the city, even in the mountains", () => {
    expect(
      whatsHereSummary({
        title: "Near Bern, Switzerland",
        onLand: true,
        landKnown: true,
        nearestKm: 20,
        dayPart: "evening",
        tempC: null,
        month: 12,
        lat: 46.7,
        lon: 7.5,
        elevationM: 1800,
      })
    ).toBe("Winter evening in Bern. About 5,900 ft up.");
  });

  it("says the United States with the article people expect", () => {
    expect(
      whatsHereSummary({
        title: "United States",
        onLand: true,
        landKnown: true,
        nearestKm: 400,
        dayPart: "morning",
        tempC: null,
        month: 12,
        lat: 41.8,
        lon: -93.6,
      })
    ).toBe("Winter morning in the United States.");
  });

  it("renders the card lines a person sees, with coordinates last", () => {
    const view = whatsHereView({
      title: "Near Kyoto, Japan",
      summary: "Warm evening in Kyoto.",
      time: "It's 7:31 in the evening.",
      weather: "Clear, 18°C (64°F)",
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
