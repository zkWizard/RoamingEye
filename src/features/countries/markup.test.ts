import { describe, expect, it } from "vitest";
import { findCountry } from "./lookup";
import { renderCountryDrawer } from "./markup";

describe("country card rendering", () => {
  it("invites a first tap before any country is chosen", () => {
    const html = renderCountryDrawer({
      query: "",
      matches: [],
      selected: null,
      continent: null,
      now: new Date("2026-12-20T12:00:00Z"),
      peek: false,
    });
    expect(html).toContain("Pick a country to see it on the globe.");
    expect(html).toContain("Try one of these");
    expect(html).toContain("Japan");
    expect(html).toContain("Egypt");
    expect(html).toContain("Brazil");
    expect(html).toContain("France");
    expect(html).toContain("Australia");
    expect(html).toContain("Kenya");
    expect(html).toContain("Find a country");
    expect(html).not.toContain("Fly to capital");
    expect(html).not.toContain('role="listitem"');
    expect(html.includes("\u2014")).toBe(false);
  });

  it("shows search matches under the find box", () => {
    const nigeria = findCountry("Nigeria");
    expect(nigeria).not.toBeNull();
    const html = renderCountryDrawer({
      query: "Nigeria",
      matches: [nigeria!],
      selected: null,
      continent: null,
      now: new Date("2026-12-20T12:00:00Z"),
      peek: false,
    });
    expect(html).toContain('data-country-id="nigeria"');
    expect(html.indexOf("data-country-search")).toBeLessThan(
      html.indexOf('data-country-id="nigeria"')
    );
    expect(html).not.toContain("Try one of these");
    expect(html).not.toContain("data-continent");
  });

  it("shows everyday facts and a clear way to see the country", () => {
    const japan = findCountry("Japan");
    expect(japan).not.toBeNull();
    const html = renderCountryDrawer({
      query: "",
      matches: [],
      selected: japan!,
      continent: null,
      now: new Date("2026-12-20T12:00:00Z"),
      peek: false,
    });
    expect(html).toContain("Japan");
    expect(html).toContain("country-explorer__identity");
    expect(html).toContain("East Asia");
    expect(html).toContain("See Japan");
    expect(html).toContain("See Tokyo up close");
    expect(html.indexOf("data-country-search")).toBeLessThan(
      html.indexOf("country-explorer__card")
    );
    expect(html).toContain("Pick another country");
    expect(html).toContain("data-continent");
    expect(html).toContain("Share this spot");
    expect(html).toContain("See it over time");
    expect(html).toContain("9:00 pm");
    expect(html).toContain("124 million");
    expect(html).toContain("Japanese");
    expect(html).toContain("Money: yen.");
    expect(html).toContain("Surprise me");
    expect(html).toContain("Find a country");
    expect(html).not.toContain("largest city");
    expect(html.includes("\u2014")).toBe(false);
  });

  it("lets a picked country shrink so the globe can show", () => {
    const japan = findCountry("Japan");
    const html = renderCountryDrawer({
      query: "",
      matches: [],
      selected: japan!,
      continent: null,
      now: new Date("2026-12-20T12:00:00Z"),
      peek: true,
    });
    expect(html).toContain("Show facts");
    expect(html).not.toContain("Find a country");
    expect(html).not.toContain("124 million");
  });
});
