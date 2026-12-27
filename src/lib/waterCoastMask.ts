import type { Bounds } from "./imagery";
import {
  decodeWaterKeepMask,
  waterKeepBitAt,
  type WaterKeepMask,
} from "./waterKeepMaskCodec";

/**
 * OPERA paints open-ocean swaths as hard blue blocks. A coarse 1:110 million
 * land outline would hide Chesapeake Bay, Puget Sound, and the Mississippi
 * delta. This mask is a 1:50 million land and lake outline with a 20 km
 * shore buffer, so bays, deltas, lakes, and inland seas stay, and water far
 * from land drops away. The file loads only when surface water is painted.
 */

export const WATER_KEEP_MASK_URL = "/data/water-keep-mask.bin";

export type { WaterKeepMask };

let maskPromise: Promise<WaterKeepMask | null> | null = null;

/** Load the keep mask once. A failed load is not kept for the session. */
export function loadWaterKeepMask(): Promise<WaterKeepMask | null> {
  if (!maskPromise) {
    maskPromise = readMask().then((mask) => {
      if (!mask) maskPromise = null;
      return mask;
    });
  }
  return maskPromise;
}

async function readMask(): Promise<WaterKeepMask | null> {
  if (typeof fetch !== "function") return null;
  try {
    const response = await fetch(WATER_KEEP_MASK_URL);
    if (!response.ok) return null;
    const file = new Uint8Array(await response.arrayBuffer());
    return await decodeWaterKeepMask(file);
  } catch {
    maskPromise = null;
    return null;
  }
}

/** True when this place may keep surface water. */
export function waterKeepAt(
  mask: WaterKeepMask,
  lon: number,
  lat: number
): boolean {
  return waterKeepBitAt(mask, lon, lat);
}

export interface MaskWaterOptions {
  /** True when row 0 of the picture is the south edge. */
  southUp?: boolean;
  /** Mercator tiles space latitude by the projection, not by equal degrees. */
  projection?: "linear" | "mercator";
}

function mercatorY(lat: number): number {
  const clamped = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const rad = (clamped * Math.PI) / 180;
  return Math.log(Math.tan(Math.PI / 4 + rad / 2));
}

function latFromMercatorY(y: number): number {
  return ((2 * Math.atan(Math.exp(y)) - Math.PI / 2) * 180) / Math.PI;
}

function rowLatitude(
  y: number,
  height: number,
  bounds: Bounds,
  southUp: boolean,
  projection: "linear" | "mercator"
): number {
  const fromNorth = southUp ? height - 1 - y : y;
  if (projection === "mercator") {
    const northY = mercatorY(bounds.north);
    const southY = mercatorY(bounds.south);
    const t = (fromNorth + 0.5) / height;
    return latFromMercatorY(northY + t * (southY - northY));
  }
  const latSpan = bounds.north - bounds.south;
  return bounds.north - ((fromNorth + 0.5) / height) * latSpan;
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
  mask: WaterKeepMask | null,
  options: MaskWaterOptions = {}
): void {
  if (!mask || width < 1 || height < 1) return;
  const lonSpan = bounds.east - bounds.west;
  const latSpan = bounds.north - bounds.south;
  if (!(lonSpan > 0) || !(latSpan > 0)) return;
  const southUp = options.southUp === true;
  const projection = options.projection ?? "linear";
  for (let y = 0; y < height; y++) {
    const lat = rowLatitude(y, height, bounds, southUp, projection);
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
