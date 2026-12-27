/**
 * Small NASA pictures for each record place. Blue Marble is cloud free, so a
 * first visit still sees the mountain, desert, or coast. A few places use
 * shaded relief when the shape of the land is the story.
 */

export type ExtremePictureKind = "photo" | "relief";

export interface ExtremePicture {
  lat: number;
  lon: number;
  /** Half the picture height, in degrees. Wider places use a bigger span. */
  halfDeg: number;
  kind: ExtremePictureKind;
}

const PHOTO_LAYER = "BlueMarble_ShadedRelief_Bathymetry";
const RELIEF_LAYER = "ASTER_GDEM_Color_Shaded_Relief";

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function wrapLon(lon: number): number {
  return ((((lon + 180) % 360) + 360) % 360) - 180;
}

function roundCoord(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}

/** WMS box as south, west, north, east. */
export function extremePictureBbox(picture: ExtremePicture): string {
  const half = Math.max(0.2, picture.halfDeg);
  const south = roundCoord(clamp(picture.lat - half, -90, 90));
  const north = roundCoord(clamp(picture.lat + half, -90, 90));
  const west = roundCoord(wrapLon(picture.lon - half * 1.6));
  const east = roundCoord(wrapLon(picture.lon + half * 1.6));
  return `${south},${west},${north},${east}`;
}

export function extremePictureUrl(picture: ExtremePicture): string {
  const relief = picture.kind === "relief";
  const params = new URLSearchParams({
    SERVICE: "WMS",
    REQUEST: "GetMap",
    VERSION: "1.3.0",
    LAYERS: relief ? RELIEF_LAYER : PHOTO_LAYER,
    STYLES: "",
    FORMAT: "image/jpeg",
    CRS: "EPSG:4326",
    BBOX: extremePictureBbox(picture),
    WIDTH: "480",
    HEIGHT: "154",
  });
  return `https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?${params}`;
}
