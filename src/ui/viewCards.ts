import { plainLayerName, plainLayerSubtitle } from "../lib/plainLanguage";
import { LAYERS, type LayerId } from "../lib/timeline";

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
    id: "rain",
    title: plainLayerName("precip"),
    blurb: plainLayerSubtitle("precip"),
    layer: "precip",
    thumbnailLayer: "precip",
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
    title: "Earthquakes & volcanoes",
    blurb: "Plates, volcanoes, and recent quakes",
    overlays: ["plates", "volcanoes", "quakes"],
    thumbnailLayer: "terrain",
  },
];

/**
 * A small world preview. June 2024 is inside every monthly layer's record,
 * and this string is finished before the card assigns `img.src` — a date is
 * never filled in afterwards. A failed fetch is handled by thumbnailFallback.
 */
export function viewCardThumbnail(layerId: LayerId): string {
  const layer = LAYERS[layerId];
  // Rain is PNG so the colours stay exact. A JPEG of this small map smears
  // the ramp and the repaint misses most of the rain.
  const rain = layerId === "precip";
  const params = new URLSearchParams({
    SERVICE: "WMS",
    REQUEST: "GetMap",
    VERSION: "1.3.0",
    LAYERS: layer.wmsLayer,
    STYLES: "",
    FORMAT: rain ? "image/png" : "image/jpeg",
    CRS: "EPSG:4326",
    BBOX: "-58,-170,72,180",
    WIDTH: "280",
    HEIGHT: "150",
    TIME: layer.static ? "2000-03-01" : "2024-06-01",
  });
  if (rain) params.set("TRANSPARENT", "TRUE");
  return `https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?${params}`;
}
