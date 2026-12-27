import { plainLayerName, plainLayerSubtitle } from "../lib/plainLanguage";
import { surfaceWaterView } from "../lib/search/topicFly";
import { LAYERS, type LayerId } from "../lib/timeline";
import {
  WATER_CARD_BBOX,
  WATER_CARD_TIME,
  WATER_SHOWCASE_MONTH,
} from "../lib/waterTimeline";

/**
 * The front door. Each card puts the globe into one view a new visitor can
 * name without knowing a dataset id. Thumbnails are keyless GIBS GetMap
 * images of a month every listed layer actually publishes.
 */

export interface ViewCard {
  id: string;
  title: string;
  blurb: string;
  /** Imagery to switch to. Omitted when the card only turns overlays on. */
  layer?: LayerId;
  overlays?: readonly string[];
  thumbnailLayer: LayerId;
  /** Close camera after the card opens. Surface water needs this to read. */
  view?: { lat: number; lon: number; distance: number };
  year?: number;
  month?: number;
}

export const VIEW_CARDS: readonly ViewCard[] = [
  {
    id: "green",
    title: plainLayerName("ndvi"),
    blurb: plainLayerSubtitle("ndvi"),
    layer: "ndvi",
    thumbnailLayer: "ndvi",
  },
  {
    id: "rain",
    title: plainLayerName("precip"),
    blurb: "Rain and snow today",
    layer: "precip",
    thumbnailLayer: "precip",
  },
  {
    id: "surface-water",
    title: plainLayerName("water"),
    blurb: "Lakes and rivers up close",
    layer: "water",
    thumbnailLayer: "water",
    view: surfaceWaterView(),
    year: WATER_SHOWCASE_MONTH.year,
    month: WATER_SHOWCASE_MONTH.month,
  },
  {
    id: "night",
    title: plainLayerName("nightlights"),
    blurb: "Cities glow after dark",
    layer: "nightlights",
    thumbnailLayer: "nightlights",
  },
  {
    id: "smoke",
    title: plainLayerName("aerosol"),
    blurb: plainLayerSubtitle("aerosol"),
    layer: "aerosol",
    overlays: ["borders"],
    thumbnailLayer: "aerosol",
  },
  {
    id: "snow",
    title: plainLayerName("snow"),
    blurb: plainLayerSubtitle("snow"),
    layer: "snow",
    thumbnailLayer: "snow",
  },
  {
    id: "snow-water",
    title: plainLayerName("swe"),
    blurb: "Water stored in snow",
    layer: "swe",
    thumbnailLayer: "swe",
  },
  {
    id: "ocean",
    title: plainLayerName("sst"),
    blurb: plainLayerSubtitle("sst"),
    layer: "sst",
    thumbnailLayer: "sst",
  },
  {
    id: "land-heat",
    title: plainLayerName("lst"),
    blurb: plainLayerSubtitle("lst"),
    layer: "lst",
    thumbnailLayer: "lst",
  },
  {
    id: "dry",
    title: plainLayerName("soil"),
    blurb: plainLayerSubtitle("soil"),
    layer: "soil",
    thumbnailLayer: "soil",
  },
  {
    id: "hazards",
    title: "Quakes & volcanoes",
    blurb: "Plates, quakes, volcanoes",
    overlays: ["plates", "volcanoes", "quakes"],
    thumbnailLayer: "terrain",
  },
];

function thumbnailTime(layerId: LayerId): string {
  const layer = LAYERS[layerId];
  if (layer.static) return "2000-03-01";
  // Night lights publishes 2012 and 2016 only. June 2024 is a missing year.
  if (layerId === "nightlights") return "2016-01-01";
  // Surface water is a daily swath. March 2025 paints Lake Mead in full.
  if (layerId === "water") return WATER_CARD_TIME;
  return "2024-06-01";
}

function thumbnailPng(layerId: LayerId): boolean {
  // Rain, night lights, snow water, and surface water are PNG so the colours
  // stay exact. A JPEG of these small maps smears the classes.
  return (
    layerId === "precip" ||
    layerId === "nightlights" ||
    layerId === "swe" ||
    layerId === "water"
  );
}

function thumbnailBbox(layerId: LayerId): string {
  // A world preview of surface water is mostly blank orbital strips.
  if (layerId === "water") return WATER_CARD_BBOX;
  return "-58,-170,72,180";
}

/**
 * A small preview. June 2024 is inside every monthly layer's record except
 * night lights and surface water, and this string is finished before the card
 * assigns `img.src`. A date is never filled in afterwards. A failed fetch is
 * handled by thumbnailFallback.
 */
export function viewCardThumbnail(layerId: LayerId): string {
  const layer = LAYERS[layerId];
  const png = thumbnailPng(layerId);
  const params = new URLSearchParams({
    SERVICE: "WMS",
    REQUEST: "GetMap",
    VERSION: "1.3.0",
    LAYERS: layer.wmsLayer,
    STYLES: "",
    FORMAT: png ? "image/png" : "image/jpeg",
    CRS: "EPSG:4326",
    BBOX: thumbnailBbox(layerId),
    WIDTH: "280",
    HEIGHT: "150",
    TIME: thumbnailTime(layerId),
  });
  if (layerId === "precip" || layerId === "water") {
    params.set("TRANSPARENT", "TRUE");
  }
  return `https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?${params}`;
}
