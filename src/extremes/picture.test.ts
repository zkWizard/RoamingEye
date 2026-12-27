import { describe, expect, it } from "vitest";
import { extremePictureBbox, extremePictureUrl } from "./picture";

describe("extreme pictures", () => {
  it("builds a south, west, north, east box around the place", () => {
    expect(
      extremePictureBbox({
        lat: 28,
        lon: 87,
        halfDeg: 1,
        kind: "photo",
      })
    ).toBe("27,85.4,29,88.6");
  });

  it("asks NASA for a cloud free photo, or relief when the land shape matters", () => {
    const photo = extremePictureUrl({
      lat: 36.46,
      lon: -116.87,
      halfDeg: 1.8,
      kind: "photo",
    });
    expect(photo).toContain("BlueMarble_ShadedRelief_Bathymetry");
    expect(photo).toContain("BBOX=");
    const relief = extremePictureUrl({
      lat: 5.97,
      lon: -62.54,
      halfDeg: 0.4,
      kind: "relief",
    });
    expect(relief).toContain("ASTER_GDEM_Color_Shaded_Relief");
  });
});
