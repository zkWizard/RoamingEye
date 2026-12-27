import { describe, expect, it } from "vitest";
import { parseThenNow } from "../thenNow";
import type { AskClock } from "./ask";
import { monthForWhen } from "./ask";
import { askHint, parseIntent } from "./intents";

const clock: AskClock = {
  now: new Date(Date.UTC(2026, 11, 7)),
  latestFor: () => ({ year: 2026, month: 3 }),
};

describe("monthForWhen", () => {
  it("picks the last September the rain map has published", () => {
    expect(
      monthForWhen("last monsoon", clock.now, { year: 2026, month: 3 })
    ).toEqual({ year: 2025, month: 9 });
  });

  it("keeps a September that is already published", () => {
    expect(
      monthForWhen("last monsoon", clock.now, { year: 2026, month: 10 })
    ).toEqual({ year: 2026, month: 9 });
  });
});

describe("ask phrase table", () => {
  const corpus: Array<{
    query: string;
    type: string | null;
    detail?: Record<string, unknown>;
  }> = [
    {
      query: "show me fires in California",
      type: "overlay",
      detail: { overlayId: "fires", flyQuery: "california" },
    },
    {
      query: "fires in California",
      type: "overlay",
      detail: { overlayId: "fires", flyQuery: "california" },
    },
    {
      query: "where is the ISS",
      type: "satellite",
      detail: { noradId: 25544, name: "ISS" },
    },
    {
      query: "show me the ISS",
      type: "satellite",
      detail: { noradId: 25544 },
    },
    { query: "night vision", type: "look", detail: { lookId: "night" } },
    { query: "noir", type: "look", detail: { lookId: "noir" } },
    {
      query: "rain in India last monsoon",
      type: "layer",
      detail: { layerId: "precip", flyQuery: "india", year: 2025, month: 9 },
    },
    {
      query: "India rain last monsoon",
      type: "layer",
      detail: { layerId: "precip", flyQuery: "india", year: 2025, month: 9 },
    },
    { query: "show rain", type: "layer", detail: { layerId: "precip" } },
    {
      query: "city lights at night",
      type: "layer",
      detail: { layerId: "nightlights" },
    },
    { query: "rain today", type: "layer", detail: { layerId: "precip" } },
    {
      query: "snowpack in Colorado",
      type: "layer",
      detail: { layerId: "swe" },
    },
    {
      query: "Lake Mead water",
      type: "layer",
      detail: { layerId: "water", year: 2026, month: 8 },
    },
    {
      query: "lakes and rivers",
      type: "layer",
      detail: { layerId: "water" },
    },
    {
      query: "reservoirs in Nevada",
      type: "layer",
      detail: { layerId: "water", flyQuery: "nevada" },
    },
    {
      query: "snow in Alaska",
      type: "layer",
      detail: { layerId: "snow", flyQuery: "alaska" },
    },
    {
      query: "compare Phoenix 2000 vs 2025",
      type: null,
    },
    { query: "tilt", type: "tilt" },
    { query: "please tilt", type: "tilt" },
    {
      query: "go to Everest in 3D",
      type: "fly-query",
      detail: { query: "everest", tilt3d: true },
    },
    {
      query: "show me Everest in 3D",
      type: "fly-query",
      detail: { query: "everest", tilt3d: true },
    },
    {
      query: "where is Paris",
      type: "fly-query",
      detail: { query: "paris" },
    },
    {
      query: "earthquakes this week",
      type: "overlay",
      detail: { overlayId: "quakes" },
    },
    { query: "quakes", type: "overlay", detail: { overlayId: "quakes" } },
    {
      query: "wind over Texas",
      type: "overlay",
      detail: { overlayId: "weather", flyQuery: "texas" },
    },
    { query: "radar", type: "overlay", detail: { overlayId: "weather" } },
    { query: "rain radar", type: "overlay", detail: { overlayId: "weather" } },
    { query: "cyclones", type: "overlay", detail: { overlayId: "cyclones" } },
    {
      query: "show hurricanes",
      type: "overlay",
      detail: { overlayId: "cyclones" },
    },
    { query: "Paris", type: null },
    { query: "Mississippi", type: null },
    { query: "Quito", type: null },
    { query: "the Amazon", type: null },
    { query: "Hurricane Ian", type: null },
    { query: "California fires 2020", type: null },
    { query: "Houston vs Austin", type: null },
    { query: "x", type: null },
  ];

  it.each(corpus)("$query -> $type", ({ query, type, detail }) => {
    const hit = parseIntent(query, clock);
    if (type === null) {
      expect(hit).toBeNull();
      return;
    }
    expect(hit?.data.type).toBe(type);
    if (detail && hit) {
      expect(hit.data).toMatchObject(detail);
    }
  });

  it("leaves Phoenix 2000 vs 2025 on the compare path", () => {
    expect(parseIntent("compare Phoenix 2000 vs 2025", clock)).toBeNull();
    expect(parseThenNow("compare Phoenix 2000 vs 2025")).toMatchObject({
      place: "Phoenix",
      layer: "ndvi",
      earlier: { year: 2000, month: 8 },
      later: { year: 2025, month: 8 },
    });
  });

  it("names the monsoon month in the row", () => {
    const hit = parseIntent("rain in India last monsoon", clock);
    expect(hit?.title).toBe("Rain & snow in India");
    expect(hit?.subtitle).toContain("September 2025");
  });

  it("titles the live phrases a person typed", () => {
    expect(parseIntent("wind over Texas", clock)?.title).toBe(
      "Wind over Texas"
    );
    expect(parseIntent("show me fires in California", clock)?.title).toBe(
      "Fires in California"
    );
    expect(parseIntent("earthquakes this week", clock)?.title).toBe(
      "Earthquakes this week"
    );
    expect(parseIntent("go to Everest in 3D", clock)?.title).toBe(
      "Go to Everest in 3D"
    );
  });

  it("hints when the words are not a command", () => {
    expect(askHint("make the ocean glow")).toMatch(/city/);
    expect(askHint("make it rain")).toMatch(/didn't understand/);
    expect(askHint("Paris")).toBeNull();
    expect(askHint("rain in India last monsoon")).toBeNull();
  });
});
