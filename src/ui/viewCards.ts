import {
  PHOTO_VIEW_BLURB,
  PHOTO_VIEW_TITLE,
  plainLayerName,
} from "../lib/plainLanguage";
import { snowWaterView, surfaceWaterView } from "../lib/search/topicFly";
import {
  SNOW_WATER_CARD_BBOX,
  snowWaterCardTime,
  snowWaterShowcaseMonth,
} from "../lib/snowWaterTimeline";
import {
  SNOW_COVER_CARD_BBOX,
  snowCoverCardTime,
} from "../lib/snowCoverTimeline";
import {
  SMOKE_DUST_CARD_BBOX,
  smokeDustCardTime,
} from "../lib/smokeDustTimeline";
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
  /** True for the plain satellite picture, which is not a colour layer. */
  photo?: boolean;
  overlays?: readonly string[];
  thumbnailLayer: LayerId;
  /** Close camera after the card opens. Surface water needs this to read. */
  view?: { lat: number; lon: number; distance: number };
  year?: number;
  month?: number;
}

/** The card that is on while a satellite photo covers the colour maps. */
export const PHOTO_VIEW_ID = "photo";

/** How many cards a laptop shows before More views. */
export const FRONT_VIEW_COUNT = 4;

export { PHOTO_VIEW_BLURB, PHOTO_VIEW_TITLE };

/**
 * Strongest everyday views first, so a first visit can pick one without
 * scrolling past the quieter maps.
 */
export const VIEW_CARDS: readonly ViewCard[] = [
  {
    id: PHOTO_VIEW_ID,
    title: PHOTO_VIEW_TITLE,
    blurb: "Colour photo",
    photo: true,
    thumbnailLayer: "terrain",
  },
  {
    id: "green",
    title: plainLayerName("ndvi"),
    blurb: "Plants thriving",
    layer: "ndvi",
    thumbnailLayer: "ndvi",
  },
  {
    id: "rain",
    title: plainLayerName("precip"),
    blurb: "Where it fell today",
    layer: "precip",
    thumbnailLayer: "precip",
  },
  {
    id: "night",
    title: plainLayerName("nightlights"),
    blurb: "City lights at night",
    layer: "nightlights",
    thumbnailLayer: "nightlights",
  },
  {
    id: "surface-water",
    title: plainLayerName("water"),
    blurb: "Lakes and rivers",
    layer: "water",
    thumbnailLayer: "water",
    view: surfaceWaterView(),
    year: WATER_SHOWCASE_MONTH.year,
    month: WATER_SHOWCASE_MONTH.month,
  },
  {
    id: "smoke",
    title: plainLayerName("aerosol"),
    blurb: "Dust and smoke",
    layer: "aerosol",
    overlays: ["borders"],
    thumbnailLayer: "aerosol",
  },
  {
    id: "snow",
    title: plainLayerName("snow"),
    blurb: "Snow on the land",
    layer: "snow",
    thumbnailLayer: "snow",
  },
  {
    id: "ocean",
    title: plainLayerName("sst"),
    blurb: "Warm seas",
    layer: "sst",
    thumbnailLayer: "sst",
  },
  {
    id: "land-heat",
    title: plainLayerName("lst"),
    blurb: "How warm land is",
    layer: "lst",
    thumbnailLayer: "lst",
  },
  {
    id: "dry",
    title: plainLayerName("soil"),
    blurb: "Wet ground",
    layer: "soil",
    thumbnailLayer: "soil",
  },
  {
    id: "snow-water",
    title: plainLayerName("swe"),
    blurb: "Water in snow",
    layer: "swe",
    thumbnailLayer: "swe",
    view: snowWaterView(),
    year: snowWaterShowcaseMonth().year,
    month: snowWaterShowcaseMonth().month,
  },
  {
    id: "hazards",
    title: "Quakes & volcanoes",
    blurb: "Quakes, volcanoes",
    overlays: ["plates", "volcanoes", "quakes"],
    thumbnailLayer: "terrain",
  },
];

/** The picture card for a colour layer, if that layer has one. */
export function viewCardForLayer(layer: LayerId): ViewCard | undefined {
  return VIEW_CARDS.find((card) => card.layer === layer);
}

export function viewCardById(id: string): ViewCard | undefined {
  return VIEW_CARDS.find((card) => card.id === id);
}

function thumbnailTime(layerId: LayerId): string {
  const layer = LAYERS[layerId];
  if (layer.static) return "2000-03-01";
  // Night lights publishes 2012 and 2016 only. June 2024 is a missing year.
  if (layerId === "nightlights") return "2016-01-01";
  // Surface water is a daily swath. August 2026 paints the Florida lakes.
  if (layerId === "water") return WATER_CARD_TIME;
  // A summer snow month is mostly bare, so the card shows a winter month.
  if (layerId === "snow") return snowCoverCardTime();
  // Late summer snow water is nearly empty. The card shows a winter month.
  if (layerId === "swe") return snowWaterCardTime();
  // Autumn dust is thin. The card shows a summer month over the Atlantic.
  if (layerId === "aerosol") return smokeDustCardTime();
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
  // A whole-Earth snow map is mostly black ocean. Winter over Canada
  // fills the small card with snow.
  if (layerId === "snow") return SNOW_COVER_CARD_BBOX;
  // A world snow-water preview is mostly empty. The Rockies fill the card.
  if (layerId === "swe") return SNOW_WATER_CARD_BBOX;
  // A world dust preview is a pale wash. The Atlantic stream fills the card.
  if (layerId === "aerosol") return SMOKE_DUST_CARD_BBOX;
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

/** A small whole-Earth preview for the Satellite photo card. */
export function viewCardPhotoThumbnail(): string {
  const params = new URLSearchParams({
    SERVICE: "WMS",
    REQUEST: "GetMap",
    VERSION: "1.3.0",
    LAYERS: "BlueMarble_ShadedRelief_Bathymetry",
    STYLES: "",
    FORMAT: "image/jpeg",
    CRS: "EPSG:4326",
    BBOX: "-90,-180,90,180",
    WIDTH: "280",
    HEIGHT: "150",
  });
  return `https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?${params}`;
}

/** The preview URL for this card, including the satellite photo. */
export function viewCardPreview(card: ViewCard): string {
  return card.photo
    ? viewCardPhotoThumbnail()
    : viewCardThumbnail(card.thumbnailLayer);
}
