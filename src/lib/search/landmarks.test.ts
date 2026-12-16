import { describe, expect, it } from "vitest";
import { matchLandmarks } from "./landmarks";

describe("matchLandmarks", () => {
  it("finds a landmark from part of its name", () => {
    const hits = matchLandmarks("eiffel");
    expect(hits[0]?.title).toBe("Eiffel Tower");
    expect(hits[0]?.data).toMatchObject({
      type: "place",
      lat: 48.8584,
      lon: 2.2945,
    });
    expect(hits[0]?.subtitle).toMatch(/Paris/);
  });

  it("does not treat a city name as a landmark", () => {
    expect(matchLandmarks("Paris")).toEqual([]);
    expect(matchLandmarks("Quito")).toEqual([]);
  });

  it("keeps the words free of a dash used as a pause", () => {
    for (const hit of matchLandmarks("mount")) {
      expect(hit.title).not.toContain("\u2014");
      expect(hit.subtitle ?? "").not.toContain("\u2014");
    }
  });
});
