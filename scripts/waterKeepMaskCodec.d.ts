export const WATER_KEEP_MASK_MAGIC: "RWKM";
export const WATER_KEEP_MASK_VERSION: 1;

export interface WaterKeepMask {
  width: number;
  height: number;
  bits: Uint8Array;
}

export function packWaterKeepBits(
  width: number,
  height: number,
  keep: Uint8Array
): Uint8Array;

export function unpackWaterKeepMask(
  width: number,
  height: number,
  bits: Uint8Array
): WaterKeepMask;

export function readWaterKeepMaskFile(
  file: Uint8Array
): { width: number; height: number; payload: Uint8Array } | null;

export function writeWaterKeepMaskFile(
  width: number,
  height: number,
  gzipBits: Uint8Array
): Uint8Array;

export function decodeWaterKeepMask(
  file: Uint8Array
): Promise<WaterKeepMask | null>;

export function waterKeepBitAt(
  mask: WaterKeepMask,
  lon: number,
  lat: number
): boolean;
