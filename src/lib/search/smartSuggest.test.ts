import { describe, expect, it } from "vitest";
import {
  matchSmartSuggest,
  mergeSmartHits,
  SMART_CATEGORIES,
  starterSuggestions,
  suggestionsForCategory,
} from "./smartSuggest";
import type { SearchHit } from "./provider";

describe("starterSuggestions", () => {
  it("offers a short list of everyday places and ideas", () => {
    const hits = starterSuggestions();
    expect(hits.length).toBeGreaterThanOrEqual(4);
    expect(hits.length).toBeLessThanOrEqual(6);
    expect(hits.map((hit) => hit.title)).toEqual([
      "Tokyo",
      "Grand Canyon",
      "Northern Lights",
      "Paris vs Tokyo",
      "Mount Fuji",
      "London",
    ]);
    expect(hits[0]?.subtitle).toBe("Capital of Japan");
    expect(hits[1]?.subtitle).toBe("Natural wonder in Arizona, USA");
  });
});

describe("suggestionsForCategory", () => {
  it("lists the five quick categories", () => {
    expect(SMART_CATEGORIES.map((category) => category.label)).toEqual([
      "Cities",
      "Natural wonders",
      "Volcanoes",
      "Live weather",
      "Compare",
    ]);
  });

  it("fills city rows from the local list", () => {
    const hits = suggestionsForCategory("cities");
    expect(hits.map((hit) => hit.title)).toContain("Tokyo");
    expect(hits.every((hit) => hit.group === "Cities")).toBe(true);
    expect(hits.find((hit) => hit.title === "Tokyo")?.subtitle).toBe(
      "Capital of Japan"
    );
  });

  it("fills wonder, volcano, weather, and compare rows", () => {
    expect(suggestionsForCategory("wonders").map((hit) => hit.title)).toContain(
      "Grand Canyon"
    );
    expect(
      suggestionsForCategory("volcanoes").some(
        (hit) =>
          hit.data.type === "overlay" && hit.data.overlayId === "volcanoes"
      )
    ).toBe(true);
    expect(
      suggestionsForCategory("weather").some(
        (hit) => hit.data.type === "overlay" && hit.data.overlayId === "weather"
      )
    ).toBe(true);
    expect(
      suggestionsForCategory("weather").some(
        (hit) => hit.data.type === "layer" && hit.data.layerId === "nightlights"
      )
    ).toBe(true);
    expect(
      suggestionsForCategory("weather").some(
        (hit) => hit.data.type === "layer" && hit.data.layerId === "precip"
      )
    ).toBe(true);
    expect(
      suggestionsForCategory("weather").some(
        (hit) => hit.data.type === "layer" && hit.data.layerId === "swe"
      )
    ).toBe(true);
    expect(
      suggestionsForCategory("weather").some(
        (hit) => hit.data.type === "layer" && hit.data.layerId === "water"
      )
    ).toBe(true);
    expect(
      suggestionsForCategory("compare").some(
        (hit) => hit.data.type === "compare-places"
      )
    ).toBe(true);
  });
});

describe("matchSmartSuggest", () => {
  it("finds a city, a wonder, and a country from a few letters", () => {
    expect(matchSmartSuggest("tok")[0]?.title).toBe("Tokyo");
    expect(matchSmartSuggest("tok")[0]?.subtitle).toBe("Capital of Japan");
    expect(matchSmartSuggest("canyon")[0]?.title).toBe("Grand Canyon");
    expect(matchSmartSuggest("lake mead")[0]?.title).toBe("Lake Mead");
    expect(matchSmartSuggest("jap").some((hit) => hit.title === "Japan")).toBe(
      true
    );
  });

  it("finds a compare idea and a weather idea", () => {
    expect(
      matchSmartSuggest("paris vs").some(
        (hit) => hit.title === "Paris vs Tokyo"
      )
    ).toBe(true);
    expect(
      matchSmartSuggest("live weather").some(
        (hit) => hit.title === "Weather now"
      )
    ).toBe(true);
    expect(
      matchSmartSuggest("lakes and rivers").some(
        (hit) => hit.data.type === "layer" && hit.data.layerId === "water"
      )
    ).toBe(true);
  });

  it("stays quiet for a single letter", () => {
    expect(matchSmartSuggest("t")).toEqual([]);
  });

  it("keeps the words free of a dash used as a pause", () => {
    for (const hit of [
      ...starterSuggestions(),
      ...matchSmartSuggest("mount"),
    ]) {
      expect(hit.title).not.toContain("\u2014");
      expect(hit.subtitle ?? "").not.toContain("\u2014");
    }
  });
});

describe("mergeSmartHits", () => {
  it("keeps a local-only row and paints the curated context on a catalog city", () => {
    const local = matchSmartSuggest("tokyo");
    const catalog: SearchHit = {
      id: "Cities:Tokyo",
      group: "Cities",
      title: "Tokyo",
      subtitle: "Japan",
      score: 1000,
      data: {
        type: "place",
        name: "Tokyo",
        subtitle: "Japan",
        lat: 35.687,
        lon: 139.7495,
        boundingBox: [35.5, 35.9, 139.5, 140],
        geometry: null,
      },
    };
    const merged = mergeSmartHits(local, [catalog, ...local]);
    const tokyo = merged.filter((hit) => hit.title === "Tokyo");
    expect(tokyo).toHaveLength(1);
    expect(tokyo[0]?.subtitle).toBe("Capital of Japan");
    expect(tokyo[0]?.id).toBe("Cities:Tokyo");
  });

  it("keeps a same-named state beside the city", () => {
    const local = matchSmartSuggest("new york");
    const city: SearchHit = {
      id: "Cities:New York",
      group: "Cities",
      title: "New York",
      subtitle: "United States of America",
      score: 1000,
      data: {
        type: "place",
        name: "New York",
        subtitle: "United States of America",
        lat: 40.72,
        lon: -74.0,
        boundingBox: [40.7, 40.74, -74.02, -73.98],
        geometry: null,
      },
    };
    const state: SearchHit = {
      id: "States:New York",
      group: "States",
      title: "New York",
      subtitle: "United States of America",
      score: 1000,
      data: {
        type: "place",
        name: "New York",
        subtitle: "United States of America",
        lat: 42.9,
        lon: -75.5,
        boundingBox: [40.5, 45.0, -79.8, -71.8],
        geometry: null,
      },
    };
    const merged = mergeSmartHits(local, [city, state, ...local]);
    const york = merged.filter((hit) => hit.title === "New York");
    expect(york.map((hit) => hit.group)).toEqual(["Cities", "States"]);
    expect(york[0]?.subtitle).toBe("City in the United States");
    expect(york[1]?.subtitle).toBe("United States of America");
  });

  it("keeps one Paris vs Tokyo row when both compare sources match", () => {
    const local = matchSmartSuggest("Paris vs Tokyo");
    const everyday: SearchHit = {
      id: "everyday:Paris vs Tokyo",
      group: "Compare",
      title: "Paris vs Tokyo",
      subtitle: "Time, weather, and distance right now",
      score: 1100,
      data: {
        type: "compare-places",
        placeA: "Paris",
        placeB: "Tokyo",
        query: "Paris vs Tokyo",
      },
    };
    const merged = mergeSmartHits(local, [everyday, ...local]);
    const rows = merged.filter((hit) => hit.title === "Paris vs Tokyo");
    expect(rows).toHaveLength(1);
    expect(rows[0]?.data.type).toBe("compare-places");
    expect(rows[0]?.id).toBe("everyday:Paris vs Tokyo");
  });
});
