import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildCountryIndex, type CountryIndex } from "../lib/countryIndex";
import { issPlaceAnswer, placeOver } from "./place";

const index: CountryIndex = buildCountryIndex(
  JSON.parse(
    readFileSync(
      join(__dirname, "..", "..", "public", "data", "countries.geojson"),
      "utf8"
    )
  )
);

function said(lat: number, lon: number): string {
  return placeOver(lat, lon, (la, lo) => index.lookup(la, lo));
}

describe("place under the space station", () => {
  it("names land, narrow seas, coasts, and open ocean", () => {
    expect(said(24.71, 46.68)).toBe("Saudi Arabia");
    expect(said(21.54, 39.17)).toBe("Saudi Arabia");
    expect(said(21.5, 38.9)).toBe("Red Sea");
    expect(said(20, 38.5)).toBe("Red Sea");
    expect(said(27, 34.5)).toBe("Red Sea");
    expect(said(26.5, 51.5)).toBe("Persian Gulf");
    expect(said(15, 65)).toBe("Indian Ocean");
    expect(said(-20, 80)).toBe("Indian Ocean");
    expect(said(36, 18)).toBe("Mediterranean Sea");
    expect(said(34.5, 28)).toBe("Mediterranean Sea");
    expect(said(43, 34)).toBe("Black Sea");
    expect(said(25, -90)).toBe("Gulf of Mexico");
    expect(said(0, -150)).toBe("Pacific Ocean");
    expect(said(-14.2, -51.9)).toBe("Brazil");
    expect(said(31.2, -99.3)).toBe("the United States");
    expect(said(50.2, -1)).toBe("English Channel");
  });

  it("calls water just off a shore the coast, and keeps a named sea", () => {
    const shore = (lat: number, lon: number): string | null =>
      lat >= 36 && lat <= 38 && lon >= -123 && lon <= -121
        ? "United States of America"
        : null;
    expect(placeOver(37, -122, shore)).toBe("the United States");
    expect(placeOver(37, -123.25, shore)).toBe(
      "the coast of the United States"
    );
    expect(placeOver(37, -125, shore)).toBe("Pacific Ocean");
    // Inside the Red Sea box, the sea wins over a nearby shore.
    const arabia = (lat: number, lon: number): string | null =>
      lat > 16 && lat < 32 && lon > 39.2 && lon < 55 ? "Saudi Arabia" : null;
    expect(placeOver(21.5, 38.9, arabia)).toBe("Red Sea");
    expect(placeOver(24.7, 46.7, arabia)).toBe("Saudi Arabia");
  });

  it("builds the sentence and the source from the same fix", () => {
    const now = Date.UTC(2026, 11, 8, 12);
    const overRedSea = issPlaceAnswer(
      { lat: 21.5, lon: 38.9, at: now - 5 * 60_000 },
      now,
      (lat, lon) => index.lookup(lat, lon)
    );
    expect(overRedSea.text).toBe("The space station is over the Red Sea.");
    expect(overRedSea.source).toBe("CelesTrak, updated 5 minutes ago");

    const later = issPlaceAnswer(
      { lat: -20, lon: 80, at: now },
      now,
      () => null
    );
    expect(later.text).toBe("The space station is over the Indian Ocean.");
    expect(later.source).toBe("CelesTrak, updated just now");
  });
});
