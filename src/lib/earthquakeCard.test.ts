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
      { label: "Magnitude", value: "5.4" },
      { label: "Depth", value: "35 km underground" },
      { label: "When", value: "3 hours ago, Dec 1, 12:00 pm UTC" },
      {
        label: "Nearest city",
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

  it("states depth and time without a magnitude code", () => {
    expect(magnitudePhrase(6)).toBe("6.0");
    expect(depthPhrase(0)).toBe("At the surface");
    expect(depthPhrase(0.4)).toBe("Less than 1 km underground");
    expect(depthPhrase(-2)).toBe("Above the surface");
    expect(depthPhrase(1)).toBe("1 km underground");
    expect(whenPhrase(NOW - 10_000, NOW)).toMatch(/^Just now/);
    expect(whenPhrase(NOW - 60_000, NOW)).toBe(
      "1 minute ago, Dec 1, 2:59 pm UTC"
    );
    expect(whenPhrase(NOW - 26 * 60 * 60 * 1000, NOW)).toMatch(/^26 hours ago/);
    expect(whenPhrase(NOW - 48 * 60 * 60 * 1000, NOW)).toMatch(/^2 days ago/);
  });
});
