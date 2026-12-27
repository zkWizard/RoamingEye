import {
  LAYERS,
  layersByCategory,
  type LayerCategory,
  type LayerConfig,
  type LayerId,
} from "./timeline";

/**
 * One short name a visitor can say. The phone layer sheet, the desktop layer
 * menu, and the "What do you want to see?" cards all read this map, so a
 * layer cannot wear one name on the card and another in the list.
 *
 * The catalog `label` stays the scientific name (probe CSVs, citations,
 * accuracy tests). Layer ids and share-link parameters are not these words.
 */
export const PLAIN_LAYER_NAMES: Record<LayerId, string> = {
  ndvi: "Greenery",
  evi: "Lush vegetation",
  lst: "Land temperature",
  airtemp: "Air temperature",
  sst: "Ocean temperature",
  precip: "Rain & snow",
  soil: "Ground moisture",
  water: "Surface water",
  snow: "Snow cover",
  swe: "Snow water",
  aerosol: "Smoke & dust",
  landcover: "Land cover",
  terrain: "Land shape",
  nightlights: "Night lights",
};

export function plainLayerName(id: LayerId): string {
  return PLAIN_LAYER_NAMES[id];
}

/**
 * One sentence about what the colors show. The phone layer sheet, the desktop
 * layer menu, and the view cards all read this map, so a layer cannot say one
 * thing in the sheet and another on the card.
 *
 * The catalog `description` stays the About caption: it still names the
 * dataset, the model, and the composite method. This line does not.
 */
export const PLAIN_LAYER_SUBTITLES: Record<LayerId, string> = {
  ndvi: "Where plants are thriving",
  evi: "Where the plant cover is dense",
  lst: "How warm the ground is",
  airtemp: "How warm the air is near the ground",
  sst: "How warm the ocean is",
  precip: "Where rain and snow fell today",
  soil: "How wet the ground is",
  water: "Lakes, rivers, and floods that day",
  snow: "Where snow covers land",
  swe: "How much water the snow holds",
  aerosol: "Dust and smoke in view",
  landcover: "What covers the land, from forest to city",
  terrain: "The shape of the land, from plains to peaks",
  nightlights: "Where towns and cities glow after dark",
};

export function plainLayerSubtitle(id: LayerId): string {
  return PLAIN_LAYER_SUBTITLES[id];
}

/** The plain satellite picture, which is not one of the colour maps. */
export const PHOTO_VIEW_TITLE = "Satellite photo";
export const PHOTO_VIEW_BLURB = "A colour photo of the Earth";

/**
 * The pictures a first visit can name. The rest sit behind More, so the
 * open list is short enough to leave the globe in view.
 */
export const FRONT_LAYERS: readonly LayerId[] = [
  "ndvi",
  "precip",
  "nightlights",
  "water",
  "aerosol",
  "snow",
  "sst",
  "lst",
];

export const MORE_LAYERS: readonly LayerId[] = [
  "evi",
  "airtemp",
  "soil",
  "swe",
  "landcover",
  "terrain",
];

/**
 * The dock's source line. Each layer carries the words on `sourcePlain`,
 * so a new layer does not need a switch here. The GIBS layer id stays in
 * About this layer.
 */
export function plainSourceName(id: LayerId): string {
  return LAYERS[id].sourcePlain;
}

/**
 * The words on a section heading in the layer menu. The catalog category
 * stays the scientific name (Cryosphere, Atmosphere, Terrain). A visitor
 * sees the plain one, and two catalog categories that share a plain name
 * become one section.
 */
export const PLAIN_CATEGORY_NAMES: Record<LayerCategory, string> = {
  Vegetation: "Vegetation",
  Temperature: "Temperature",
  Water: "Water",
  Cryosphere: "Snow & ice",
  Atmosphere: "Air",
  Land: "Land",
  Terrain: "Land",
  Night: "Night",
};

export function plainCategoryName(category: LayerCategory): string {
  return PLAIN_CATEGORY_NAMES[category];
}

export interface LayerSection {
  title: string;
  /** First catalog category in the section. Its picture marks the heading. */
  category: LayerCategory;
  ids: LayerId[];
}

/** Sections in menu order. Land cover and land shape share one Land heading. */
export function layerSections(): LayerSection[] {
  const sections: LayerSection[] = [];
  for (const group of layersByCategory()) {
    const title = plainCategoryName(group.category);
    const existing = sections.find((section) => section.title === title);
    if (existing) {
      existing.ids.push(...group.ids);
      continue;
    }
    sections.push({
      title,
      category: group.category,
      ids: [...group.ids],
    });
  }
  return sections;
}

/** Scientific name, dataset id, and the GIBS layer. The Advanced fold. */
export function layerAdvancedLine(layer: LayerConfig): string {
  const dataset = layer.dataset?.shortName;
  return dataset
    ? `${layer.label} · ${dataset} · ${layer.wmsLayer}`
    : `${layer.label} · ${layer.wmsLayer}`;
}

/**
 * The catalog caption as two sentences, so the Advanced fold can carry the
 * dataset, model, and composite method. A colon in the caption becomes a
 * full stop, and the next sentence starts with a capital.
 */
export function layerMethodNote(description: string): string {
  const broken = description.replaceAll(": ", ". ");
  return broken.replace(
    /\. ([a-z])/g,
    (_match, letter: string) => `. ${letter.toUpperCase()}`
  );
}

export function layerAdvancedLines(): Array<{
  id: LayerId;
  plain: string;
  advanced: string;
}> {
  return (Object.keys(LAYERS) as LayerId[]).map((id) => ({
    id,
    plain: plainLayerName(id),
    advanced: layerAdvancedLine(LAYERS[id]),
  }));
}
