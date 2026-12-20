import { describe, expect, it } from "vitest";
import { catalogFromJson, matchPlaces } from "./catalog";
import { matchLandmarks } from "./landmarks";
import { parseIntent } from "./intents";
import { questionSearchHit } from "./questions";
import { eventSearchProvider } from "../eventSearch";

describe("searches a visitor actually types", () => {
  it("opens day and night from a plain sunset search", () => {
    const sunset = parseIntent("where is it sunset right now");
    expect(sunset?.data).toMatchObject({ type: "day-night" });
    expect(sunset?.title).toBe("Day and night");
    const mode = parseIntent("day and night");
    expect(mode?.data).toMatchObject({ type: "day-night" });
  });

  it("treats where is it night right now as the dark side", () => {
    const hit = parseIntent("where is it night right now");
    expect(hit?.data.type).toBe("night");
    expect(hit?.title).toBe("Where is it night");
    expect(hit?.data.type).not.toBe("fly-query");
    expect(hit?.title).not.toMatch(/Go to/);
  });

  it("turns volcanoes on instead of listing parks", () => {
    const hit = parseIntent("volcanoes");
    expect(hit?.title).toBe("Volcanoes");
    expect(hit?.data).toMatchObject({
      type: "overlay",
      overlayId: "volcanoes",
    });
    expect(hit?.subtitle ?? "").not.toMatch(/park|1961/i);
  });

  it("keeps the word hurricane and does not talk about glare", () => {
    const hit = parseIntent("hurricanes");
    expect(hit?.title).toBe("Hurricanes");
    expect(hit?.subtitle).toBe("Storms on the ocean right now");
    expect(hit?.data).toMatchObject({
      type: "overlay",
      overlayId: "cyclones",
      focus: "storm",
    });
    expect(`${hit?.title} ${hit?.subtitle}`).not.toMatch(/glare|Cyclones/);
  });

  it("flies to the Eiffel Tower from a short landmark row", () => {
    const hit = matchLandmarks("Eiffel Tower")[0];
    expect(hit?.title).toBe("Eiffel Tower");
    expect(hit?.subtitle).toBe("A landmark in Paris");
    expect(hit?.data).toMatchObject({
      type: "place",
      lat: 48.8584,
      lon: 2.2945,
    });
    expect(hit?.subtitle ?? "").not.toMatch(/Avenue|postcode|75007/i);
  });

  it("treats a country as a place so the card can open", () => {
    const catalog = catalogFromJson({
      cities: [],
      countries: {
        type: "FeatureCollection",
        features: [
          {
            type: "Feature",
            properties: { name: "France" },
            geometry: {
              type: "Polygon",
              coordinates: [
                [
                  [-5, 42],
                  [8, 42],
                  [8, 51],
                  [-5, 51],
                  [-5, 42],
                ],
              ],
            },
          },
        ],
      },
      states: { type: "FeatureCollection", features: [] },
      volcanoes: [],
    });
    const hit = matchPlaces(catalog.countries, "France", "Countries")[0];
    expect(hit?.title).toBe("France");
    expect(hit?.subtitle).toBe("Country");
    expect(hit?.data).toMatchObject({ type: "place", name: "France" });
  });

  it("does not wait on the event file before showing places", () => {
    expect(eventSearchProvider().defer).toBe(true);
  });

  it("answers earthquakes today and still leaves this week as the map", () => {
    expect(questionSearchHit("earthquakes today")?.data).toMatchObject({
      type: "answer",
      question: { kind: "quake-count", window: "day" },
    });
    expect(parseIntent("earthquakes this week")?.data).toMatchObject({
      type: "overlay",
      overlayId: "quakes",
    });
  });
});
