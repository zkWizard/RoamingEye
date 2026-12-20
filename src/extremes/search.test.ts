import { describe, expect, it } from "vitest";
import { matchExtremesSearch } from "./search";

describe("extremes search matching", () => {
  it("opens the showcase for everyday extremes queries", () => {
    for (const query of ["earth extremes", "extremes", "earth's extremes"]) {
      const hits = matchExtremesSearch(query);
      expect(hits[0]?.data).toEqual({ type: "extremes" });
    }
  });

  it("opens the matching record for hottest, deepest, and highest queries", () => {
    expect(matchExtremesSearch("hottest place")[0]?.data).toEqual({
      type: "extremes",
      extremeId: "death-valley",
    });
    expect(matchExtremesSearch("deepest ocean")[0]?.data).toEqual({
      type: "extremes",
      extremeId: "mariana",
    });
    expect(matchExtremesSearch("highest mountain")[0]?.data).toEqual({
      type: "extremes",
      extremeId: "everest",
    });
  });

  it("matches a place name and ignores unrelated queries", () => {
    expect(matchExtremesSearch("Point Nemo")[0]?.data).toEqual({
      type: "extremes",
      extremeId: "point-nemo",
    });
    expect(matchExtremesSearch("Paris")).toEqual([]);
  });
});
