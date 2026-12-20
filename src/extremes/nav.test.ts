import { describe, expect, it } from "vitest";
import { EARTH_EXTREMES } from "./data";
import { filterExtremes, randomExtreme, stepExtreme } from "./nav";

describe("extremes category filtering", () => {
  it("returns the full catalog for all", () => {
    expect(filterExtremes("all")).toHaveLength(EARTH_EXTREMES.length);
  });

  it("keeps only the chosen category", () => {
    const cold = filterExtremes("cold");
    expect(cold.length).toBeGreaterThan(1);
    expect(cold.every((extreme) => extreme.category === "cold")).toBe(true);
    expect(cold.map((extreme) => extreme.id)).toEqual(
      expect.arrayContaining(["oymyakon", "vostok", "commonwealth-bay"])
    );
  });
});

describe("extremes navigation", () => {
  const list = filterExtremes("all");

  it("steps forward and back, wrapping at the ends", () => {
    expect(stepExtreme(list, "everest", 1)?.id).toBe("mariana");
    expect(stepExtreme(list, "everest", -1)?.id).toBe("inga-falls");
    expect(stepExtreme(list, "inga-falls", 1)?.id).toBe("everest");
  });

  it("stays inside a filtered list", () => {
    const cold = filterExtremes("cold");
    expect(stepExtreme(cold, "oymyakon", 1)?.id).toBe("vostok");
    expect(stepExtreme(cold, "commonwealth-bay", 1)?.id).toBe("oymyakon");
  });

  it("picks a random stop that is not the current one", () => {
    const next = randomExtreme(list, "everest", () => 0);
    expect(next?.id).not.toBe("everest");
    expect(list.some((extreme) => extreme.id === next?.id)).toBe(true);
  });
});
