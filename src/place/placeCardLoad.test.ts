import { afterEach, describe, expect, it } from "vitest";
import { clearLivePlaceWeatherCache } from "../lib/placeWeather";
import { loadPlaceBrief } from "./placeCardLoad";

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

describe("loadPlaceBrief", () => {
  it("shows the name first and fills the sky without waiting on a failed photo", async () => {
    const updates: string[] = [];
    const brief = await loadPlaceBrief(
      { name: "Paris", lat: 48.86, lon: 2.35 },
      {
        signal: new AbortController().signal,
        now: Date.parse("2026-12-16T15:00:00Z"),
        async fetchJson(url) {
          if (hostIs(url, "api.open-meteo.com")) {
            return {
              utc_offset_seconds: 3600,
              current: {
                temperature_2m: 8,
                weather_code: 1,
                wind_speed_10m: 12,
                apparent_temperature: 6,
                is_day: 1,
              },
              daily: {
                temperature_2m_max: [12],
                temperature_2m_min: [5],
                sunrise: ["2026-12-16T08:40"],
                sunset: ["2026-12-16T16:55"],
              },
            };
          }
          if (url.includes("page/summary")) {
            return {
              title: "Paris",
              description: "Capital of France",
              type: "standard",
              wikibase_item: "Q90",
              coordinates: { lat: 48.86, lon: 2.35 },
            };
          }
          if (hostIs(url, "www.wikidata.org")) {
            return {
              entities: {
                Q90: {
                  claims: {
                    P1082: [
                      {
                        rank: "preferred",
                        mainsnak: {
                          datavalue: { value: { amount: "+2103778" } },
                        },
                      },
                    ],
                    P17: [
                      { mainsnak: { datavalue: { value: { id: "Q142" } } } },
                    ],
                  },
                },
                Q142: { labels: { en: { value: "France" } } },
              },
            };
          }
          if (hostIs(url, "earthquake.usgs.gov")) {
            return { features: [] };
          }
          if (url.includes("eonet")) return { events: [] };
          if (url.includes("arcgis")) return { features: [] };
          throw new Error(`unexpected ${url}`);
        },
        onUpdate(next) {
          updates.push(
            [next.weather ?? "", next.description ?? "", next.facts ?? ""].join(
              "|"
            )
          );
        },
      }
    );
    expect(brief.weather).toBe("Mostly clear, 8°C (46°F), wind 12 km/h");
    expect(brief.description).toBe("Capital of France.");
    expect(brief.facts).toBe("France, about 2.1 million people.");
    expect(brief.nearbyReady).toBe(true);
    expect(brief.sun).toMatch(/Sun up at 8:40 am/);
    expect(updates.some((line) => line.startsWith("Mostly clear"))).toBe(true);
    expect(JSON.stringify(brief)).not.toContain("\u2014");
  });

  it("keeps a plain weather fallback when the live sky does not answer", async () => {
    const brief = await loadPlaceBrief(
      { name: "Paris", lat: 48.86, lon: 2.35 },
      {
        signal: new AbortController().signal,
        now: Date.parse("2026-12-16T15:00:00Z"),
        async fetchJson(url) {
          if (hostIs(url, "api.open-meteo.com")) {
            throw new Error("offline");
          }
          if (
            url.includes("page/summary") ||
            url.includes("geosearch") ||
            url.includes("list=search")
          ) {
            throw new Error("offline");
          }
          if (hostIs(url, "earthquake.usgs.gov")) return { features: [] };
          if (url.includes("eonet")) return { events: [] };
          if (url.includes("arcgis")) return { features: [] };
          throw new Error(`unexpected ${url}`);
        },
      }
    );
    expect(brief.localTime).toMatch(/^Local time is /);
    expect(brief.weather).toBeNull();
    expect(brief.description).toBe("A closer look at Paris.");
  });

  it("uses the city article when the first Wikipedia page is a disambiguation", async () => {
    const brief = await loadPlaceBrief(
      { name: "Austin", lat: 30.27, lon: -97.74 },
      {
        signal: new AbortController().signal,
        now: Date.parse("2026-12-16T20:00:00Z"),
        async fetchJson(url) {
          if (hostIs(url, "api.open-meteo.com")) {
            throw new Error("offline");
          }
          if (url.includes("page/summary/Austin%2C_Texas")) {
            return {
              title: "Austin, Texas",
              description: "Capital city of Texas, United States",
              type: "standard",
              coordinates: { lat: 30.27, lon: -97.74 },
            };
          }
          if (url.includes("page/summary/Austin")) {
            return {
              title: "Austin",
              type: "disambiguation",
              extract: "Austin may refer to:",
            };
          }
          if (url.includes("list=search")) {
            return {
              query: {
                search: [
                  { title: "Austin" },
                  { title: "Austin, Texas" },
                  { title: "Austin Powers" },
                ],
              },
            };
          }
          if (url.includes("geosearch")) {
            return {
              query: {
                geosearch: [{ title: "Henry Hirshfeld House and Cottage" }],
              },
            };
          }
          if (hostIs(url, "earthquake.usgs.gov")) return { features: [] };
          if (url.includes("eonet")) return { events: [] };
          if (url.includes("arcgis")) return { features: [] };
          throw new Error(`unexpected ${url}`);
        },
      }
    );
    expect(brief.description).toBe("Capital city of Texas, United States.");
    expect(brief.weather).toBeNull();
  });
});
