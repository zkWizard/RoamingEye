import { describe, expect, it } from "vitest";
import { findCountry } from "./lookup";
import { renderCountryDrawer } from "./markup";

describe("country card rendering", () => {
  it("shows everyday facts and the browse controls", () => {
    const japan = findCountry("Japan");
    expect(japan).not.toBeNull();
    const html = renderCountryDrawer({
      query: "",
      matches: japan ? [japan] : [],
      selected: japan!,
      now: new Date("2026-12-20T12:00:00Z"),
    });
    expect(html).toContain("Japan");
    expect(html).toContain("country-explorer__identity");
    expect(html).toContain("East Asia");
    expect(html).toContain("Tokyo");
    expect(html).toContain("Fly to capital");
    expect(html).toContain("Share this spot");
    expect(html).toContain("See it over time");
    expect(html).toContain("9:00 pm in Tokyo");
    expect(html).toContain("124 million");
    expect(html).toContain("Japanese");
    expect(html).toContain("Yen");
    expect(html).toContain("What it is known for");
    expect(html).toContain("Next country");
    expect(html).toContain("Random country");
    expect(html).toContain("Find a country");
    expect(html.includes("\u2014")).toBe(false);
  });
});
