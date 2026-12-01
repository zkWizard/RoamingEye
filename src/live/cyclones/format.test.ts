import { describe, expect, it } from "vitest";
import { saffirSimpsonLabel, stormGlyphInk, stormMarkerColor } from "./format";

describe("stormMarkerColor", () => {
  it("follows the same wind cuts as the category label", () => {
    const cases: [number, string, string][] = [
      [20, "#3aa0ff", "Below hurricane strength"],
      [50, "#00d6cf", "Tropical storm strength"],
      [70, "#ffe14a", "Category 1 hurricane"],
      [90, "#ffc83d", "Category 2 hurricane"],
      [100, "#ff9f1a", "Category 3 hurricane"],
      [125, "#ff6a00", "Category 4 hurricane"],
      [140, "#e10600", "Category 5 hurricane"],
    ];
    for (const [knots, color, label] of cases) {
      expect(saffirSimpsonLabel(knots)).toBe(label);
      expect(
        stormMarkerColor({ classification: "HU", intensityKnots: knots })
      ).toBe(color);
    }
  });

  it("uses the classification when wind is missing", () => {
    expect(
      stormMarkerColor({ classification: "TS", intensityKnots: null })
    ).toBe("#00d6cf");
    expect(
      stormMarkerColor({ classification: "TD", intensityKnots: null })
    ).toBe("#3aa0ff");
  });

  it("picks dark ink on a light fill and white ink on a dark fill", () => {
    expect(stormGlyphInk("#ff6a00")).toBe("#14181f");
    expect(stormGlyphInk("#e10600")).toBe("#ffffff");
    expect(stormGlyphInk("#ffe14a")).toBe("#14181f");
  });
});
