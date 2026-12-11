import { describe, expect, it } from "vitest";
import {
  plainPlateBoundaryLabel,
  plainPlateSegmentLabel,
} from "./platePlainLabel";
import { PLATE_EDGE_WORDS } from "./plateStyle";
import type { PlateBoundary } from "./plates";

const boundary = (name: string): PlateBoundary => ({ name, points: [] });

describe("plain plate labels", () => {
  it("names the two plates in a sentence", () => {
    expect(plainPlateBoundaryLabel("AF-AN")).toBe(
      "Where the Africa plate meets the Antarctica plate"
    );
  });

  it("says which plate goes under, without the catalogue code", () => {
    expect(plainPlateBoundaryLabel("AM/PS")).toBe(
      "Where the Philippine Sea plate goes under the Amur plate"
    );
    expect(plainPlateBoundaryLabel("AN\\AF")).toBe(
      "Where the Antarctica plate goes under the Africa plate"
    );
  });

  it("uses the same short sentence when the source has no pair", () => {
    expect(plainPlateBoundaryLabel(null)).toBe(PLATE_EDGE_WORDS);
    expect(plainPlateBoundaryLabel("AFAN")).toBe(PLATE_EDGE_WORDS);
  });

  it("keeps catalogue codes and dashes out of the sentence", () => {
    for (const name of ["AF-AN", "AM/PS", "AN\\AF", null, "ZZ-AN"]) {
      const text = plainPlateBoundaryLabel(name);
      expect(text).not.toMatch(/PB2002|subduct|delimiter|\u2014|\u2013/);
    }
  });

  it("resolves a rendered segment back to that sentence", () => {
    const boundaries = [boundary("PA-NZ")];
    expect(plainPlateSegmentLabel(boundaries, [0], 0)).toBe(
      "Where the Pacific plate meets the Nazca plate"
    );
    expect(plainPlateSegmentLabel(boundaries, [0], 1)).toBeUndefined();
    expect(plainPlateSegmentLabel(boundaries, [0], -1)).toBeUndefined();
  });
});
