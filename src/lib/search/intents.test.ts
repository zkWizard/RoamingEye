import { describe, expect, it } from "vitest";
import {
  askHint,
  matchCommandIntents,
  normalizeCommandQuery,
  parseIntent,
  suggestCommandChips,
} from "./intents";

describe("normalizeCommandQuery", () => {
  it("lowercases and strips punctuation", () => {
    expect(normalizeCommandQuery("Where's the ISS?")).toBe("wheres the iss");
  });
});

describe("parseIntent", () => {
  const corpus: Array<{
    query: string;
    kind: string;
    detail?: Record<string, unknown>;
  }> = [
    { query: "night vision", kind: "look", detail: { lookId: "night" } },
    { query: "green night", kind: "look", detail: { lookId: "night" } },
    { query: "film look", kind: "finish", detail: { on: true } },
    { query: "noir", kind: "look", detail: { lookId: "noir" } },
    { query: "thermal", kind: "look", detail: { lookId: "thermal" } },
    { query: "cinematic", kind: "finish", detail: { on: true } },
    {
      query: "where is the ISS",
      kind: "satellite",
      detail: { noradId: 25544, name: "ISS" },
    },
    {
      query: "show wind",
      kind: "overlay",
      detail: { overlayId: "weather" },
    },
    {
      query: "show fires",
      kind: "overlay",
      detail: { overlayId: "fires" },
    },
    {
      query: "fires in California",
      kind: "overlay",
      detail: { overlayId: "fires", flyQuery: "california" },
    },
    {
      query: "show me fires in California",
      kind: "overlay",
      detail: { overlayId: "fires", flyQuery: "california" },
    },
    {
      query: "wind over Texas",
      kind: "overlay",
      detail: { overlayId: "weather", flyQuery: "texas" },
    },
    {
      query: "earthquakes this week",
      kind: "overlay",
      detail: { overlayId: "quakes" },
    },
    {
      query: "radar",
      kind: "overlay",
      detail: { overlayId: "weather" },
    },
    {
      query: "cyclones",
      kind: "overlay",
      detail: { overlayId: "cyclones" },
    },
    {
      query: "ocean currents",
      kind: "overlay",
      detail: { overlayId: "currents" },
    },
    {
      query: "gulf stream",
      kind: "overlay",
      detail: { overlayId: "currents" },
    },
    {
      query: "northern lights",
      kind: "overlay",
      detail: { overlayId: "aurora" },
    },
    { query: "surprise me", kind: "chrome", detail: { control: "surprise" } },
    { query: "guess where", kind: "chrome", detail: { control: "guess" } },
    { query: "wonders", kind: "chrome", detail: { control: "wonders" } },
    {
      query: "earth's extremes",
      kind: "chrome",
      detail: { control: "extremes" },
    },
    {
      query: "happening now",
      kind: "chrome",
      detail: { control: "happening" },
    },
    { query: "tilt", kind: "tilt" },
    { query: "cinema mode", kind: "cinema" },
    { query: "screensaver", kind: "cinema" },
    { query: "full screen globe", kind: "cinema" },
    { query: "world clocks", kind: "world-clocks" },
    { query: "meeting time", kind: "world-clocks" },
    { query: "time zones", kind: "world-clocks" },
    {
      query: "time in Tokyo",
      kind: "world-clocks",
      detail: { city: "tokyo" },
    },
    { query: "orbit here", kind: "orbit", detail: { query: undefined } },
    {
      query: "orbit Everest",
      kind: "orbit",
      detail: { query: "everest" },
    },
    {
      query: "go to Everest",
      kind: "fly-query",
      detail: { query: "everest", tilt3d: undefined },
    },
    {
      query: "go to Everest in 3D",
      kind: "fly-query",
      detail: { query: "everest", tilt3d: true },
    },
    { query: "show rain", kind: "layer", detail: { layerId: "precip" } },
    { query: "rain today", kind: "layer", detail: { layerId: "precip" } },
    {
      query: "where is it raining today",
      kind: "layer",
      detail: { layerId: "precip" },
    },
    {
      query: "city lights at night",
      kind: "layer",
      detail: { layerId: "nightlights" },
    },
    {
      query: "Earth at night",
      kind: "layer",
      detail: { layerId: "nightlights" },
    },
    { query: "snowpack", kind: "layer", detail: { layerId: "swe" } },
    { query: "deep snow", kind: "layer", detail: { layerId: "swe" } },
    { query: "Paris", kind: "none" },
    { query: "Mississippi", kind: "none" },
    { query: "the Amazon", kind: "none" },
    { query: "Hurricane Ian", kind: "none" },
    { query: "California fires 2020", kind: "none" },
    { query: "x", kind: "none" },
  ];

  it.each(corpus)("parses $query", ({ query, kind, detail }) => {
    const hit = parseIntent(query);
    if (kind === "none") {
      expect(hit).toBeNull();
      return;
    }
    expect(hit?.data.type).toBe(kind);
    if (detail) {
      for (const [key, value] of Object.entries(detail)) {
        expect((hit?.data as Record<string, unknown>)[key]).toEqual(value);
      }
    }
  });
});

describe("matchCommandIntents", () => {
  it("offers prefix matches while typing", () => {
    const hits = matchCommandIntents("nig");
    expect(hits.some((hit) => hit.data.type === "look")).toBe(true);
  });

  it("offers active fires while the word is unfinished", () => {
    const hits = matchCommandIntents("fir");
    expect(
      hits.some(
        (hit) => hit.data.type === "overlay" && hit.data.overlayId === "fires"
      )
    ).toBe(true);
  });

  it("offers fires while a show-me phrase is unfinished", () => {
    const hits = matchCommandIntents("show me fi");
    expect(
      hits.some(
        (hit) => hit.data.type === "overlay" && hit.data.overlayId === "fires"
      )
    ).toBe(true);
  });

  it("does not steal an event name that starts with a live word", () => {
    expect(matchCommandIntents("Hurricane Ian")).toEqual([]);
  });

  it("does not treat partial fly-to queries as commands", () => {
    expect(matchCommandIntents("go to E")).toEqual([]);
  });

  it("opens night lights, rain today, and snow water from everyday words", () => {
    expect(parseIntent("city lights at night")?.data).toMatchObject({
      type: "layer",
      layerId: "nightlights",
    });
    expect(parseIntent("Earth at night")?.data).toMatchObject({
      type: "layer",
      layerId: "nightlights",
    });
    expect(parseIntent("where is it raining today")?.data).toMatchObject({
      type: "layer",
      layerId: "precip",
    });
    expect(parseIntent("rain today")?.data).toMatchObject({
      type: "layer",
      layerId: "precip",
    });
    expect(parseIntent("snowpack")?.data).toMatchObject({
      type: "layer",
      layerId: "swe",
      year: 2025,
      month: 3,
    });
    expect(parseIntent("deep snow")?.data).toMatchObject({
      type: "layer",
      layerId: "swe",
    });
    expect(parseIntent("where is it night")?.data).toMatchObject({
      type: "night",
    });
    expect(parseIntent("snow")?.data).toMatchObject({
      type: "layer",
      layerId: "snow",
      year: 2026,
      month: 11,
    });
    expect(parseIntent("snow cover")?.data).toMatchObject({
      type: "layer",
      layerId: "snow",
      year: 2026,
      month: 11,
    });
    expect(parseIntent("smoke and dust")?.data).toMatchObject({
      type: "layer",
      layerId: "aerosol",
      year: 2026,
      month: 8,
    });
    expect(parseIntent("where is the snow")?.data).toMatchObject({
      type: "layer",
      layerId: "snow",
      focus: "snow",
    });
  });

  it("opens surface water from everyday lake and river words", () => {
    for (const query of [
      "surface water",
      "lakes and rivers",
      "reservoirs",
      "inland water",
    ]) {
      expect(parseIntent(query)?.data).toMatchObject({
        type: "layer",
        layerId: "water",
        year: 2026,
        month: 6,
      });
      expect(parseIntent(query)?.data).toEqual(
        expect.objectContaining({
          view: expect.objectContaining({
            lat: 44.0,
            lon: -87.0,
          }),
        })
      );
    }
    expect(parseIntent("Lake Mead water")?.data).toMatchObject({
      type: "layer",
      layerId: "water",
      year: 2026,
      month: 8,
    });
    expect(parseIntent("Lake Mead water")?.data).toEqual(
      expect.objectContaining({
        view: expect.objectContaining({
          lat: 36.14,
          lon: -114.46,
        }),
      })
    );
    expect(parseIntent("Lake Mead")).toBeNull();
    expect(parseIntent("Lake Mead water drop")).toBeNull();
    expect(parseIntent("Lake Mead then vs now")).toBeNull();
  });

  it("offers Orbit here while typing and waits for a place name", () => {
    expect(
      matchCommandIntents("orbit").some((hit) => hit.title === "Orbit here")
    ).toBe(true);
    expect(parseIntent("orbit e")).toBeNull();
  });
});

describe("suggestCommandChips", () => {
  it("lists plain labels non-technical readers can tap", () => {
    const labels = suggestCommandChips().map((hit) => hit.title);
    expect(labels).toContain("Green night");
    expect(labels).toContain("Weather now");
    expect(labels).toContain("ISS");
    expect(labels).toContain("Go to Everest");
    expect(labels).toContain("Orbit here");
    expect(labels).toContain("Active fires");
    expect(labels).toContain("Earthquakes");
  });
});

describe("askHint", () => {
  it("explains a sentence that is not a command or a place", () => {
    expect(askHint("make the ocean glow")).toMatch(/didn't understand/);
    expect(askHint("make the ocean glow")).toMatch(/earthquakes/);
  });

  it("stays quiet for places, real commands, and comparisons", () => {
    expect(askHint("Paris")).toBeNull();
    expect(askHint("Mississippi")).toBeNull();
    expect(askHint("show me fires in California")).toBeNull();
    expect(askHint("compare Phoenix 2000 vs 2025")).toBeNull();
    expect(askHint("go to E")).toBeNull();
  });
});
