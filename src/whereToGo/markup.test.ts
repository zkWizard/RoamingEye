import { describe, expect, it } from "vitest";
import { formatTempRange } from "./copy";
import { rankPlaces } from "./filter";
import { renderWhereToGoDrawer } from "./markup";

describe("where to go drawer rendering", () => {
  it("shows months, mood chips, temperatures, and fly buttons", () => {
    const places = rankPlaces(12, "warm").slice(0, 3);
    const html = renderWhereToGoDrawer({
      month: 12,
      mood: "warm",
      places,
    });
    expect(html).toContain("Where should I go?");
    expect(html).toContain('data-month="12"');
    expect(html).toContain('data-month="12" aria-pressed="true"');
    expect(html).toContain("Warm &amp; sunny");
    expect(html).toContain("Mild &amp; pleasant");
    expect(html).toContain("Snowy &amp; cozy");
    expect(html).toContain("Dry &amp; clear");
    expect(html).toContain("Cool escape");
    expect(html).toContain("Fly there");
    expect(html).toContain("Highs ");
    expect(html).toContain("°F");
    expect(html).toContain("°C");
    expect(html).toContain(places[0].destination.city);
    expect(html).not.toContain("\u2014");
  });

  it("filters rendered cards to the chosen mood", () => {
    const html = renderWhereToGoDrawer({
      month: 1,
      mood: "snow",
      places: rankPlaces(1, "snow"),
    });
    expect(html).toContain("Reykjavik");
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

  it("writes temperatures in Fahrenheit and Celsius", () => {
    expect(formatTempRange(28, 20)).toBe("Highs 82°F (28°C), lows 68°F (20°C)");
  });
});
