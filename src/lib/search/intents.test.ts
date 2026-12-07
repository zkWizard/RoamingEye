import { describe, expect, it } from "vitest";
import {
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
    { query: "tilt", kind: "tilt" },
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
    { query: "Paris", kind: "none" },
    { query: "Mississippi", kind: "none" },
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

  it("does not treat partial fly-to queries as commands", () => {
    expect(matchCommandIntents("go to E")).toEqual([]);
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
    expect(labels).toContain("Night vision");
    expect(labels).toContain("Weather now");
    expect(labels).toContain("ISS");
    expect(labels).toContain("Go to Everest");
    expect(labels).toContain("Orbit here");
  });
});
