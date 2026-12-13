/**
 * A subtle roof shade taken from the satellite picture under a footprint.
 * One Esri tile covers the same square as the building tile. Water and a
 * patch that is dark all the way through stay off the roof.
 * A footprint that is almost all water gets a marker the shader drops.
 */

import { WATER_ROOF } from "./buildingLight";

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export interface RgbaImage {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

export interface LatLon {
  lat: number;
  lon: number;
}

const ESRI =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile";

/** Esri World Imagery uses z/y/x, the same indices as the vector tile. */
export function imageryTileUrl(z: number, x: number, y: number): string {
  return `${ESRI}/${z}/${y}/${x}`;
}

/** Pixel inside a tile image. The origin is the tile's north-west corner. */
export function tilePixel(
  lat: number,
  lon: number,
  tileX: number,
  tileY: number,
  zoom: number,
  size: number
): { x: number; y: number } {
  const n = 2 ** zoom;
  const worldX = ((lon + 180) / 360) * n;
  const latRad = (lat * Math.PI) / 180;
  const worldY =
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
  return {
    x: (worldX - tileX) * size,
    y: (worldY - tileY) * size,
  };
}

function ringCentroid(ring: readonly LatLon[]): LatLon | null {
  if (ring.length === 0) return null;
  let end = ring.length;
  const first = ring[0];
  const last = ring[ring.length - 1];
  if (end > 1 && first.lat === last.lat && first.lon === last.lon) end -= 1;
  let lat = 0;
  let lon = 0;
  let n = 0;
  for (let i = 0; i < end; i++) {
    const point = ring[i];
    if (!Number.isFinite(point.lat) || !Number.isFinite(point.lon)) continue;
    lat += point.lat;
    lon += point.lon;
    n++;
  }
  if (n === 0) return null;
  return { lat: lat / n, lon: lon / n };
}

/** Blue water. A roof tint must not paint the river onto a block. */
export function isWaterPixel(r: number, g: number, b: number): boolean {
  return b > 0.28 && b > r + 0.08 && b > g + 0.04;
}

/**
 * A hole, or a tree line dark enough to paint a black blade if it were
 * used as the wall. A normal slate roof is lighter than this.
 */
function isUnusableDark(r: number, g: number, b: number): boolean {
  if (r < 0.05 && g < 0.05 && b < 0.05) return true;
  return r * 0.3 + g * 0.5 + b * 0.2 < 0.16;
}

/**
 * Average a small patch under the footprint.
 *
 * A lone near-black pixel is left out of the average. A seam is one dark
 * pixel beside a roof, and dropping only that pixel keeps the roof. A
 * patch that is dark all the way through is a hole, so the roof keeps
 * its own colour. Blue water is left out, and a patch that is mostly
 * water returns nothing.
 */
export function sampleRoofTint(
  image: RgbaImage,
  ring: readonly LatLon[],
  tileX: number,
  tileY: number,
  zoom: number
): Rgb | null {
  if (image.width < 2 || image.height < 2) return null;
  const center = ringCentroid(ring);
  if (!center) return null;
  const px = tilePixel(center.lat, center.lon, tileX, tileY, zoom, image.width);
  const py = tilePixel(
    center.lat,
    center.lon,
    tileX,
    tileY,
    zoom,
    image.height
  );
  const cx = Math.round(px.x);
  const cy = Math.round(py.y);
  if (cx < 0 || cy < 0 || cx >= image.width || cy >= image.height) return null;

  let r = 0;
  let g = 0;
  let b = 0;
  let used = 0;
  let water = 0;
  let dark = 0;
  let seen = 0;
  const radius = 2;
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const x = cx + dx;
      const y = cy + dy;
      if (x < 0 || y < 0 || x >= image.width || y >= image.height) continue;
      const i = (y * image.width + x) * 4;
      const pr = image.data[i] / 255;
      const pg = image.data[i + 1] / 255;
      const pb = image.data[i + 2] / 255;
      seen++;
      if (isWaterPixel(pr, pg, pb)) {
        water++;
        continue;
      }
      if (isUnusableDark(pr, pg, pb)) {
        dark++;
        continue;
      }
      r += pr;
      g += pg;
      b += pb;
      used++;
    }
  }
  if (seen > 0 && water > seen * 0.72 && used < 6) {
    return { r: WATER_ROOF.r, g: WATER_ROOF.g, b: WATER_ROOF.b };
  }
  if (seen === 0 || used < 5) return null;
  if (water > seen * 0.5) return null;
  if (dark > seen * 0.6) return null;
  return { r: r / used, g: g / used, b: b / used };
}

export function paintRoofShades<
  T extends { ring: readonly LatLon[]; roof?: Rgb | null },
>(
  parts: T[],
  image: RgbaImage,
  tileX: number,
  tileY: number,
  zoom: number
): void {
  for (const part of parts) {
    part.roof = sampleRoofTint(image, part.ring, tileX, tileY, zoom);
  }
}

/** Read a decoded tile into plain pixels. The bitmap is not closed here. */
export function rgbaFromBitmap(bitmap: ImageBitmap): RgbaImage {
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return { width: 0, height: 0, data: new Uint8ClampedArray() };
  ctx.drawImage(bitmap, 0, 0);
  const image = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
  return { width: image.width, height: image.height, data: image.data };
}
