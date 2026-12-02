import { describe, expect, it } from "vitest";
import {
  countryDisplayName,
  longestRingCentroid,
  pickAtlasLabels,
} from "./atlasLabels";

describe("atlas place names", () => {
  it("names the large countries and skips the rest", () => {
    expect(countryDisplayName("Canada")).toBe("Canada");
    expect(countryDisplayName("United States of America")).toBe(
      "United States"
    );
    expect(countryDisplayName("Fiji")).toBeNull();
    expect(countryDisplayName(12)).toBeNull();
  });

  it("sits the label on the longest ring, ignoring a closing repeat", () => {
    const anchor = longestRingCentroid([
      [
        [0, 0],
        [0, 1],
        [3, 1],
      ],
      [
        [-10, -10],
        [10, -10],
        [10, 10],
        [-10, 10],
        [-10, -10],
      ],
    ]);
    expect(anchor).toEqual({ lon: 0, lat: 0 });
  });

  it("keeps the name that faces the camera and drops a crowded neighbour", () => {
    const on = pickAtlasLabels(
      [
        { kind: "country", facing: 0.95, x: 100, y: 100 },
        { kind: "country", facing: 0.7, x: 120, y: 110 },
        { kind: "ocean", facing: 0.9, x: 400, y: 300 },
        { kind: "country", facing: 0.2, x: 200, y: 200 },
      ],
      { countryOpacity: 1, oceanOpacity: 0, limit: 5 }
    );
    expect(on).toEqual([true, false, false, false]);
  });

  it("hides oceans while their fade is shut", () => {
    const on = pickAtlasLabels([{ kind: "ocean", facing: 1, x: 10, y: 10 }], {
      countryOpacity: 1,
      oceanOpacity: 0,
    });
    expect(on).toEqual([false]);
  });
});
