import { afterEach, describe, expect, it } from "vitest";
import {
  clearWhatsHereCaches,
  loadWhatsHere,
  parseReverseName,
  parseSpotWeather,
  reverseUrl,
  whatsHereWeatherUrl,
} from "./whatsHereLoad";

afterEach(() => {
  clearWhatsHereCaches();
});

function hostIs(url: string, host: string): boolean {
  try {
    return new URL(url).hostname === host;
  } catch {
    return false;
  }
}

describe("loadWhatsHere", () => {
  it("paints instant lines before the slow sources answer", async () => {
    const titles: string[] = [];
    const summaries: string[] = [];
    const view = await loadWhatsHere(
      { lat: 35.03, lon: 135.75 },
      {
        signal: new AbortController().signal,
        now: Date.parse("2026-12-20T10:31:00Z"),
        async fetchJson(url) {
          if (url.includes("cities.json")) {
            return [
              {
                name: "Kyoto",
                lat: 35.0319,
                lon: 135.7481,
                country: "Japan",
              },
            ];
          }
          if (hostIs(url, "api.open-meteo.com")) {
            return {
              utc_offset_seconds: 32400,
              elevation: 50,
              current: {
                temperature_2m: 18,
                weather_code: 0,
                wind_speed_10m: 4,
              },
              daily: {
                sunrise: ["2026-12-20T06:50"],
                sunset: ["2026-12-20T16:45"],
              },
            };
          }
          if (hostIs(url, "nominatim.openstreetmap.org")) {
            return { address: { city: "Kyoto", country: "Japan" } };
          }
          throw new Error(`unexpected ${url}`);
        },
        lookupCountry: async () => "Japan",
        lookupRegion: async () => "Kyoto",
        onUpdate(next) {
          titles.push(next.title);
          summaries.push(next.summary);
        },
      }
    );
    expect(titles[0]).toBe("Finding this place");
    expect(summaries[0]).toBe("Winter evening here.");
    expect(summaries[0]).not.toMatch(/ocean/i);
    expect(view.time).toContain("evening");
    expect(view.weather).toMatch(/18°C/);
    expect(view.weather).toMatch(/64°F/);
    expect(view.sun).toMatch(/Sun up/);
    expect(view.coords).toContain("°");
    expect(view.historyLabel).toBe("See history chart");
    expect(view.title).toMatch(/Kyoto/);
  });

  it("names the region without waiting for the reverse lookup", async () => {
    let releaseReverse: (() => void) | undefined;
    const reverseGate = new Promise<void>((resolve) => {
      releaseReverse = resolve;
    });
    const titles: string[] = [];
    const pending = loadWhatsHere(
      { lat: 41.79, lon: -93.6 },
      {
        signal: new AbortController().signal,
        now: Date.parse("2026-12-20T17:00:00Z"),
        async fetchJson(url) {
          if (url.includes("cities.json")) return [];
          if (hostIs(url, "api.open-meteo.com")) {
            return {
              utc_offset_seconds: -21600,
              current: { temperature_2m: -3, weather_code: 45 },
              daily: {
                sunrise: ["2026-12-20T07:40"],
                sunset: ["2026-12-20T16:50"],
              },
            };
          }
          if (hostIs(url, "nominatim.openstreetmap.org")) {
            await reverseGate;
            return { address: { town: "Ankeny" } };
          }
          throw new Error(`unexpected ${url}`);
        },
        lookupCountry: async () => "United States of America",
        lookupRegion: async () => "Iowa",
        onUpdate(next) {
          titles.push(next.title);
        },
      }
    );
    await expect
      .poll(() => titles.includes("Iowa, United States"), { timeout: 1000 })
      .toBe(true);
    releaseReverse?.();
    const view = await pending;
    expect(view.title).toBe("Ankeny, United States");
  });

  it("does not paint after the tap is cancelled", async () => {
    const controller = new AbortController();
    const titles: string[] = [];
    const pending = loadWhatsHere(
      { lat: 35.03, lon: 135.75 },
      {
        signal: controller.signal,
        now: Date.parse("2026-12-20T10:31:00Z"),
        async fetchJson(url) {
          if (url.includes("cities.json")) {
            controller.abort();
            return [];
          }
          throw new Error(`unexpected ${url}`);
        },
        lookupCountry: async () => "Japan",
        lookupRegion: async () => null,
        onUpdate(next) {
          titles.push(next.title);
        },
      }
    );
    await pending;
    expect(titles).toEqual(["Finding this place"]);
  });

  it("shows a season line when live weather does not arrive", async () => {
    const view = await loadWhatsHere(
      { lat: 15, lon: -150 },
      {
        signal: new AbortController().signal,
        now: Date.parse("2026-12-20T18:00:00Z"),
        async fetchJson(url) {
          if (url.includes("cities.json")) return [];
          if (hostIs(url, "api.open-meteo.com")) {
            throw new Error("weather unavailable");
          }
          throw new Error(`unexpected ${url}`);
        },
        lookupCountry: async () => null,
      }
    );
    expect(view.weather).toBe("A warm morning here.");
    expect(view.title).toBe("North Pacific Ocean");
  });

  it("reads a reverse place name and builds the reverse url", () => {
    expect(parseReverseName({ address: { town: "Uji" } })).toBe("Uji");
    expect(reverseUrl(35.03, 135.75)).toContain("nominatim.openstreetmap.org");
    expect(new URL(reverseUrl(35.03, 135.75)).hostname).toBe(
      "nominatim.openstreetmap.org"
    );
    expect(whatsHereWeatherUrl(35.03, 135.75)).toContain("wind_speed_10m");
    expect(
      parseSpotWeather({
        elevation: 2100,
        current: { temperature_2m: -10, weather_code: 73, wind_speed_10m: 12 },
      })?.line
    ).toBe("Snow, -10°C (14°F)");
  });
});
