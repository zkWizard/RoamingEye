import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { catalogFromJson, matchPlaces } from "./catalog";
import type { SearchHit } from "./provider";
import { omitCityStateTwins, rankSearchHits } from "./query";
import { matchSmartSuggest, mergeSmartHits } from "./smartSuggest";

function placed(hits: readonly SearchHit[]): {
  lat: number;
  lon: number;
  boundingBox: [number, number, number, number];
} {
  const hit = hits[0];
  expect(hit?.data.type).toBe("place");
  if (hit?.data.type !== "place" || !hit.data.boundingBox) {
    throw new Error("expected a place with a bounding box");
  }
  return {
    lat: hit.data.lat,
    lon: hit.data.lon,
    boundingBox: hit.data.boundingBox,
  };
}

describe("catalogFromJson", () => {
  const countries = JSON.parse(
    readFileSync("public/data/countries.geojson", "utf8")
  ) as unknown;

  const catalog = catalogFromJson({
    cities: [
      {
        name: "Quito",
        lat: -0.213,
        lon: -78.502,
        country: "Ecuador",
        pop: 1800000,
      },
    ],
    countries,
    states: {
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          properties: { name: "Pichincha", admin: "Ecuador" },
          geometry: {
            type: "Polygon",
            coordinates: [
              [
                [-79, -1],
                [-78, -1],
                [-78, 0],
                [-79, 0],
                [-79, -1],
              ],
            ],
          },
        },
        {
          type: "Feature",
          properties: { name: "Splitland", admin: "Test" },
          geometry: {
            type: "MultiPolygon",
            coordinates: [
              [
                [
                  [-102, 28],
                  [-94, 28],
                  [-94, 36],
                  [-102, 36],
                  [-102, 28],
                ],
              ],
              [
                [
                  [-156, 19],
                  [-155, 19],
                  [-155, 20],
                  [-156, 20],
                  [-156, 19],
                ],
              ],
            ],
          },
        },
      ],
    },
    volcanoes: {
      records: [
        {
          name: "Cotopaxi",
          lat: -0.68,
          lon: -78.44,
          type: "Stratovolcano",
          country: "Ecuador",
        },
      ],
    },
  });

  it("frames Fiji on the islands, not the whole Pacific", () => {
    const fiji = matchPlaces(catalog.countries, "Fiji", "Countries");
    expect(fiji).toHaveLength(1);
    const box = fiji[0].data.type === "place" ? fiji[0].data.boundingBox : null;
    expect(box).not.toBeNull();
    const [, , west, east] = box!;
    const span = east >= west ? east - west : east + 360 - west;
    expect(span).toBeGreaterThan(1);
    expect(span).toBeLessThan(30);
    expect(fiji[0].data.type === "place" && fiji[0].data.lon).toBeGreaterThan(
      170
    );
  });

  it("frames Spain and still treats Russia as a wide country", () => {
    const spain = matchPlaces(catalog.countries, "Spain", "Countries")[0];
    const spainBox =
      spain.data.type === "place" ? spain.data.boundingBox : null;
    expect(spainBox).not.toBeNull();
    const spainSpan =
      spainBox![3] >= spainBox![2]
        ? spainBox![3] - spainBox![2]
        : spainBox![3] + 360 - spainBox![2];
    expect(spainSpan).toBeGreaterThan(5);
    expect(spainSpan).toBeLessThan(25);

    const russia = matchPlaces(catalog.countries, "Russia", "Countries")[0];
    const russiaBox =
      russia.data.type === "place" ? russia.data.boundingBox : null;
    expect(russiaBox).not.toBeNull();
    const russiaSpan =
      russiaBox![3] >= russiaBox![2]
        ? russiaBox![3] - russiaBox![2]
        : russiaBox![3] + 360 - russiaBox![2];
    expect(russiaSpan).toBeGreaterThan(100);
  });

  it("frames France and the United States on the main landmass", () => {
    const france = placed(
      matchPlaces(catalog.countries, "France", "Countries")
    );
    // Mainland box center, near 46.6N, 2.2E. Not the ocean at 26.6N, 22.5W.
    expect(Math.abs(france.lat - 46.6)).toBeLessThan(1);
    expect(Math.abs(france.lon - 2.2)).toBeLessThan(1);
    expect(france.boundingBox[0]).toBeGreaterThan(40);
    expect(france.boundingBox[2]).toBeGreaterThan(-10);

    const america = placed(
      matchPlaces(catalog.countries, "United States", "Countries")
    );
    expect(america.lat).toBeGreaterThan(32);
    expect(america.lat).toBeLessThan(42);
    expect(america.lon).toBeGreaterThan(-110);
    expect(america.lon).toBeLessThan(-85);
    expect(america.boundingBox[0]).toBeGreaterThan(24);
    expect(america.boundingBox[1]).toBeLessThan(52);
    expect(america.boundingBox[2]).toBeGreaterThan(-130);

    // Russia still reaches the date line on the short arc.
    const russia = placed(
      matchPlaces(catalog.countries, "Russia", "Countries")
    );
    const [, , west, east] = russia.boundingBox;
    const span = east >= west ? east - west : east + 360 - west;
    expect(span).toBeGreaterThan(100);
    expect(span).toBeLessThan(180);
    expect(russia.lon).toBeGreaterThan(60);
    expect(russia.lon).toBeLessThan(140);

    const split = placed(matchPlaces(catalog.states, "Splitland", "States"));
    expect(split.lat).toBeCloseTo(32, 0);
    expect(split.lon).toBeCloseTo(-98, 0);
    expect(split.boundingBox[2]).toBeGreaterThan(-110);
  });

  it("indexes a city, a state, and a volcano from the files the site ships", () => {
    const quito = matchPlaces(catalog.cities, "Quito", "Cities")[0];
    expect(quito.subtitle).toBe("Ecuador");
    expect(quito.data.type === "place" && quito.data.geometry).toBeNull();

    const state = matchPlaces(catalog.states, "Pichincha", "States")[0];
    expect(state.subtitle).toBe("Ecuador");

    const volcano = matchPlaces(catalog.volcanoes, "Cotopaxi", "Volcanoes")[0];
    expect(volcano.subtitle).toContain("Ecuador");
  });
});

describe("shipped city and state search", () => {
  const catalog = catalogFromJson({
    cities: JSON.parse(readFileSync("public/data/cities.json", "utf8")),
    countries: JSON.parse(
      readFileSync("public/data/countries.geojson", "utf8")
    ),
    states: JSON.parse(readFileSync("public/data/admin1.geojson", "utf8")),
    volcanoes: JSON.parse(readFileSync("public/data/volcanoes.json", "utf8")),
  });

  function shown(query: string): SearchHit[] {
    const hits = [
      ...matchPlaces(catalog.cities, query, "Cities"),
      ...matchPlaces(catalog.countries, query, "Countries"),
      ...matchPlaces(catalog.states, query, "States"),
    ];
    return rankSearchHits(
      omitCityStateTwins(mergeSmartHits(matchSmartSuggest(query), hits)),
      query
    );
  }

  it("lists Tokyo once from the city and prefecture files", () => {
    const rows = shown("Tokyo").filter((hit) => hit.title === "Tokyo");
    expect(rows).toHaveLength(1);
    expect(rows[0]?.group).toBe("Cities");
    expect(rows[0]?.subtitle).toBe("Capital of Japan");
  });

  it("lists Paris once and keeps New York the city and the state", () => {
    const paris = shown("Paris").filter((hit) => hit.title === "Paris");
    expect(paris).toHaveLength(1);
    expect(paris[0]?.group).toBe("Cities");

    const york = shown("New York").filter((hit) => hit.title === "New York");
    expect(york.map((hit) => hit.group)).toEqual(["Cities", "States"]);
  });
});
