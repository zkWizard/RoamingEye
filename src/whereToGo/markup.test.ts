import { describe, expect, it } from "vitest";
import { climateForMonth, DESTINATIONS } from "./catalog";
import { formatTempRange } from "./copy";
import { pickPlaces } from "./filter";
import { renderWhereToGoDrawer, renderWhereToGoLanding } from "./markup";

describe("where to go drawer rendering", () => {
  it("shows months, mood chips, reasons, and fly buttons", () => {
    const places = pickPlaces(12, "warm");
    const html = renderWhereToGoDrawer({
      month: 12,
      mood: "warm",
      places,
    });
    expect(html).toContain("Where should I go?");
    expect(html).toContain("Pick a month or a mood, then fly there.");
    expect(html).toContain('data-month="12"');
    expect(html).toContain('data-month="12" aria-pressed="true"');
    expect(html).toContain(">Warm</button>");
    expect(html).toContain(">Mild</button>");
    expect(html).toContain(">Snowy</button>");
    expect(html).toContain(">Dry</button>");
    expect(html).toContain(">Cool</button>");
    expect(html).toContain("Fly there");
    expect(html).toContain("Highs ");
    expect(html).toContain("°F");
    expect(html).toContain("°C");
    expect(html).toContain(places[0].destination.city);
    expect(html).toContain(places[0].climate.note);
    expect(html).toContain("places for December");
    expect(html).not.toContain("15 places");
    expect(html).not.toContain("\u2014");
    expect(html).not.toContain('aria-label="Fly to');
    expect((html.match(/data-fly="/g) ?? []).length).toBe(places.length);
    expect(places.length).toBeLessThanOrEqual(5);
  });

  it("keeps the reason and temperatures in the card text", () => {
    const places = pickPlaces(12, "warm");
    const html = renderWhereToGoDrawer({
      month: 12,
      mood: "warm",
      places,
    });
    const first = places[0];
    expect(html).toContain(first.climate.note);
    expect(html).toContain(
      formatTempRange(first.climate.highC, first.climate.lowC)
    );
    expect(html).toContain("where-to-go__note");
    expect(html).toContain("where-to-go__temps");
  });

  it("shows Singapore once when the country repeats the name", () => {
    const singapore = DESTINATIONS.find((place) => place.id === "singapore");
    expect(singapore).toBeDefined();
    const html = renderWhereToGoDrawer({
      month: 7,
      mood: "warm",
      places: [
        {
          destination: singapore!,
          climate: climateForMonth(singapore!, 7),
          score: 1,
        },
      ],
    });
    expect(html).toContain(">Singapore</span>");
    expect(html).not.toContain("Singapore, Singapore");
  });

  it("filters rendered cards to the chosen mood", () => {
    const html = renderWhereToGoDrawer({
      month: 1,
      mood: "snow",
      places: pickPlaces(1, "snow"),
    });
    expect(html).toContain("Quebec City");
    expect(html).not.toContain("Bangkok");
    expect(html).toContain('data-mood="snow" aria-pressed="true"');
  });

  it("shows a plain empty line when nothing matches", () => {
    const html = renderWhereToGoDrawer({
      month: 7,
      mood: "snow",
      places: [],
    });
    expect(html).toContain("No close matches");
    expect(html).not.toContain("Fly there");
  });

  it("names the landing place and offers a way back", () => {
    const html = renderWhereToGoLanding({
      city: "Male",
      country: "Maldives",
      note: "Holiday sun with a few short showers.",
      highC: 30,
      lowC: 25,
    });
    expect(html).toContain("You are in Male, Maldives");
    expect(html).toContain("Holiday sun with a few short showers.");
    expect(html).toContain("Highs 86°F (30°C), lows 77°F (25°C)");
    expect(html).toContain("Back to places");
    expect(html).toContain("data-back-finder");
    expect(html).not.toContain("\u2014");
  });

  it("writes temperatures in Fahrenheit and Celsius", () => {
    expect(formatTempRange(28, 20)).toBe("Highs 82°F (28°C), lows 68°F (20°C)");
  });
});
