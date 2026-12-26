import { describe, expect, it } from "vitest";
import { photoCoverReady } from "./photoCover";

describe("photoCoverReady", () => {
  it("keeps the globe up until a terrain tile has the satellite picture", () => {
    expect(
      photoCoverReady({
        photoBase: true,
        surfaceMeshes: 0,
        photoPainted: false,
      })
    ).toBe(false);
    expect(
      photoCoverReady({
        photoBase: true,
        surfaceMeshes: 2,
        photoPainted: false,
      })
    ).toBe(false);
  });

  it("lets the photo take the ground once that picture is painted", () => {
    expect(
      photoCoverReady({
        photoBase: true,
        surfaceMeshes: 2,
        photoPainted: true,
      })
    ).toBe(true);
  });

  it("does not hide the globe when the visit is not a photo", () => {
    expect(
      photoCoverReady({
        photoBase: false,
        surfaceMeshes: 2,
        photoPainted: true,
      })
    ).toBe(false);
  });
});
