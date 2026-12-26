import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildColormapLut, hexToRgb, invertColormap } from "./probe";
import { LEGENDS } from "./legend";
import {
  displayRgb,
  NIGHT_CITY_CORE_LO,
  NIGHT_CITY_DAY_CUTOFF,
  MAP_NIGHT_FLOOR,
  NIGHT_CITY_GAIN,
  NIGHT_CITY_TEXEL_FADE_HI,
  NIGHT_FLOOR,
  OCEAN_ALBEDO,
  SCIENCE_NIGHT_FLOOR,
  TERMINATOR_HI,
  TERMINATOR_LO,
  LIMB_FLOOR_PHOTO,
  LIMB_FLOOR_SCIENCE,
  limbFactor,
  oceanSheenAmount,
  nightLightsSurfaceUnshaded,
  photoLimbGlsl,
  realLightGlsl,
  smoothstep,
  surfaceDisplayMode,
  waterMask,
} from "./realLight";

const NDVI_GREEN = hexToRgb("#126e01");

function unit(rgb: { r: number; g: number; b: number }) {
  return { r: rgb.r / 255, g: rgb.g / 255, b: rgb.b / 255 };
}

function bytes(rgb: { r: number; g: number; b: number }) {
  return {
    r: Math.round(rgb.r * 255),
    g: Math.round(rgb.g * 255),
    b: Math.round(rgb.b * 255),
  };
}

describe("Night lights surface shading", () => {
  it("leaves Night lights unshaded and restores sunlight on every other layer", () => {
    expect(nightLightsSurfaceUnshaded("nightlights")).toBe(true);
    expect(surfaceDisplayMode("nightlights", true)).toBe("flat");
    expect(surfaceDisplayMode("nightlights", false)).toBe("flat");
    for (const layer of [
      "ndvi",
      "precip",
      "sst",
      "snow",
      "lst",
      "terrain",
    ] as const) {
      expect(nightLightsSurfaceUnshaded(layer)).toBe(false);
      expect(surfaceDisplayMode(layer, true)).toBe("shaded");
      expect(surfaceDisplayMode(layer, false)).toBe("flat");
    }
  });

  it("keeps a dark sea dark and a city bright when Night lights stays flat", () => {
    const sea = { r: 0.02, g: 0.02, b: 0.03 };
    const city = { r: 0.92, g: 0.78, b: 0.42 };
    const mode = surfaceDisplayMode("nightlights", true);
    expect(displayRgb(sea, mode, { nDotL: 0, glint: 0 })).toEqual(sea);
    expect(displayRgb(city, mode, { nDotL: -1, glint: 0 })).toEqual(city);
    const shadedSea = displayRgb(sea, "shaded", { nDotL: 0, glint: 0 });
    expect(shadedSea.r).toBeGreaterThan(sea.r);
    expect(shadedSea.r).toBeGreaterThan(shadedSea.b);
  });
});

describe("displayRgb", () => {
  const albedo = { r: 0.2, g: 0.5, b: 0.8 };

  it("returns the albedo unchanged when colours stay flat", () => {
    expect(
      displayRgb(albedo, "flat", { nDotL: -1, glint: 1, nDotH: 1 })
    ).toEqual(albedo);
  });

  it("keeps empty night water blue and darker than the day photo", () => {
    const encode = (c: number) =>
      c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
    const night = displayRgb(OCEAN_ALBEDO, "shaded", { nDotL: -1, glint: 0 });
    const day = displayRgb(OCEAN_ALBEDO, "shaded", { nDotL: 1, glint: 0 });
    const blue = Math.round(encode(night.b) * 255);
    expect(blue).toBeGreaterThan(18);
    expect(blue).toBeLessThan(55);
    expect(night.b).toBeGreaterThan(night.g);
    expect(night.b).toBeLessThan(day.b * 0.25);
    const dayFactor = (nDotL: number) => {
      const t = Math.min(
        1,
        Math.max(0, (nDotL - TERMINATOR_LO) / (TERMINATOR_HI - TERMINATOR_LO))
      );
      return t * t * (3 - 2 * t);
    };
    expect(1 - dayFactor(-1)).toBe(1);
    expect(1 - dayFactor(1)).toBe(0);
  });

  it("darkens the night side to the ocean night floor", () => {
    const night = displayRgb(albedo, "shaded", { nDotL: -1, glint: 0 });
    expect(night.r).toBeCloseTo(albedo.r * NIGHT_FLOOR, 5);
    expect(night.g).toBeCloseTo(albedo.g * NIGHT_FLOOR, 5);
    expect(night.b).toBeCloseTo(albedo.b * NIGHT_FLOOR, 5);
  });

  it("keeps a colour map green at night, darker than day and not black", () => {
    const green = unit(NDVI_GREEN);
    const encode = (c: number) =>
      c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
    const night = displayRgb(green, "shaded", {
      nDotL: -1,
      nightFloor: MAP_NIGHT_FLOOR,
      coolNight: true,
    });
    const day = displayRgb(green, "shaded", {
      nDotL: 1,
      nightFloor: MAP_NIGHT_FLOOR,
      coolNight: true,
    });
    const shown = Math.round(encode(night.g) * 255);
    expect(shown).toBeGreaterThan(36);
    expect(shown).toBeLessThan(80);
    expect(night.g).toBeLessThan(day.g * 0.5);
  });

  it("keeps the day side at the albedo when there is no glint", () => {
    const noon = displayRgb(albedo, "shaded", { nDotL: 1, glint: 0 });
    expect(noon).toEqual(albedo);
  });

  it("spreads the terminator over a soft band", () => {
    const green = { r: 0.05, g: 0.12, b: 0.02 };
    const lum = (c: { r: number; g: number; b: number }) =>
      0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
    const at = (nDotL: number) =>
      lum(
        displayRgb(green, "shaded", {
          nDotL,
          nightFloor: SCIENCE_NIGHT_FLOOR,
          coolNight: true,
        })
      );
    const night = at(-1);
    const band = at(0);
    const day = at(1);
    expect(night).toBeLessThan(band);
    expect(band).toBeLessThan(day);
  });

  it("keeps a dark green darker at night and at the twilight band", () => {
    const green = { r: 0.05, g: 0.12, b: 0.02 };
    const lum = (c: { r: number; g: number; b: number }) =>
      0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
    const day = displayRgb(green, "shaded", {
      nDotL: 1,
      nightFloor: SCIENCE_NIGHT_FLOOR,
      coolNight: true,
    });
    const night = displayRgb(green, "shaded", {
      nDotL: -1,
      nightFloor: SCIENCE_NIGHT_FLOOR,
      coolNight: true,
    });
    const twilight = displayRgb(green, "shaded", {
      nDotL: 0,
      nightFloor: SCIENCE_NIGHT_FLOOR,
      coolNight: true,
    });
    const encode = (c: number) =>
      c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
    const perceived = encode(night.g) / encode(day.g);
    expect(perceived).toBeGreaterThan(0.14);
    expect(perceived).toBeLessThan(0.21);
    expect(lum(night)).toBeLessThan(lum(day) * 0.25);
    expect(lum(twilight)).toBeLessThan(lum(day));
    expect(night.b / night.g).toBeGreaterThan(day.b / day.g);
    expect(twilight.r).toBeGreaterThan(twilight.b);
  });

  it("warms the terminator", () => {
    const gray = { r: 0.4, g: 0.4, b: 0.4 };
    const twilight = displayRgb(gray, "shaded", { nDotL: 0, glint: 0 });
    expect(twilight.r).toBeGreaterThan(twilight.b);
    expect(twilight.r).toBeGreaterThan(gray.r * NIGHT_FLOOR);
  });

  it("keeps city lights off until past twilight", () => {
    const albedo = { r: 0.05, g: 0.12, b: 0.02 };
    const cities = { r: 0.8, g: 0.6, b: 0.35 };
    const day = smoothstep(TERMINATOR_LO, TERMINATOR_HI, 0.12);
    const litAtTwilight = displayRgb(albedo, "shaded", {
      nDotL: 0.12,
      glint: 0,
      nightFloor: SCIENCE_NIGHT_FLOOR,
      coolNight: true,
      nightLights: cities,
    });
    const litAtNight = displayRgb(albedo, "shaded", {
      nDotL: -1,
      glint: 0,
      nightFloor: SCIENCE_NIGHT_FLOOR,
      coolNight: true,
      nightLights: cities,
    });
    const cityMask = 1 - smoothstep(0, NIGHT_CITY_DAY_CUTOFF, day);
    expect(cityMask).toBe(0);
    expect(litAtNight.r).toBeGreaterThan(litAtTwilight.r);
    expect(litAtNight.r).toBeGreaterThan(
      displayRgb(albedo, "shaded", {
        nDotL: -1,
        glint: 0,
        nightFloor: SCIENCE_NIGHT_FLOOR,
        coolNight: true,
      }).r
    );
  });

  it("adds a highlight on dark blue water and not on green land", () => {
    const ocean = { r: 0.02, g: 0.05, b: 0.12 };
    const land = { r: 0.15, g: 0.45, b: 0.12 };
    expect(waterMask(ocean)).toBeGreaterThan(0.5);
    expect(waterMask(land)).toBe(0);
    const glinting = displayRgb(ocean, "shaded", {
      nDotL: 1,
      nDotH: 1,
      glint: 1,
    });
    const plain = displayRgb(ocean, "shaded", { nDotL: 1, nDotH: 1, glint: 0 });
    expect(glinting.r).toBeGreaterThan(plain.r);
  });

  it("darkens a grazing photo so the disc reads as a sphere", () => {
    const grey = { r: 0.45, g: 0.45, b: 0.45 };
    const face = displayRgb(grey, "shaded", {
      nDotL: 1,
      glint: 1,
      nDotV: 1,
      nDotH: 0,
    });
    const edge = displayRgb(grey, "shaded", {
      nDotL: 1,
      glint: 1,
      nDotV: 0,
      nDotH: 0,
    });
    expect(limbFactor(1, true)).toBe(1);
    expect(limbFactor(0, true)).toBe(LIMB_FLOOR_PHOTO);
    expect(edge.g).toBeCloseTo(face.g * LIMB_FLOOR_PHOTO, 5);
    expect(edge.g).toBeLessThan(face.g);
    const ocean = { r: 0.02, g: 0.05, b: 0.12 };
    const oceanEdge = displayRgb(ocean, "shaded", {
      nDotL: 1,
      glint: 1,
      nDotV: 0,
      nDotH: 0,
    });
    const sheen = oceanSheenAmount(ocean, 0, true);
    expect(sheen).toBeGreaterThan(0);
    expect(sheen).toBeLessThan(0.08);
    expect(oceanSheenAmount(ocean, 1, true)).toBe(0);
    expect(oceanEdge.b).toBeGreaterThan(ocean.b * LIMB_FLOOR_PHOTO);
  });

  it("keeps the water glaze off green land and barely shades a data colour", () => {
    const land = { r: 0.15, g: 0.45, b: 0.12 };
    const face = displayRgb(land, "shaded", { nDotL: 1, glint: 1, nDotV: 1 });
    const edge = displayRgb(land, "shaded", { nDotL: 1, glint: 1, nDotV: 0 });
    expect(oceanSheenAmount(land, 0, true)).toBe(0);
    expect(edge.g).toBeCloseTo(face.g * LIMB_FLOOR_PHOTO, 5);
    const green = { r: 0.05, g: 0.12, b: 0.02 };
    const dataFace = displayRgb(green, "shaded", {
      nDotL: 1,
      glint: 0,
      nDotV: 1,
    });
    const dataEdge = displayRgb(green, "shaded", {
      nDotL: 1,
      glint: 0,
      nDotV: 0,
    });
    expect(limbFactor(0, false)).toBe(LIMB_FLOOR_SCIENCE);
    expect(LIMB_FLOOR_SCIENCE).toBeGreaterThan(0.85);
    expect(dataEdge.g).toBeCloseTo(dataFace.g * LIMB_FLOOR_SCIENCE, 5);
    expect(oceanSheenAmount(green, 0, false)).toBe(0);
  });
});

describe("science colours and the probe", () => {
  const legend = LEGENDS.ndvi;
  if (!("stops" in legend)) throw new Error("NDVI legend is a gradient");
  const lut = buildColormapLut(legend.stops);

  it("leaves an NDVI legend colour on the same probe reading when lighting is flat", () => {
    const source = invertColormap(NDVI_GREEN, lut);
    const shown = bytes(displayRgb(unit(NDVI_GREEN), "flat", { nDotL: -1 }));
    expect(source).not.toBeNull();
    expect(invertColormap(shown, lut)).toBeCloseTo(source ?? 0, 5);
    expect(source ?? 0).toBeCloseTo(0.7, 1);
  });

  it("would move that reading if the probe sampled the night-shaded pixel", () => {
    const source = invertColormap(NDVI_GREEN, lut);
    const shaded = bytes(displayRgb(unit(NDVI_GREEN), "shaded", { nDotL: -1 }));
    const shadedReading = invertColormap(shaded, lut);
    expect(shadedReading === null || shadedReading !== source).toBe(true);
  });
});

describe("realLightGlsl", () => {
  it("bakes both night floors into the shader", () => {
    const source = realLightGlsl();
    expect(source).toContain(String(NIGHT_FLOOR));
    expect(source).toContain(String(SCIENCE_NIGHT_FLOOR));
    expect(source).toContain(String(MAP_NIGHT_FLOOR));
    expect(source).toContain("reNightCityLights");
    expect(source).toContain("reDayFactor");
    const material = readFileSync("src/scene/realEarthMaterial.ts", "utf8");
    expect(material).toContain("uNightLightsFlat");
    expect(material).toContain("uPhotoFlat > 0.5 || uNightLightsFlat > 0.5");
    expect(source).toContain(String(NIGHT_CITY_DAY_CUTOFF));
    expect(source).toContain(String(NIGHT_CITY_CORE_LO));
    expect(source).toContain(NIGHT_CITY_GAIN.toFixed(2));
    expect(source).toContain(String(LIMB_FLOOR_PHOTO));
    expect(source).toContain(String(LIMB_FLOOR_SCIENCE));
    expect(photoLimbGlsl()).toContain(String(LIMB_FLOOR_PHOTO));
    expect(photoLimbGlsl()).toContain("vPhotoWorld");
    // A large gain on the dim bloom painted white disks. The core threshold
    // stays high, the gain stays modest, and a close texel fades out.
    expect(NIGHT_CITY_GAIN).toBeGreaterThan(0);
    expect(NIGHT_CITY_GAIN).toBeLessThan(2.5);
    expect(NIGHT_CITY_CORE_LO).toBeGreaterThan(0.15);
    expect(NIGHT_CITY_CORE_LO).toBeLessThan(0.4);
    expect(source).toContain(String(NIGHT_CITY_TEXEL_FADE_HI));
    expect(MAP_NIGHT_FLOOR).toBeGreaterThan(SCIENCE_NIGHT_FLOOR);
    expect(MAP_NIGHT_FLOOR).toBeLessThan(0.3);
  });

  it("still matches the overlay blend published by 3d-tiles-renderer", () => {
    const src = readFileSync(
      "node_modules/3d-tiles-renderer/src/three/plugins/images/overlays/wrapOverlaysMaterial.js",
      "utf8"
    );
    expect(src).toMatch(
      /tint\.rgb \*= tint\.a;\s*diffuseColor = tint \+ diffuseColor \* \( 1\.0 - tint\.a \);/
    );
  });
});
