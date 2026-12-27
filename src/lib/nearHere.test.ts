import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  candidatesFromBundles,
  cityUnderView,
  distanceWords,
  listNearHere,
  cityNearRadiusKm,
  cityZoomAltitude,
  nearHereAsChip,
  nearHereListRadiusKm,
  nearHereRadiusFor,
  nearHereRadiusKm,
  openMeteoPlaceUrl,
  fitNearHereRows,
  nearHereYieldsOnPhone,
  parsePlaceWeather,
  placeWeatherUpdatedAt,
  plainPlaceClock,
  shouldOfferNearHere,
  weatherPhrase,
  type NearCandidate,
} from "./nearHere";

const tokyo: NearCandidate = {
  id: "city:Tokyo:35.680:139.690",
  kind: "city",
  title: "Tokyo",
  detail: "Japan",
  lat: 35.68,
  lon: 139.69,
};

describe("near here offer", () => {
  it("stays out of the welcome flow even when a place is tapped", () => {
    expect(
      shouldOfferNearHere({ welcome: true, altitudeM: 20_000, tapped: true })
    ).toBe(false);
    expect(
      shouldOfferNearHere({
        welcome: true,
        altitudeM: 2_000_000,
        tapped: false,
      })
    ).toBe(false);
  });

  it("uses the view centre only once the camera has come in", () => {
    expect(
      shouldOfferNearHere({
        welcome: false,
        altitudeM: 8_000_000,
        tapped: false,
      })
    ).toBe(false);
    expect(
      shouldOfferNearHere({ welcome: false, altitudeM: 500_000, tapped: false })
    ).toBe(true);
    expect(
      shouldOfferNearHere({
        welcome: false,
        altitudeM: 8_000_000,
        tapped: true,
      })
    ).toBe(true);
  });
});

describe("near here radius", () => {
  it("stays between a city and a region", () => {
    expect(nearHereRadiusKm(1_800)).toBe(80);
    expect(nearHereRadiusKm(500_000)).toBeGreaterThan(80);
    expect(nearHereRadiusKm(500_000)).toBeLessThan(800);
    expect(nearHereRadiusKm(5_000_000)).toBe(800);
  });

  it("is null for the whole Earth until something is tapped", () => {
    expect(nearHereRadiusFor(8_000_000, false)).toBeNull();
    expect(nearHereRadiusFor(8_000_000, true)).toBe(400);
    expect(nearHereRadiusFor(1_800, true)).toBe(80);
  });

  it("keeps a city photo inside the ground on screen", () => {
    expect(cityZoomAltitude(26_000)).toBe(true);
    expect(cityZoomAltitude(80_000)).toBe(false);
    expect(cityNearRadiusKm(26_000)).toBeGreaterThanOrEqual(6);
    expect(cityNearRadiusKm(26_000)).toBeLessThan(32);
    expect(cityNearRadiusKm(1_800)).toBe(6);
    expect(cityNearRadiusKm(40_000)).toBeLessThanOrEqual(18);
    expect(nearHereRadiusKm(26_000)).toBe(80);
  });

  it("uses the city limit on a laptop city photo and the wide limit from orbit", () => {
    const city = nearHereListRadiusKm(26_000, false);
    expect(city).toBe(cityNearRadiusKm(26_000));
    expect(city).toBeLessThanOrEqual(18);
    expect(nearHereListRadiusKm(26_000, true)).toBe(city);
    expect(nearHereListRadiusKm(500_000, false)).toBe(
      nearHereRadiusKm(500_000)
    );
    expect(nearHereListRadiusKm(8_000_000, false)).toBeNull();
    expect(nearHereListRadiusKm(8_000_000, true)).toBe(400);
  });

  it("keeps Near here a chip during a close-up, and a card on a wide window", () => {
    expect(
      nearHereAsChip({
        compactPhone: true,
        altitudeM: 400_000,
        studyCloseUp: true,
      })
    ).toBe(true);
    expect(
      nearHereAsChip({
        compactPhone: true,
        altitudeM: 20_000,
        studyCloseUp: false,
      })
    ).toBe(true);
    expect(
      nearHereAsChip({
        compactPhone: true,
        altitudeM: 400_000,
        studyCloseUp: false,
      })
    ).toBe(false);
    expect(
      nearHereAsChip({
        compactPhone: true,
        altitudeM: 1_780_000,
        studyCloseUp: false,
        storyOpen: true,
      })
    ).toBe(true);
    expect(
      nearHereAsChip({
        compactPhone: false,
        altitudeM: 1_780_000,
        studyCloseUp: false,
        storyOpen: true,
      })
    ).toBe(false);
    expect(
      nearHereAsChip({
        compactPhone: false,
        altitudeM: 20_000,
        studyCloseUp: true,
      })
    ).toBe(true);
    expect(
      nearHereAsChip({
        compactPhone: false,
        altitudeM: 20_000,
        studyCloseUp: false,
      })
    ).toBe(false);
  });
});

describe("distance words", () => {
  it("speaks the distance without a coordinate", () => {
    expect(distanceWords(0.2)).toBe("Right here");
    expect(distanceWords(3)).toBe("3 km away");
    expect(distanceWords(28)).toBe("Nearby, about 28 km");
    expect(distanceWords(120)).toBe("In the area, about 120 km");
    expect(distanceWords(450)).toBe("In the region, about 450 km");
    expect(distanceWords(1200)).toBe("Farther off, about 1200 km");
  });
});

describe("list near here", () => {
  const focus = {
    lat: 35.68,
    lon: 139.69,
    id: tokyo.id,
    title: "Tokyo",
    kind: "city" as const,
  };

  it("leaves out the place itself and anything past the radius", () => {
    const items = listNearHere(focus, 200, [
      tokyo,
      {
        ...tokyo,
        id: "city:Yokohama:35.450:139.640",
        title: "Yokohama",
        lat: 35.45,
        lon: 139.64,
      },
      {
        id: "city:Sapporo:43.060:141.350",
        kind: "city",
        title: "Sapporo",
        detail: "Japan",
        lat: 43.06,
        lon: 141.35,
      },
    ]);
    expect(items.map((item) => item.title)).toEqual(["Yokohama"]);
    expect(items[0]?.distanceWords).toMatch(/km/);
  });

  it("keeps a few of each kind and the closest first", () => {
    const cities = Array.from({ length: 6 }, (_, index) => ({
      id: `city:C${index}:35.000:139.000`,
      kind: "city" as const,
      title: `City ${index}`,
      detail: "Japan",
      lat: 35 + index * 0.2,
      lon: 139,
    }));
    const quakes = Array.from({ length: 5 }, (_, index) => ({
      id: `quake:${index}`,
      kind: "quake" as const,
      title: `Magnitude ${5 + index}`,
      detail: "Past 30 days",
      lat: 35.1 + index * 0.3,
      lon: 139.1,
    }));
    const items = listNearHere({ lat: 35, lon: 139, title: "Here" }, 800, [
      ...cities,
      ...quakes,
    ]);
    expect(items.filter((item) => item.kind === "city")).toHaveLength(4);
    expect(items.filter((item) => item.kind === "quake")).toHaveLength(3);
    expect(items.length).toBeLessThanOrEqual(8);
    const distances = items.map((item) => item.distanceKm);
    expect([...distances].sort((a, b) => a - b)).toEqual(distances);
  });

  it("measures across the date line the short way", () => {
    const items = listNearHere({ lat: 0, lon: 179.9, title: "Here" }, 100, [
      {
        id: "city:Line:0.000:-179.900",
        kind: "city",
        title: "Line",
        detail: "City",
        lat: 0,
        lon: -179.9,
      },
    ]);
    expect(items).toHaveLength(1);
    expect(items[0]?.distanceKm).toBeLessThan(50);
  });

  it("keeps the named fire and drops the hot spot on top of it", () => {
    const items = listNearHere({ lat: 34, lon: -118, title: "Here" }, 200, [
      {
        id: "fire-line:ca-1",
        kind: "fire",
        title: "Canyon fire",
        detail: "Active fire",
        lat: 34.2,
        lon: -118.2,
      },
      {
        id: "fire-hot:pixel",
        kind: "fire",
        title: "Hot spot",
        detail: "Satellite heat",
        lat: 34.21,
        lon: -118.2,
      },
      {
        id: "fire-hot:other",
        kind: "fire",
        title: "Hot spot",
        detail: "Satellite heat",
        lat: 34.8,
        lon: -118.5,
      },
    ]);
    expect(items.map((item) => item.id)).toEqual([
      "fire-line:ca-1",
      "fire-hot:other",
    ]);
  });

  it("still answers when a fire day has tens of thousands of hot spots", () => {
    const candidates = [
      {
        id: "fire-line:ca-1",
        kind: "fire" as const,
        title: "Canyon fire",
        detail: "Active fire",
        lat: 34.2,
        lon: -118.2,
      },
    ];
    for (let i = 0; i < 20_000; i++) {
      candidates.push({
        id: `fire-hot:${i}`,
        kind: "fire",
        title: "Hot spot",
        detail: "Seen from space",
        lat: -40 + (i % 80),
        lon: -170 + (i % 160),
      });
    }
    const started = Date.now();
    const items = listNearHere({ lat: 34, lon: -118, title: "Here" }, 200, [
      ...candidates,
      {
        id: "fire-hot:near",
        kind: "fire",
        title: "Hot spot",
        detail: "Seen from space",
        lat: 34.21,
        lon: -118.2,
      },
    ]);
    expect(Date.now() - started).toBeLessThan(500);
    expect(items.map((item) => item.id)).toEqual(["fire-line:ca-1"]);
  });
});

describe("city under the view", () => {
  it("names a city the camera is sitting on", () => {
    expect(cityUnderView(35.68, 139.69, [tokyo])?.title).toBe("Tokyo");
    expect(cityUnderView(0, 0, [tokyo])).toBeNull();
  });
});

describe("place weather", () => {
  it("builds a keyless Open-Meteo URL", () => {
    expect(openMeteoPlaceUrl(35.6812, 139.6917)).toBe(
      "https://api.open-meteo.com/v1/forecast?latitude=35.681&longitude=139.692&current=temperature_2m,weather_code&timezone=auto"
    );
  });

  it("reads temperature, sky, and the local offset", () => {
    expect(
      parsePlaceWeather({
        utc_offset_seconds: 32400,
        current: { temperature_2m: 18.4, weather_code: 2 },
      })
    ).toEqual({
      temperatureC: 18.4,
      code: 2,
      offsetHours: 9,
      phrase: "18°C and partly cloudy",
      updatedAt: null,
    });
    expect(placeWeatherUpdatedAt("2026-12-02T08:00", 9 * 3600)).toBe(
      Date.parse("2026-12-01T23:00:00Z")
    );
    expect(placeWeatherUpdatedAt("2026-12-02T08:00:00Z", 9 * 3600)).toBe(
      Date.parse("2026-12-02T08:00:00Z")
    );
    expect(weatherPhrase(3.2, 71)).toBe("3°C and light snow");
    expect(parsePlaceWeather({ current: {} })).toBeNull();
    expect(parsePlaceWeather(null)).toBeNull();
  });
});

describe("bundles already loaded", () => {
  it("keeps usable records and drops the rest", () => {
    const rows = candidatesFromBundles([
      {
        quakes: [
          {
            lat: 35.4,
            lon: 139.2,
            magnitude: 5.24,
            sourceRecord: { id: "us1000" },
          },
          { lat: 99, lon: 10, magnitude: 6 },
        ],
      },
      {
        volcanoes: [
          { name: "Fuji", lat: 35.36, lon: 138.73, type: "Stratovolcano" },
        ],
        cities: [{ name: "Tokyo", lat: 35.68, lon: 139.69, country: "Japan" }],
      },
      {
        storms: [
          { id: "al09", name: "Lee", lat: 22, lon: -60, classification: "HU" },
        ],
        detections: [{ id: "h1", lat: 34, lon: -118 }],
        perimeters: [
          { id: "p1", name: "Canyon", lat: 34.2, lon: -118.1, acres: 1200 },
        ],
      },
      null,
      { quakes: "nope" },
    ]);
    expect(rows.map((row) => row.title)).toEqual([
      "Magnitude 5.2",
      "Fuji",
      "Tokyo",
      "Canyon",
      "Hot spot",
      "Lee",
    ]);
    expect(rows.find((row) => row.title === "Fuji")?.detail).toBe("Steep cone");
    expect(rows.find((row) => row.title === "Magnitude 5.2")?.detail).toBe(
      "In the last 30 days"
    );
    expect(rows.find((row) => row.title === "Hot spot")?.detail).toBe(
      "Seen from space"
    );
    expect(rows.find((row) => row.title === "Lee")?.detail).toBe("Hurricane");
    expect(rows.find((row) => row.title === "Canyon")?.detail).toBe(
      "1,200 acres"
    );
  });

  it("names volcano shapes the way the detail card does", () => {
    const rows = candidatesFromBundles([
      {
        volcanoes: [
          { name: "Fuji", lat: 35.36, lon: 138.73, type: "Stratovolcano" },
          { name: "Hakone", lat: 35.2, lon: 139, type: "Complex" },
          { name: "Nikko", lat: 36.8, lon: 139.4, type: "Shield" },
          { name: "Aso", lat: 32.88, lon: 131.1, type: "Volcanic field" },
          { name: "Mystery", lat: 34, lon: 139, type: null },
        ],
      },
    ]);
    expect(rows.map((row) => [row.title, row.detail])).toEqual([
      ["Fuji", "Steep cone"],
      ["Hakone", "Mixed shape"],
      ["Nikko", "Broad gentle cone"],
      ["Aso", "Field of vents"],
      ["Mystery", "Shape not recorded"],
    ]);
  });
});

describe("plain local clock", () => {
  const noon = Date.parse("2026-06-01T12:00:00Z");

  it("says the part of the day and the shift, without a UTC code", () => {
    expect(plainPlaceClock(noon, 9)).toBe(
      "Local time is 9:00 at night, 9 hours ahead."
    );
    expect(plainPlaceClock(noon, -5)).toBe(
      "Local time is 7:00 in the morning, 5 hours behind."
    );
    expect(plainPlaceClock(noon, 0)).toBe("Local time is noon.");
    expect(plainPlaceClock(noon, 5.5)).toBe(
      "Local time is 5:30 in the evening, 5 and a half hours ahead."
    );
    expect(plainPlaceClock(noon, 0.5)).toBe(
      "Local time is 12:30 in the afternoon, half an hour ahead."
    );
    expect(plainPlaceClock(noon, -1)).toBe(
      "Local time is 11:00 in the morning, 1 hour behind."
    );
    expect(plainPlaceClock(Number.NaN, 1)).toBe("Local time is not available");
  });
});

describe("desktop list height", () => {
  it("stops on the third row when more rows would be sliced", () => {
    const fit = fitNearHereRows({
      rowBottoms: [201, 283, 365, 447, 529],
      contentHeight: 561,
      cap: 652,
    });
    expect(fit.height).toBe(365);
    expect(fit.height).toBeLessThan(447);
    expect(fit.fade).toBe(true);
  });

  it("keeps the credit when three rows are the whole list", () => {
    const fit = fitNearHereRows({
      rowBottoms: [201, 283, 365],
      contentHeight: 400,
      cap: 652,
    });
    expect(fit.height).toBe(400);
    expect(fit.fade).toBe(false);
  });

  it("snaps to the last whole row when the dock is close", () => {
    const fit = fitNearHereRows({
      rowBottoms: [201, 283, 365, 447],
      contentHeight: 480,
      cap: 300,
    });
    expect(fit.height).toBe(283);
    expect(fit.fade).toBe(true);
  });

  it("fades the card edge only while more rows sit below", () => {
    const css = readFileSync(new URL("../style.css", import.meta.url), "utf8");
    expect(css).toMatch(
      /\.near-here\.is-more \{[^}]*mask-image: linear-gradient\(/
    );
  });

  it("uses the full card when nothing is listed yet", () => {
    const fit = fitNearHereRows({
      rowBottoms: [],
      contentHeight: 80,
      cap: 200,
    });
    expect(fit.height).toBe(80);
    expect(fit.fade).toBe(false);
  });
});

describe("phone card stacking", () => {
  it("yields the list when a feature card is open on a narrow screen", () => {
    expect(nearHereYieldsOnPhone({ narrow: true, featureOpen: true })).toBe(
      true
    );
    expect(nearHereYieldsOnPhone({ narrow: true, featureOpen: false })).toBe(
      false
    );
    expect(nearHereYieldsOnPhone({ narrow: false, featureOpen: true })).toBe(
      false
    );
    expect(
      nearHereYieldsOnPhone({
        narrow: true,
        featureOpen: true,
        chip: true,
      })
    ).toBe(false);
  });
});
