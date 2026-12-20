import { describe, expect, it } from "vitest";
import {
  isClimatePlaceQuery,
  isComparePlacesTrigger,
  parseEverydayPlaces,
} from "./comparePlacesQuery";
import { comparisonSearchProvider } from "./thenNowSearch";

describe("parseEverydayPlaces", () => {
  it("reads X vs Y, versus, and compare X and Y", () => {
    expect(parseEverydayPlaces("Paris vs Tokyo")).toEqual({
      placeA: "Paris",
      placeB: "Tokyo",
    });
    expect(parseEverydayPlaces("Austin vs Miami")).toEqual({
      placeA: "Austin",
      placeB: "Miami",
    });
    expect(parseEverydayPlaces("Paris versus Tokyo")).toEqual({
      placeA: "Paris",
      placeB: "Tokyo",
    });
    expect(parseEverydayPlaces("compare New York and London")).toEqual({
      placeA: "New York",
      placeB: "London",
    });
    expect(parseEverydayPlaces("compare Austin with Miami")).toEqual({
      placeA: "Austin",
      placeB: "Miami",
    });
  });

  it("leaves climate comparisons and month swipes alone", () => {
    expect(parseEverydayPlaces("Houston vs Austin rainfall")).toBeNull();
    expect(parseEverydayPlaces("Houston vs Austin rainfall 2026")).toBeNull();
    expect(parseEverydayPlaces("Amazon 2005 vs 2020")).toBeNull();
    expect(parseEverydayPlaces("Quito")).toBeNull();
    expect(parseEverydayPlaces("Paris vs Paris")).toBeNull();
    expect(isClimatePlaceQuery("Houston vs Austin heat")).toBe(true);
    expect(isClimatePlaceQuery("Paris vs Tokyo")).toBe(false);
  });

  it("recognizes the Compare places command", () => {
    expect(isComparePlacesTrigger("Compare places")).toBe(true);
    expect(isComparePlacesTrigger("compare two cities")).toBe(true);
    expect(isComparePlacesTrigger("Paris vs Tokyo")).toBe(false);
  });
});

describe("comparison search rows", () => {
  const provider = comparisonSearchProvider();

  it("offers an everyday card for Paris vs Tokyo", async () => {
    const hits = await provider.search("Paris vs Tokyo");
    expect(hits).toHaveLength(1);
    expect(hits[0]?.data).toMatchObject({
      type: "compare-places",
      placeA: "Paris",
      placeB: "Tokyo",
    });
    expect(hits[0]?.title).toBe("Paris vs Tokyo");
  });

  it("keeps Houston vs Austin rainfall on the climate card", async () => {
    const hits = await provider.search("Houston vs Austin rainfall");
    expect(hits[0]?.data.type).toBe("place-compare");
  });

  it("suggests Compare places on an empty field", async () => {
    const hits = await provider.suggest?.();
    expect(hits?.[0]?.title).toBe("Compare places");
    expect(hits?.[0]?.data.type).toBe("compare-places");
  });
});
