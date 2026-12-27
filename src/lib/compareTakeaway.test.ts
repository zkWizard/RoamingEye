import { describe, expect, it } from "vitest";
import { compareTakeaway, weatherCompareTakeaway } from "./compareTakeaway";

describe("compareTakeaway", () => {
  it("says who got more rain, with inches beside millimetres", () => {
    const text = compareTakeaway({
      placeA: "Houston",
      placeB: "Austin",
      layer: "precip",
      monthLabel: "November 2026",
      valueA: 79,
      valueB: 32,
    });
    expect(text).toContain("more rain than Austin");
    expect(text).toContain("November 2026");
    expect(text).toContain("79 mm");
    expect(text).toContain("3.1 in");
    expect(text).toContain("32 mm");
    expect(text).toContain("1.3 in");
    expect(text).not.toContain("\u2014");
  });

  it("keeps a small rain gap as about the same", () => {
    const text = compareTakeaway({
      placeA: "Houston",
      placeB: "Austin",
      layer: "precip",
      monthLabel: "August 2026",
      valueA: 80,
      valueB: 70,
    });
    expect(text).toContain("about the same rain");
    expect(text).not.toContain("times more rain");
  });

  it("says who was warmer, with Fahrenheit beside Celsius", () => {
    const text = compareTakeaway({
      placeA: "Miami",
      placeB: "Reykjavik",
      layer: "lst",
      monthLabel: "November 2026",
      valueA: 24,
      valueB: 2,
    });
    expect(text).toContain("Miami was about");
    expect(text).toContain("warmer than Reykjavik");
    expect(text).toContain("24\u00b0C");
    expect(text).toContain("75\u00b0F");
    expect(text).toContain("2\u00b0C");
    expect(text).toContain("36\u00b0F");
    expect(text).toContain("22\u00b0C (39\u00b0F)");
    expect(text).not.toContain("\u2014");
  });

  it("talks about greenery without a science index", () => {
    const text = compareTakeaway({
      placeA: "Phoenix",
      placeB: "Seattle",
      layer: "ndvi",
      monthLabel: "August 2026",
      valueA: 0.22,
      valueB: 0.61,
    });
    expect(text).toBe("Seattle looks greener than Phoenix in August 2026.");
    expect(text).not.toContain("NDVI");
    expect(text).not.toContain("0.22");
  });

  it("names a missing reading instead of guessing", () => {
    expect(
      compareTakeaway({
        placeA: "Houston",
        placeB: "Austin",
        layer: "precip",
        monthLabel: "November 2026",
        valueA: 40,
        valueB: null,
      })
    ).toContain("Austin has no rain reading");
    expect(
      compareTakeaway({
        placeA: "London",
        placeB: "Tokyo",
        layer: "lst",
        monthLabel: "July 2026",
        valueA: null,
        valueB: null,
      })
    ).toContain("not in for July 2026");
  });
});

describe("weatherCompareTakeaway", () => {
  it("says who is warmer right now in both units", () => {
    const text = weatherCompareTakeaway("Paris", 7, "Tokyo", 12);
    expect(text).toContain("Tokyo is warmer than Paris");
    expect(text).toContain("12\u00b0C");
    expect(text).toContain("54\u00b0F");
    expect(text).toContain("7\u00b0C");
    expect(text).toContain("45\u00b0F");
    expect(text).not.toContain("\u2014");
  });

  it("calls a tiny gap about the same", () => {
    expect(weatherCompareTakeaway("Austin", 20, "Miami", 20.2)).toContain(
      "about the same"
    );
  });
});
