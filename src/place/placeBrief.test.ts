import { describe, expect, it } from "vitest";
import {
  clearPlaceBriefCache,
  factsLine,
  firesNear,
  packPlaceBrief,
  parsePlaceFacts,
  instantPlaceBrief,
  lookingUpLine,
  parseWeatherBrief,
  parseWikiSummary,
  pickGeoSearchTitle,
  parseGeoSearchTitles,
  parseWikiSearchTitles,
  pickWikiSearchTitle,
  peopleWords,
  placeCacheKey,
  quakesNear,
  recallPlaceBrief,
  rememberPlaceBrief,
  stormsNear,
  sunLine,
  todayLine,
  unpackPlaceBrief,
  wikiTooFar,
  type PlaceBrief,
} from "./placeBrief";

const NOW = Date.parse("2026-12-16T15:00:00Z");

describe("instant place brief", () => {
  it("shows local time and a weather fallback before the live feed answers", () => {
    const brief = instantPlaceBrief(
      { name: "Austin", lat: 30.27, lon: -97.74 },
      Date.parse("2026-12-16T20:00:00Z")
    );
    expect(brief.description).toBe(lookingUpLine("Austin"));
    expect(brief.localTime).toMatch(/^Local time is /);
    expect(brief.weather).toMatch(/^Live weather is unavailable\./);
    expect(brief.weather).not.toMatch(/\bA afternoon\b/);
    expect(brief.weather).not.toMatch(/\bA evening\b/);
  });
});

describe("parseWeatherBrief", () => {
  it("reads the sky, the day's range, the sun, and the local clock", () => {
    const brief = parseWeatherBrief(
      {
        utc_offset_seconds: 3600,
        current: { temperature_2m: 7.4, weather_code: 3 },
        daily: {
          temperature_2m_max: [11.2],
          temperature_2m_min: [4.1],
          sunrise: ["2026-12-16T08:41"],
          sunset: ["2026-12-16T16:54"],
        },
      },
      NOW
    );
    expect(brief?.weather).toBe("7°C and overcast");
    expect(brief?.today).toBe("Today's low 4°C, high 11°C.");
    expect(brief?.sun).toBe("Sun up at 8:41 am, down at 4:54 pm.");
    expect(brief?.localTime).toMatch(/Local time is 4:00 in the afternoon/);
  });

  it("returns null when the feed has no sky", () => {
    expect(parseWeatherBrief({ current: {} }, NOW)).toBeNull();
  });
});

describe("sun and people words", () => {
  it("states sunrise and sunset in ordinary clock time", () => {
    expect(sunLine("2026-12-16T06:05", "2026-12-16T18:10")).toBe(
      "Sun up at 6:05 am, down at 6:10 pm."
    );
    expect(todayLine(2, 9)).toBe("Today's low 2°C, high 9°C.");
  });

  it("rounds population into words a person would say", () => {
    expect(peopleWords(2_103_778)).toBe("about 2.1 million people");
    expect(peopleWords(850_000)).toBe("about 850 thousand people");
    expect(factsLine("France", 2_103_778)).toBe(
      "France, about 2.1 million people."
    );
    expect(factsLine("France", null)).toBe("France");
  });
});

describe("wikipedia and wikidata", () => {
  it("keeps a short description and a safe photo", () => {
    const wiki = parseWikiSummary({
      title: "Paris",
      description: "Capital and largest city of France",
      extract: "Paris is the capital of France. It sits on the Seine.",
      type: "standard",
      wikibase_item: "Q90",
      thumbnail: { source: "https://upload.wikimedia.org/paris.jpg" },
      coordinates: { lat: 48.85, lon: 2.35 },
    });
    expect(wiki?.description).toBe("Capital and largest city of France.");
    expect(wiki?.photo).toBe("https://upload.wikimedia.org/paris.jpg");
    expect(wiki?.wikibase).toBe("Q90");
    expect(wiki?.disambiguation).toBe(false);
  });

  it("rejects a photo that is not from Wikipedia", () => {
    for (const source of [
      "https://example.com/paris.jpg",
      "https://notwikimedia.org/paris.jpg",
      "https://upload.wikimedia.org.evil.com/paris.jpg",
    ]) {
      const wiki = parseWikiSummary({
        title: "Paris",
        thumbnail: { source },
      });
      expect(wiki?.photo).toBeNull();
    }
  });

  it("picks a nearby article that still names the searched city", () => {
    const titles = parseGeoSearchTitles({
      query: {
        geosearch: [
          { title: "Henry Hirshfeld House and Cottage" },
          { title: "Downtown Austin" },
          { title: "Brown Building (Austin, Texas)" },
        ],
      },
    });
    expect(pickGeoSearchTitle("Austin", titles)).toBe("Downtown Austin");
    expect(pickGeoSearchTitle("Paris", ["Eiffel Tower"])).toBe("Eiffel Tower");
  });

  it("picks the city article when the first page is a disambiguation", () => {
    const titles = parseWikiSearchTitles({
      query: {
        search: [
          { title: "Austin" },
          { title: "Austin, Texas" },
          { title: "Austin Powers" },
        ],
      },
    });
    expect(pickWikiSearchTitle("Austin", titles)).toBe("Austin, Texas");
  });

  it("notices when the article is a different place", () => {
    const wiki = parseWikiSummary({
      title: "Paris",
      coordinates: { lat: 33.66, lon: -95.55 },
    });
    expect(wiki && wikiTooFar(48.85, 2.35, wiki)).toBe(true);
  });

  it("reads the preferred population and the country", () => {
    const facts = parsePlaceFacts(
      {
        entities: {
          Q90: {
            claims: {
              P1082: [
                {
                  rank: "normal",
                  mainsnak: {
                    datavalue: { value: { amount: "+9000000" } },
                  },
                  qualifiers: {
                    P585: [
                      {
                        datavalue: { value: { time: "+2024-01-01T00:00:00Z" } },
                      },
                    ],
                  },
                },
                {
                  rank: "preferred",
                  mainsnak: {
                    datavalue: { value: { amount: "+2103778" } },
                  },
                  qualifiers: {
                    P585: [
                      {
                        datavalue: { value: { time: "+2023-01-01T00:00:00Z" } },
                      },
                    ],
                  },
                },
              ],
              P17: [
                {
                  mainsnak: { datavalue: { value: { id: "Q142" } } },
                },
              ],
            },
          },
          Q142: { labels: { en: { value: "France" } } },
        },
      },
      "Q90"
    );
    expect(facts.population).toBe(2103778);
    expect(facts.country).toBe("France");
  });
});

describe("nearby events", () => {
  const paris = { lat: 48.86, lon: 2.35 };

  it("keeps a quake in the region and drops one across the ocean", () => {
    const near = quakesNear(
      {
        features: [
          {
            geometry: { type: "Point", coordinates: [2.4, 48.9] },
            properties: { mag: 4.6, place: "near Paris" },
          },
          {
            geometry: { type: "Point", coordinates: [139, 35] },
            properties: { mag: 6.1, place: "near Tokyo" },
          },
        ],
      },
      paris.lat,
      paris.lon
    );
    expect(near).toHaveLength(1);
    expect(near[0]?.title).toBe("A 4.6 quake");
    expect(near[0]?.detail).toBe("near Paris");
  });

  it("names a nearby fire and a nearby storm in plain words", () => {
    const fires = firesNear(
      {
        events: [
          {
            title: "Wildfire Marsh 2",
            geometry: [{ type: "Point", coordinates: [2.5, 48.7] }],
          },
        ],
      },
      paris.lat,
      paris.lon
    );
    expect(fires[0]?.title).toBe("Marsh 2");
    expect(fires[0]?.kind).toBe("fire");
    const storms = stormsNear(
      {
        features: [
          {
            geometry: { type: "Point", coordinates: [1, 46] },
            properties: { STORMNAME: "Bea", STORMTYPE: "HU" },
          },
        ],
      },
      paris.lat,
      paris.lon
    );
    expect(storms[0]?.title).toBe("Hurricane Bea");
  });
});

describe("place brief cache", () => {
  it("returns a fresh brief and drops an old one", () => {
    clearPlaceBriefCache();
    const key = placeCacheKey("Paris", 48.86, 2.35);
    const brief = {
      name: "Paris",
      description: "Capital of France.",
      photo: null,
      localTime: null,
      weather: "7°C and overcast",
      today: null,
      sun: null,
      facts: null,
      nearby: [],
      nearbyReady: true,
    } satisfies PlaceBrief;
    rememberPlaceBrief(key, brief, NOW);
    expect(recallPlaceBrief(key, NOW + 1000)?.weather).toBe("7°C and overcast");
    expect(recallPlaceBrief(key, NOW + 21 * 60 * 1000)).toBeNull();
    const packed = packPlaceBrief(brief, NOW);
    expect(unpackPlaceBrief(packed, NOW + 1000)?.name).toBe("Paris");
    expect(unpackPlaceBrief(packed, NOW + 21 * 60 * 1000)).toBeNull();
    expect(packed).not.toContain("\u2014");
  });
});
