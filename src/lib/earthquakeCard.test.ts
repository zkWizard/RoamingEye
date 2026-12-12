import { describe, expect, it } from "vitest";
import {
  depthPhrase,
  earthquakeCard,
  magnitudePhrase,
  nearestCityPhrase,
  usgsNearestPlace,
  whenPhrase,
} from "./earthquakeCard";
import type { Earthquake } from "./earthquakes";

const NOW = Date.UTC(2026, 11, 1, 15, 0, 0);

function quake(extra: Partial<Earthquake> = {}): Earthquake {
  return {
    lat: -4.35,
    lon: 152.26,
    depthKm: 35,
    magnitude: 5.4,
    time: NOW - 3 * 60 * 60 * 1000,
    place: "63 km SW of Kokopo, Papua New Guinea",
    ...extra,
  };
}

describe("earthquake card", () => {
  it("says what the quake is in plain words", () => {
    const card = earthquakeCard(quake(), NOW, null);
    expect(card.title).toBe("Earthquake");
    expect(card.fields).toEqual([
      { label: "Magnitude", value: "Moderate, magnitude 5.4" },
      { label: "Depth", value: "Shallow, 35 km deep" },
      { label: "When", value: "3 hours ago" },
      {
        label: "Where",
        value: "63 km southwest of Kokopo, Papua New Guinea",
      },
    ]);
  });

  it("reads a USGS distance as how far from the nearest place", () => {
    expect(usgsNearestPlace("12 km NE of Example")).toBe(
      "12 km northeast of Example"
    );
    expect(usgsNearestPlace("5.5 km W of Tehachapi, CA")).toBe(
      "5.5 km west of Tehachapi, CA"
    );
    expect(usgsNearestPlace("off the east coast of Honshu, Japan")).toBeNull();
  });

  it("uses the city list when the feed gives no distance", () => {
    const phrase = nearestCityPhrase("South of the Fiji Islands", -18, 179, [
      {
        name: "Suva",
        lat: -18.14,
        lon: 178.44,
        country: "Fiji",
      },
      {
        name: "Tokyo",
        lat: 35.69,
        lon: 139.75,
        country: "Japan",
      },
    ]);
    expect(phrase).toMatch(/^\d+(\.\d)? km from Suva, Fiji$/);
  });

  it("keeps the feed's words when no city list is loaded", () => {
    expect(nearestCityPhrase("South of the Fiji Islands", 0, 0, null)).toBe(
      "South of the Fiji Islands"
    );
    expect(nearestCityPhrase(null, 0, 0, [])).toBe("Not reported");
  });

  it("states depth and time in plain words, with no clock code", () => {
    expect(magnitudePhrase(6)).toBe("Strong, magnitude 6.0");
    expect(magnitudePhrase(7.2)).toBe("Major, magnitude 7.2");
    expect(magnitudePhrase(4.6)).toBe("Light, magnitude 4.6");
    expect(depthPhrase(0)).toBe("At the surface");
    expect(depthPhrase(12)).toBe("Shallow, 12 km deep");
    expect(depthPhrase(0.4)).toBe("Shallow, less than 1 km deep");
    expect(depthPhrase(-2)).toBe("Above the surface");
    expect(depthPhrase(1)).toBe("Shallow, 1 km deep");
    expect(depthPhrase(120)).toBe("Middle depth, 120 km deep");
    expect(depthPhrase(450)).toBe("Deep, 450 km deep");
    expect(whenPhrase(NOW - 10_000, NOW)).toBe("Just now");
    expect(whenPhrase(NOW - 60_000, NOW)).toBe("1 minute ago");
    expect(whenPhrase(NOW - 26 * 60 * 60 * 1000, NOW)).toBe("26 hours ago");
    expect(whenPhrase(NOW - 48 * 60 * 60 * 1000, NOW)).toBe("2 days ago");
    expect(whenPhrase(NOW, Number.NaN)).toBe("Time not reported");
    expect(magnitudePhrase(5.4)).not.toMatch(/UTC|T\d{2}:/);
    expect(whenPhrase(NOW - 3 * 60 * 60 * 1000, NOW)).not.toMatch(/UTC/);
  });
});
