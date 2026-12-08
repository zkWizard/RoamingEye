import { describe, expect, it } from "vitest";
import {
  LAYERS,
  LAYER_ORDER,
  type LayerCategory,
  type LayerId,
} from "./timeline";
import {
  layerAdvancedLine,
  layerMethodNote,
  layerSections,
  plainCategoryName,
  plainLayerName,
  plainLayerSubtitle,
  PLAIN_CATEGORY_NAMES,
  PLAIN_LAYER_NAMES,
  PLAIN_LAYER_SUBTITLES,
} from "./plainLanguage";

const JARGON =
  /MERRA|GLDAS|MODIS|IGBP|ASTER|Noah|reanalysis|composite|max-value|\u2014/i;

describe("plain layer names", () => {
  it("names every catalog layer in everyday words", () => {
    expect(PLAIN_LAYER_NAMES).toEqual({
      ndvi: "Greenery",
      evi: "Lush vegetation",
      lst: "Land temperature",
      airtemp: "Air temperature",
      sst: "Ocean temperature",
      precip: "Rain",
      soil: "Ground moisture",
      snow: "Snow & ice",
      aerosol: "Smoke & dust",
      landcover: "Land cover",
      terrain: "Land shape",
    });
    const seen = new Set<string>();
    for (const id of LAYER_ORDER) {
      const name = plainLayerName(id);
      expect(name).toBe(PLAIN_LAYER_NAMES[id]);
      expect(name.length).toBeGreaterThan(0);
      expect(name.length).toBeLessThanOrEqual(22);
      expect(name).not.toContain("\u2014");
      expect(seen.has(name)).toBe(false);
      seen.add(name);
    }
  });

  it("keeps the scientific name and dataset id in the advanced line", () => {
    const ndvi = layerAdvancedLine(LAYERS.ndvi);
    expect(ndvi).toContain(LAYERS.ndvi.label);
    expect(ndvi).toContain(LAYERS.ndvi.dataset?.shortName);
    expect(ndvi).toContain(LAYERS.ndvi.wmsLayer);

    expect(layerAdvancedLine(LAYERS.aerosol)).toContain(LAYERS.aerosol.label);
    expect(layerAdvancedLine(LAYERS.sst)).toContain(LAYERS.sst.label);
    expect(plainLayerName("ndvi")).not.toBe(LAYERS.ndvi.label);
  });
});

describe("plain section names", () => {
  it("replaces the scientific headings and joins the two land sections", () => {
    expect(PLAIN_CATEGORY_NAMES).toEqual({
      Vegetation: "Vegetation",
      Temperature: "Temperature",
      Water: "Water",
      Cryosphere: "Snow & ice",
      Atmosphere: "Air",
      Land: "Land",
      Terrain: "Land",
    });
    const categories = Object.keys(PLAIN_CATEGORY_NAMES) as LayerCategory[];
    for (const category of categories) {
      const title = plainCategoryName(category);
      expect(title).toBe(PLAIN_CATEGORY_NAMES[category]);
      expect(title).not.toMatch(/cryosphere|atmosphere|terrain/i);
      expect(title).not.toContain("\u2014");
    }
    expect(layerSections().map((section) => section.title)).toEqual([
      "Vegetation",
      "Temperature",
      "Water",
      "Snow & ice",
      "Air",
      "Land",
    ]);
    const land = layerSections().find((section) => section.title === "Land");
    expect(land?.ids).toEqual(["landcover", "terrain"]);
  });
});

describe("plain layer subtitles", () => {
  it("gives every catalog layer one short sentence about what you see", () => {
    for (const id of LAYER_ORDER) {
      const subtitle = plainLayerSubtitle(id);
      expect(subtitle).toBe(PLAIN_LAYER_SUBTITLES[id]);
      expect(subtitle.length).toBeGreaterThan(20);
      expect(subtitle.length).toBeLessThan(60);
      expect(subtitle).not.toMatch(JARGON);
      expect(subtitle).not.toContain("\u2014");
    }
  });

  it("keeps the dataset, model, and composite method in the method note", () => {
    expect(layerMethodNote(LAYERS.ndvi.description)).toBe(
      "Greenness. Clear-sky max-value composite, not a monthly mean."
    );
    expect(layerMethodNote(LAYERS.evi.description)).toBe(
      "Enhanced index, less canopy saturation. Clear-sky composite."
    );
    expect(layerMethodNote(LAYERS.soil.description)).toBe(
      "Soil moisture, 0-10 cm (GLDAS Noah land model). Not root zone."
    );
    expect(layerMethodNote(LAYERS.aerosol.description)).toBe(
      "Aerosol optical thickness. Dust, smoke (MERRA-2 reanalysis)."
    );
    expect(layerMethodNote(LAYERS.airtemp.description)).toContain(
      "MERRA-2 reanalysis"
    );
    expect(layerMethodNote(LAYERS.precip.description)).toContain("first day");
    expect(layerMethodNote(LAYERS.lst.description)).toBe(
      LAYERS.lst.description
    );
    for (const id of LAYER_ORDER) {
      expect(layerMethodNote(LAYERS[id].description)).not.toContain("\u2014");
    }
  });

  it("does not drop a word when it breaks a caption into two sentences", () => {
    const words = (text: string) =>
      text
        .replaceAll(":", " ")
        .replaceAll(".", " ")
        .replaceAll(/\s+/g, " ")
        .trim()
        .toLowerCase();
    for (const id of Object.keys(LAYERS) as LayerId[]) {
      const description = LAYERS[id].description;
      expect(words(layerMethodNote(description))).toBe(words(description));
    }
  });
});
