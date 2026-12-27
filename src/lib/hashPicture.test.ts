import { describe, expect, it } from "vitest";
import { hashPictureFields, photoShowingOnDock } from "./hashPicture";
import { decodeViewState, encodeViewState } from "./viewState";

describe("hashPictureFields", () => {
  it("keeps the science layer when that colour is on the globe", () => {
    expect(hashPictureFields({ layer: "ndvi", photoShowing: false })).toEqual({
      layer: "ndvi",
    });
  });

  it("marks a city close-up as the satellite photo", () => {
    expect(hashPictureFields({ layer: "ndvi", photoShowing: true })).toEqual({
      photo: true,
    });
  });

  it("round-trips a Tokyo close-up so reload opens the satellite photo", () => {
    const fields = hashPictureFields({ layer: "ndvi", photoShowing: true });
    const hash = encodeViewState({
      ...fields,
      camera: { lat: 35.68, lon: 139.76, alt: 0.04 },
    });
    expect(hash).toContain("photo=1");
    expect(hash).not.toContain("layer=ndvi");
    expect(hash).not.toContain("layer=");
    expect(decodeViewState(`#${hash}`).photo).toBe(true);
    expect(decodeViewState(`#${hash}`).layer).toBeUndefined();
    expect(decodeViewState("#layer=ndvi&photo=1").photo).toBe(true);
  });
});

describe("photoShowingOnDock", () => {
  it("treats a close city photo as the displayed picture", () => {
    expect(
      photoShowingOnDock({
        photoBase: false,
        closePhoto: true,
        satelliteDock: false,
        linkedPhoto: false,
      })
    ).toBe(true);
  });

  it("leaves Greenery as the picture on a whole-Earth view", () => {
    expect(
      photoShowingOnDock({
        photoBase: false,
        closePhoto: false,
        satelliteDock: false,
        linkedPhoto: false,
      })
    ).toBe(false);
  });
});
