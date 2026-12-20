import { describe, expect, it } from "vitest";
import { parseIntent } from "./intents";
import {
  isUnansweredQuestion,
  questionSearchHit,
  readPlanetQuestion,
  starterHits,
} from "./questions";

describe("readPlanetQuestion", () => {
  it("counts earthquakes today and this week", () => {
    expect(readPlanetQuestion("how many earthquakes today")).toEqual({
      kind: "quake-count",
      window: "day",
    });
    expect(readPlanetQuestion("How many quakes this week?")).toEqual({
      kind: "quake-count",
      window: "week",
    });
    expect(readPlanetQuestion("number of earthquakes")).toEqual({
      kind: "quake-count",
      window: "day",
    });
  });

  it("finds the biggest quake this week", () => {
    expect(readPlanetQuestion("biggest quake this week")).toEqual({
      kind: "quake-biggest",
      window: "week",
    });
    expect(readPlanetQuestion("largest earthquake today")).toEqual({
      kind: "quake-biggest",
      window: "day",
    });
    expect(readPlanetQuestion("strongest quake")).toEqual({
      kind: "quake-biggest",
      window: "week",
    });
  });

  it("asks where the ISS is now", () => {
    expect(readPlanetQuestion("where is the ISS now")).toEqual({ kind: "iss" });
    expect(readPlanetQuestion("where's the space station right now")).toEqual({
      kind: "iss",
    });
    expect(readPlanetQuestion("where is the ISS")).toBeNull();
  });

  it("counts fires in a place", () => {
    expect(readPlanetQuestion("how many fires in Australia")).toEqual({
      kind: "fire-count",
      place: "australia",
    });
    expect(readPlanetQuestion("how many active fires in the Amazon")).toEqual({
      kind: "fire-count",
      place: "amazon",
    });
    expect(readPlanetQuestion("fires in California")).toBeNull();
  });

  it("asks about rain and wind in a city", () => {
    expect(readPlanetQuestion("is it raining in London")).toEqual({
      kind: "rain",
      place: "london",
    });
    expect(readPlanetQuestion("wind in Chicago")).toEqual({
      kind: "wind",
      place: "chicago",
    });
    expect(readPlanetQuestion("what's the wind in Chicago")).toEqual({
      kind: "wind",
      place: "chicago",
    });
    expect(readPlanetQuestion("wind over Texas")).toBeNull();
  });

  it("asks when the sun sets", () => {
    expect(readPlanetQuestion("when is sunset in Tokyo")).toEqual({
      kind: "sunset",
      place: "tokyo",
    });
    expect(readPlanetQuestion("when does the sun set in Tokyo")).toEqual({
      kind: "sunset",
      place: "tokyo",
    });
  });

  it("compares greenness across two years", () => {
    expect(
      readPlanetQuestion("how green was the Amazon in 2005 vs 2025")
    ).toEqual({
      kind: "greenness",
      place: "amazon",
      earlierYear: 2005,
      laterYear: 2025,
    });
    expect(
      readPlanetQuestion("how green was Paris in 2020 versus 2001")
    ).toEqual({
      kind: "greenness",
      place: "paris",
      earlierYear: 2001,
      laterYear: 2020,
    });
  });

  it("leaves commands, places, and one-year comparisons alone", () => {
    expect(readPlanetQuestion("night vision")).toBeNull();
    expect(readPlanetQuestion("Paris")).toBeNull();
    expect(readPlanetQuestion("show me fires in California")).toBeNull();
    expect(readPlanetQuestion("compare Phoenix 2000 vs 2025")).toBeNull();
    expect(readPlanetQuestion("how green was Paris in 2005")).toBeNull();
  });
});

describe("unanswered questions", () => {
  it("offers examples instead of a dead end", () => {
    expect(isUnansweredQuestion("why is the ocean blue")).toBe(true);
    const hit = questionSearchHit("why is the ocean blue");
    expect(hit?.data).toEqual({
      type: "answer",
      question: { kind: "unknown" },
    });
    expect(hit?.subtitle).toBe("A few questions this can answer");
  });

  it("stays quiet while a real question is still being typed", () => {
    expect(isUnansweredQuestion("how many earth")).toBe(false);
    expect(isUnansweredQuestion("when is sun")).toBe(false);
    expect(questionSearchHit("how")).toBeNull();
  });

  it("does not steal a place or a command", () => {
    expect(isUnansweredQuestion("Paris")).toBe(false);
    expect(isUnansweredQuestion("night vision")).toBe(false);
    expect(isUnansweredQuestion("make the ocean glow")).toBe(false);
    expect(isUnansweredQuestion("how far is Paris from Sydney")).toBe(false);
  });
});

describe("starterHits", () => {
  it("leads with a short plain list", () => {
    const hits = starterHits();
    expect(hits.map((hit) => hit.title)).toEqual([
      "Hurricanes",
      "Earthquakes today",
      "Where is it night",
      "Tallest mountains",
      "Snow right now",
    ]);
    expect(hits.map((hit) => hit.group)).toEqual([
      "Try these",
      "Try these",
      "Try these",
      "Try these",
      "Try these",
    ]);
    for (const hit of hits) {
      expect(hit.title).not.toContain("\u2014");
      expect(hit.subtitle ?? "").not.toMatch(/USGS|Open-Meteo|ISS/);
    }
    expect(hits[0]?.data).toMatchObject({
      type: "overlay",
      overlayId: "cyclones",
      focus: "storm",
    });
    expect(hits[1]?.data).toMatchObject({
      type: "answer",
      question: { kind: "quake-count", window: "day" },
    });
    expect(hits[4]?.data).toMatchObject({
      type: "layer",
      layerId: "snow",
      focus: "snow",
    });
  });
});

describe("question rows", () => {
  it("answers wind in a city and still flies wind over a region", () => {
    const wind = questionSearchHit("wind in Chicago");
    expect(wind?.data).toEqual({
      type: "answer",
      question: { kind: "wind", place: "chicago" },
    });
    expect(wind?.title).toBe("Wind in Chicago");
    expect(parseIntent("wind in Chicago")).toBeNull();
    expect(parseIntent("wind over Texas")?.data).toMatchObject({
      type: "overlay",
      overlayId: "weather",
    });
  });

  it("counts earthquakes today without taking the week overlay", () => {
    expect(questionSearchHit("earthquakes today")?.data).toMatchObject({
      type: "answer",
      question: { kind: "quake-count", window: "day" },
    });
    expect(questionSearchHit("earthquakes this week")).toBeNull();
  });

  it("keeps where is the ISS on the follow command", () => {
    expect(questionSearchHit("where is the ISS")).toBeNull();
    expect(parseIntent("where is the ISS")?.data).toMatchObject({
      type: "satellite",
    });
    expect(questionSearchHit("where is the ISS now")?.title).toBe(
      "Where is the space station now"
    );
  });
});
