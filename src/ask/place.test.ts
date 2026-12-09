import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildCountryIndex, type CountryIndex } from "../lib/countryIndex";
import { issFollowUpdate, issPlaceAnswer, placeOver } from "./place";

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
    expect(said(-2.08, -90.02)).toBe("Pacific Ocean");
    expect(said(16.2, -100.8)).toBe("Pacific Ocean");
    expect(said(4, -80)).toBe("Pacific Ocean");
    expect(said(8.5, -84.5)).toBe("Pacific Ocean");
    expect(said(15, 88)).toBe("Bay of Bengal");
    expect(said(10, 96)).toBe("Andaman Sea");
    expect(said(2.8, 101)).toBe("Malacca Strait");
    expect(said(10, 101)).toBe("Gulf of Thailand");
    expect(said(-5, 110)).toBe("Java Sea");
    expect(said(-18, 40)).toBe("Mozambique Channel");
    expect(said(60, -86)).toBe("Hudson Bay");
    expect(said(-39.4, 146.5)).toBe("Bass Strait");
    expect(said(24.2, 119)).toBe("Taiwan Strait");
    expect(said(35.95, -5.4)).toBe("Mediterranean Sea");
    expect(said(56, 18)).toBe("Baltic Sea");
    expect(said(56, 3)).toBe("North Sea");
    expect(said(40, 135)).toBe("Sea of Japan");
    expect(said(12, 114)).toBe("South China Sea");
    expect(said(2, 0)).toBe("Atlantic Ocean");
    expect(said(58, -175)).toBe("Pacific Ocean");
    expect(said(-40, 160)).toBe("Pacific Ocean");
    expect(said(85, 10)).toBe("Arctic Ocean");
    expect(said(-65, 20)).toBe("Southern Ocean");
    expect(said(-14.2, -51.9)).toBe("Brazil");
    expect(said(31.2, -99.3)).toBe("the United States");
    expect(said(50.2, -1)).toBe("English Channel");
  });

  it("names water just off coasts around the world", () => {
    expect(said(36.7, -122.4)).toBe("the coast of the United States");
    expect(said(-33.03, -71.75)).toBe("the coast of Chile");
    expect(said(35.4, 140.2)).toBe("Japan");
    expect(said(-34.0, 151.6)).toBe("the coast of Australia");
    expect(said(-33.9, 18.4)).toBe("South Africa");
    expect(said(39.4, -9.6)).toBe("the coast of Portugal");
    expect(said(19.05, 72.85)).toBe("the coast of India");
    expect(said(-23.2, -43.4)).toBe("the coast of Brazil");
    expect(said(1.2, 103.6)).toBe("Malacca Strait");
    expect(said(-1.4, -81.2)).toBe("the coast of Ecuador");
    expect(said(31.4, -81.2)).toBe("the coast of the United States");
    expect(said(5.4, 100.2)).toBe("Malacca Strait");
    expect(said(22.4, 114.2)).toBe("China");
    expect(said(-6.7, 39.35)).toBe("the coast of Tanzania");
    expect(said(64.2, -22.5)).toBe("the coast of Iceland");
    expect(said(41.2, 29.1)).toBe("Black Sea");
    expect(said(-33.2, -72.1)).toBe("Pacific Ocean");
    expect(said(18.8, 72.5)).toBe("Indian Ocean");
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

    const pacific = issPlaceAnswer(
      { lat: -2.08, lon: -90.02, at: now },
      now,
      () => null
    );
    expect(pacific.text).toBe("The space station is over the Pacific Ocean.");
  });

  it("updates the sentence only when the followed place changes", () => {
    const now = Date.UTC(2026, 11, 8, 23, 18, 30);
    const lookup = (): string | null => null;
    const pacific = issFollowUpdate(
      null,
      { lat: -2.08, lon: -90.02, at: now },
      now,
      lookup
    );
    expect(pacific?.text).toBe("The space station is over the Pacific Ocean.");
    expect(pacific?.place).toBe("Pacific Ocean");
    const stillThere = issFollowUpdate(
      pacific?.place ?? null,
      { lat: -2.2, lon: -90.4, at: now + 20_000 },
      now + 20_000,
      lookup
    );
    expect(stillThere).toBeNull();
    const crossed = issFollowUpdate(
      "Pacific Ocean",
      { lat: -20, lon: 80, at: now + 60_000 },
      now + 60_000,
      lookup
    );
    expect(crossed?.text).toBe("The space station is over the Indian Ocean.");
    expect(crossed?.place).toBe("Indian Ocean");
    const coast = issFollowUpdate(
      "Indian Ocean",
      { lat: 21.5, lon: 38.9, at: now + 120_000 },
      now + 120_000,
      (lat, lon) => index.lookup(lat, lon)
    );
    expect(coast?.text).toBe("The space station is over the Red Sea.");
  });
});
