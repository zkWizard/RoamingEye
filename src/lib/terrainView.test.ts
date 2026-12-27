import { describe, expect, it } from "vitest";
import { metresAboveEllipsoid } from "./cameraZoom";
import { gibsNativeMetresPerPixel } from "./tiles";
import { LAYERS } from "./timeline";
import { SHOWCASE_SPOTS } from "../wonders/showcase";
import {
  scienceDrapeAfterPhoto,
  scienceHoldForLayer,
  scienceOverlayOpacity,
  scienceShouldDrape,
  closeUpPhotoAltitude,
  closeUpPhotoWanted,
  sharpMonthOverTerrain,
  sphereStepsAside,
  type ScienceDrapeInput,
} from "./terrainView";

const ready: ScienceDrapeInput = {
  distance: 1.2,
  lat: 46,
  comparing: false,
  scienceReady: true,
  draped: false,
};

describe("scienceShouldDrape", () => {
  it("drapes a settled close view over mid-latitude land", () => {
    expect(scienceShouldDrape(ready)).toBe(true);
  });

  it("keeps the whole-planet sphere from orbit", () => {
    expect(scienceShouldDrape({ ...ready, distance: 2.4 })).toBe(false);
  });

  it("stays on the sphere near the poles, where Mercator tiles stop", () => {
    expect(scienceShouldDrape({ ...ready, lat: 80 })).toBe(false);
  });

  it("holds the drape across the boundary so the camera does not flicker", () => {
    expect(scienceShouldDrape({ ...ready, distance: 1.8 })).toBe(false);
    expect(scienceShouldDrape({ ...ready, distance: 1.8, draped: true })).toBe(
      true
    );
    expect(scienceShouldDrape({ ...ready, distance: 1.95, draped: true })).toBe(
      false
    );
  });

  it("defers to the sphere while a comparison is showing or the drape is not ready", () => {
    expect(scienceShouldDrape({ ...ready, comparing: true })).toBe(false);
    expect(scienceShouldDrape({ ...ready, scienceReady: false })).toBe(false);
  });
});

describe("scienceDrapeAfterPhoto", () => {
  it("waits until a photograph is drawn, so the sea is not left empty", () => {
    expect(scienceDrapeAfterPhoto(0)).toBe(false);
    expect(scienceDrapeAfterPhoto(1)).toBe(true);
  });
});

describe("sharpMonthOverTerrain", () => {
  const country = {
    sharpMonthOn: true,
    photoGround: false,
    inBand: true,
    monthOpacity: 1,
  };

  it("keeps the sharp month fully up at a country distance", () => {
    expect(sharpMonthOverTerrain(country)).toBe(1);
  });

  it("fades the sharp month once the photograph should show through", () => {
    expect(sharpMonthOverTerrain({ ...country, monthOpacity: 0.4 })).toBe(0.4);
    expect(sharpMonthOverTerrain({ ...country, monthOpacity: 0 })).toBe(0);
  });

  it("leaves the tiles to the toolbar from orbit, in a photo, or when they are off", () => {
    expect(sharpMonthOverTerrain({ ...country, inBand: false })).toBeNull();
    expect(sharpMonthOverTerrain({ ...country, photoGround: true })).toBeNull();
    expect(
      sharpMonthOverTerrain({ ...country, sharpMonthOn: false })
    ).toBeNull();
  });
});

describe("sphereStepsAside", () => {
  it("keeps the month up until a terrain tile exists", () => {
    expect(
      sphereStepsAside({
        comparing: false,
        inBand: true,
        studyBase: true,
        surfaceMeshes: 0,
      })
    ).toBe(false);
  });

  it("steps aside for a drawn close-up once the satellite mesh is drawn", () => {
    expect(
      sphereStepsAside({
        comparing: false,
        inBand: false,
        studyBase: true,
        surfaceMeshes: 2,
      })
    ).toBe(true);
  });

  it("leaves a comparison on the sphere", () => {
    expect(
      sphereStepsAside({
        comparing: true,
        inBand: true,
        studyBase: true,
        surfaceMeshes: 4,
      })
    ).toBe(false);
  });
});

describe("closeUpPhotoWanted", () => {
  const ready = {
    opacity: 0.1,
    wasPhoto: false,
    surfaceMeshes: 2,
    comparing: false,
  };

  it("asks for the satellite photo once a coarse month would smear", () => {
    expect(closeUpPhotoWanted(ready)).toBe(true);
    expect(closeUpPhotoWanted({ ...ready, opacity: 0.8 })).toBe(false);
  });

  it("keeps the photo until the camera has backed out", () => {
    expect(closeUpPhotoWanted({ ...ready, opacity: 0.5, wasPhoto: true })).toBe(
      true
    );
    expect(closeUpPhotoWanted({ ...ready, opacity: 0.8, wasPhoto: true })).toBe(
      false
    );
  });

  it("waits for a terrain tile, and leaves a comparison on the month", () => {
    expect(closeUpPhotoWanted({ ...ready, surfaceMeshes: 0 })).toBe(false);
    expect(closeUpPhotoWanted({ ...ready, comparing: true })).toBe(false);
  });

  it("keeps the monthly globe until the satellite picture is painted", () => {
    expect(closeUpPhotoWanted({ ...ready, photoPainted: false })).toBe(false);
    expect(
      closeUpPhotoWanted({ ...ready, photoPainted: false, wasPhoto: true })
    ).toBe(true);
    expect(closeUpPhotoWanted({ ...ready, photoPainted: true })).toBe(true);
  });

  it("keeps a coarse snow-water map on a whole-Earth view", () => {
    expect(
      closeUpPhotoWanted({ ...ready, metresPerPixel: 13_000, opacity: 0.12 })
    ).toBe(false);
    expect(
      closeUpPhotoWanted({
        ...ready,
        metresPerPixel: 13_000,
        opacity: 0.12,
        wasPhoto: true,
      })
    ).toBe(false);
  });

  it("still asks for the satellite photo once a city view would smear", () => {
    expect(
      closeUpPhotoWanted({ ...ready, metresPerPixel: 40, opacity: 0.1 })
    ).toBe(true);
    expect(
      closeUpPhotoWanted({
        ...ready,
        metresPerPixel: 1600,
        opacity: 0.5,
        wasPhoto: true,
      })
    ).toBe(true);
  });
});

describe("closeUpPhotoAltitude", () => {
  it("uses the landing height while a city flight is still coming in", () => {
    expect(closeUpPhotoAltitude(800_000, 4_000)).toBe(4_000);
    expect(closeUpPhotoAltitude(4_000, null)).toBe(4_000);
    expect(closeUpPhotoAltitude(4_000, 800_000)).toBe(4_000);
  });
});

describe("scienceOverlayOpacity", () => {
  const ndvi = {
    nativeMetresPerPixel: 978,
    viewportHeightPx: 900,
    fovDeg: 45,
  };

  it("stays opaque from orbit and gone at city scale", () => {
    expect(scienceOverlayOpacity({ ...ndvi, altitudeMetres: 2_000_000 })).toBe(
      1
    );
    expect(scienceOverlayOpacity({ ...ndvi, altitudeMetres: 150_000 })).toBe(0);
  });

  it("fades between native resolution and a quarter of it", () => {
    const mid = scienceOverlayOpacity({ ...ndvi, altitudeMetres: 500_000 });
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(1);
  });

  it("stays on when the visitor has asked to hold the data layer", () => {
    expect(
      scienceOverlayOpacity({ ...ndvi, altitudeMetres: 1_000, hold: true })
    ).toBe(1);
  });

  it("keeps daily rain painted at the rain wonder cameras", () => {
    const rainNative = gibsNativeMetresPerPixel(LAYERS.precip.wmts!);
    const rainIds = ["pacific-northwest-rain", "amazon-rain-band"] as const;
    for (const id of rainIds) {
      const spot = SHOWCASE_SPOTS.find((entry) => entry.id === id);
      expect(spot, id).toBeDefined();
      const altitude = metresAboveEllipsoid(spot!.distance, spot!.lat);
      expect(scienceHoldForLayer("precip", false, altitude), id).toBe(1);
      for (const viewportHeightPx of [800, 844]) {
        expect(
          scienceOverlayOpacity({
            nativeMetresPerPixel: rainNative,
            viewportHeightPx,
            fovDeg: 45,
            altitudeMetres: altitude,
          }),
          `${id} ${viewportHeightPx}`
        ).toBeLessThan(0.02);
        expect(
          scienceOverlayOpacity({
            nativeMetresPerPixel: rainNative,
            viewportHeightPx,
            fovDeg: 45,
            altitudeMetres: altitude,
            hold: scienceHoldForLayer("precip", false, altitude),
          }),
          `${id} ${viewportHeightPx}`
        ).toBe(1);
      }
    }
    expect(scienceHoldForLayer("precip", false, 40_000)).toBe(0);
    expect(scienceHoldForLayer("ndvi", false, 3_700_000)).toBe(false);
    expect(scienceHoldForLayer("precip", true, 40_000)).toBe(true);
  });

  it("keeps a sharper layer visible further in", () => {
    const relief = scienceOverlayOpacity({
      nativeMetresPerPixel: 31,
      viewportHeightPx: 900,
      fovDeg: 45,
      altitudeMetres: 80_000,
    });
    const coarse = scienceOverlayOpacity({
      ...ndvi,
      altitudeMetres: 80_000,
    });
    expect(relief).toBeGreaterThan(coarse);
  });
});
