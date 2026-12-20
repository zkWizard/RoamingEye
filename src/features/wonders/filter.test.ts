import { describe, expect, it } from "vitest";
import { WONDER_PLACES } from "./catalog";
import { WONDER_FILTERS } from "./copy";
import { filterWonders, isWonderFilter } from "./filter";

describe("wonders filters", () => {
  it("knows the five everyday pills", () => {
    expect(WONDER_FILTERS.map((filter) => filter.label)).toEqual([
      "All",
      "Mountains and canyons",
      "Coast and reefs",
      "Ancient sites",
      "Wildlife and forests",
    ]);
    expect(isWonderFilter("coast")).toBe(true);
    expect(isWonderFilter("cities")).toBe(false);
  });

  it("returns every place for All", () => {
    expect(filterWonders("all")).toHaveLength(WONDER_PLACES.length);
  });

  it("keeps only the chosen kind, and covers every place", () => {
    const mountains = filterWonders("mountains");
    const coast = filterWonders("coast");
    const ancient = filterWonders("ancient");
    const wildlife = filterWonders("wildlife");
    expect(mountains.every((place) => place.category === "mountains")).toBe(
      true
    );
    expect(coast.some((place) => place.name === "Great Barrier Reef")).toBe(
      true
    );
    expect(ancient.some((place) => place.name === "Machu Picchu")).toBe(true);
    expect(wildlife.some((place) => place.name === "Serengeti")).toBe(true);
    expect(
      mountains.length + coast.length + ancient.length + wildlife.length
    ).toBe(WONDER_PLACES.length);
    expect(mountains.length).toBeGreaterThan(0);
    expect(coast.length).toBeGreaterThan(0);
    expect(ancient.length).toBeGreaterThan(0);
    expect(wildlife.length).toBeGreaterThan(0);
  });
});
