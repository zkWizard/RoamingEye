import { LAYERS, type LayerConfig, type LayerId } from "./timeline";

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
  precip: "Rain",
  soil: "Ground moisture",
  snow: "Snow & ice",
  aerosol: "Smoke & dust",
  landcover: "Land cover",
  terrain: "Land shape",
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
  lst: "How warm the ground is on a clear day",
  airtemp: "How warm the air is near the ground",
  sst: "How warm the ocean surface is on a clear day",
  precip: "How hard rain and snow are falling",
  soil: "How wet the top of the soil is",
  snow: "How much of the ground is under snow",
  aerosol: "Where dust and smoke thicken the sky",
  landcover: "What covers the land, from forest to city",
  terrain: "The shape of the land, from plains to peaks",
};

export function plainLayerSubtitle(id: LayerId): string {
  return PLAIN_LAYER_SUBTITLES[id];
}

/** Scientific name, dataset id, and the GIBS layer. The Advanced fold. */
export function layerAdvancedLine(layer: LayerConfig): string {
  const dataset = layer.dataset?.shortName;
  return dataset
    ? `${layer.label} · ${dataset} · ${layer.wmsLayer}`
    : `${layer.label} · ${layer.wmsLayer}`;
}

/**
 * The catalog caption with the em dash turned into a sentence break, so the
 * Advanced fold can carry the dataset, model, and composite method without
 * that mark. The words are the caption's; only the punctuation changes.
 */
export function layerMethodNote(description: string): string {
  const broken = description.replaceAll(" \u2014 ", ". ");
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
