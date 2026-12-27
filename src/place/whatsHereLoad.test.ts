import { afterEach, describe, expect, it } from "vitest";
import { clearLivePlaceWeatherCache } from "../lib/placeWeather";
import { loadWhatsHere, parseReverseName, reverseUrl } from "./whatsHereLoad";

afterEach(() => {
  clearLivePlaceWeatherCache();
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
              current: { temperature_2m: 18, weather_code: 0 },
              daily: {
                temperature_2m_max: [20],
                temperature_2m_min: [8],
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
        },
      }
    );
    expect(titles[0]).toBe("This spot");
    expect(view.time).toContain("evening");
    expect(view.weather).toMatch(/18°C/);
    expect(view.sun).toMatch(/Sun up/);
    expect(view.coords).toContain("°");
    expect(view.historyLabel).toBe("See history chart");
    expect(view.title).toMatch(/Kyoto/);
  });

  it("reads a reverse place name and builds the reverse url", () => {
    expect(parseReverseName({ address: { town: "Uji" } })).toBe("Uji");
    expect(reverseUrl(35.03, 135.75)).toContain("nominatim.openstreetmap.org");
    expect(new URL(reverseUrl(35.03, 135.75)).hostname).toBe(
      "nominatim.openstreetmap.org"
    );
  });
});
