import type { Bounds } from "./imagery";

/**
 * OPERA paints open-ocean swaths as hard blue blocks. A coarse 1:110 million
 * land outline would hide Chesapeake Bay, Puget Sound, and the Mississippi
 * delta. This mask is a 1:50 million land and lake outline with a 20 km
 * shore buffer, so bays, deltas, and lakes stay, and water far from land
 * drops away. The file loads only when surface water is painted.
 */

export const WATER_KEEP_MASK_URL = "/data/water-keep-mask.png";

export interface WaterKeepMask {
  width: number;
  height: number;
  /** One byte per pixel, 255 to keep water and 0 to drop open ocean. */
  keep: Uint8Array;
}

let maskPromise: Promise<WaterKeepMask | null> | null = null;

/** Load the keep mask once. A failed load leaves the water map unmasked. */
export function loadWaterKeepMask(): Promise<WaterKeepMask | null> {
  if (!maskPromise) maskPromise = readMask();
  return maskPromise;
}

async function readMask(): Promise<WaterKeepMask | null> {
  if (typeof fetch !== "function") return null;
  if (typeof createImageBitmap !== "function") return null;
  if (typeof OffscreenCanvas === "undefined") return null;
  try {
    const response = await fetch(WATER_KEEP_MASK_URL);
    if (!response.ok) return null;
    const bitmap = await createImageBitmap(await response.blob());
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      bitmap.close();
      return null;
    }
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    const snap = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const keep = new Uint8Array(canvas.width * canvas.height);
    for (let i = 0, p = 0; i < snap.data.length; i += 4, p += 1) {
      keep[p] = snap.data[i] ?? 0;
    }
    return { width: canvas.width, height: canvas.height, keep };
  } catch {
    return null;
  }
}

function wrapLon(lon: number): number {
  const wrapped = ((((lon + 180) % 360) + 360) % 360) - 180;
  return wrapped === -180 ? 180 : wrapped;
}

/** True when this place may keep surface water. */
export function waterKeepAt(
  mask: WaterKeepMask,
  lon: number,
  lat: number
): boolean {
  if (mask.width < 1 || mask.height < 1) return true;
  const x = Math.min(
    mask.width - 1,
    Math.max(0, Math.floor(((wrapLon(lon) + 180) / 360) * mask.width))
  );
  const y = Math.min(
    mask.height - 1,
    Math.max(0, Math.floor(((90 - lat) / 180) * mask.height))
  );
  return (mask.keep[y * mask.width + x] ?? 0) >= 128;
}

/**
 * Drop water that sits in the open ocean. Land, lakes, bays, and a shore
 * buffer stay. A missing mask leaves every painted pixel as it was.
 */
export function maskOpenOceanWater(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  bounds: Bounds,
  mask: WaterKeepMask | null
): void {
  if (!mask || width < 1 || height < 1) return;
  const lonSpan = bounds.east - bounds.west;
  const latSpan = bounds.north - bounds.south;
  if (!(lonSpan > 0) || !(latSpan > 0)) return;
  for (let y = 0; y < height; y++) {
    const lat = bounds.north - ((y + 0.5) / height) * latSpan;
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if ((rgba[i + 3] ?? 0) < 16) continue;
      const lon = bounds.west + ((x + 0.5) / width) * lonSpan;
      if (!waterKeepAt(mask, lon, lat)) rgba[i + 3] = 0;
    }
  }
}

/** Web Mercator tile bounds for a terrain surface-water tile. */
export function mercatorTileBounds(
  z: number,
  x: number,
  y: number
): Bounds | null {
  if (!Number.isInteger(z) || z < 0 || z > 22) return null;
  const n = 2 ** z;
  if (!Number.isInteger(x) || !Number.isInteger(y)) return null;
  if (x < 0 || y < 0 || x >= n || y >= n) return null;
  const lat = (row: number): number => {
    const merc = Math.PI * (1 - (2 * row) / n);
    return (Math.atan(Math.sinh(merc)) * 180) / Math.PI;
  };
  return {
    west: (x / n) * 360 - 180,
    east: ((x + 1) / n) * 360 - 180,
    north: lat(y),
    south: lat(y + 1),
  };
}

/** Read z/y/x from a GIBS Web Mercator tile URL. */
export function mercatorTileBoundsFromUrl(url: string): Bounds | null {
  const match = /\/(\d+)\/(\d+)\/(\d+)\.png(?:\?|$)/.exec(url);
  if (!match) return null;
  return mercatorTileBounds(
    Number(match[1]),
    Number(match[3]),
    Number(match[2])
  );
}

/** Full globe, the bounds of the equirectangular water composite. */
export const WATER_WORLD_BOUNDS: Bounds = {
  south: -90,
  north: 90,
  west: -180,
  east: 180,
};
