import { describe, expect, it } from "vitest";
import {
  allCountries,
  continentsCovered,
  findCountry,
  flagEmoji,
  formatPopulation,
  nextCountry,
  randomCountry,
  searchCountries,
  starterCountries,
} from "./lookup";

describe("country lookup", () => {
  it("covers 60 or more countries on every inhabited continent", () => {
    expect(allCountries().length).toBeGreaterThanOrEqual(60);
    expect(continentsCovered()).toEqual([
      "Africa",
      "Asia",
      "Europe",
      "North America",
      "South America",
      "Oceania",
    ]);
  });

  it("finds a country by name, alias, or catalog title", () => {
    expect(findCountry("France")?.capital).toBe("Paris");
    expect(findCountry("japan")?.id).toBe("japan");
    expect(findCountry("USA")?.name).toBe("United States");
    expect(findCountry("United States of America")?.id).toBe("united-states");
    expect(findCountry("UK")?.capital).toBe("London");
    expect(findCountry("not a country")).toBeNull();
  });

  it("builds a flag emoji from the country code", () => {
    expect(flagEmoji("JP")).toBe("🇯🇵");
    expect(flagEmoji("fr")).toBe("🇫🇷");
    expect(flagEmoji("J")).toBe("");
  });

  it("writes population in plain millions and billions", () => {
    expect(formatPopulation(124_000_000)).toBe("124 million");
    expect(formatPopulation(5_200_000)).toBe("5.2 million");
    expect(formatPopulation(1_410_000_000)).toBe("1.4 billion");
    expect(formatPopulation(1_450_000_000)).toBe("1.5 billion");
    expect(formatPopulation(930_000)).toBe("930 thousand");
  });
});

describe("country search matching", () => {
  it("matches a country name prefix and a capital city", () => {
    const japan = searchCountries("jap");
    expect(japan[0]?.id).toBe("japan");
    const cairo = searchCountries("cairo");
    expect(cairo.some((country) => country.id === "egypt")).toBe(true);
  });

  it("matches an everyday alias and ignores a blank query", () => {
    expect(searchCountries("uae")[0]?.id).toBe("united-arab-emirates");
    expect(searchCountries("").length).toBe(allCountries().length);
    expect(searchCountries("zzzz")).toEqual([]);
  });

  it("offers six starter countries for a first tap", () => {
    expect(starterCountries().map((country) => country.id)).toEqual([
      "japan",
      "egypt",
      "brazil",
      "france",
      "australia",
      "kenya",
    ]);
  });

  it("walks to the next country and picks a different random one", () => {
    const first = allCountries()[0]!;
    const second = allCountries()[1]!;
    expect(nextCountry(first.id).id).toBe(second.id);
    expect(randomCountry(first.id, allCountries(), () => 0).id).not.toBe(
      first.id
    );
  });
});
