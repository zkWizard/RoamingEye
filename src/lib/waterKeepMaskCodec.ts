/**
 * Compact keep-mask for surface water.
 *
 * The file is a short header plus gzip-compressed bits, north row first.
 * A set bit means that place may keep painted water. The same layout is
 * written by scripts/waterKeepMaskCodec.mjs.
 */

export const WATER_KEEP_MASK_MAGIC = "RWKM";
export const WATER_KEEP_MASK_VERSION = 1;

export interface WaterKeepMask {
  width: number;
  height: number;
  /** Bit-packed rows, north first. A set bit keeps water. */
  bits: Uint8Array;
}

export function packWaterKeepBits(
  width: number,
  height: number,
  keep: Uint8Array
): Uint8Array {
  const bits = new Uint8Array(Math.ceil((width * height) / 8));
  for (let i = 0; i < width * height; i++) {
    if (!keep[i]) continue;
    bits[i >> 3] |= 0x80 >> (i & 7);
  }
  return bits;
}

export function readWaterKeepMaskFile(
  file: Uint8Array
): { width: number; height: number; payload: Uint8Array } | null {
  if (file.length < 9) return null;
  const magic = String.fromCharCode(file[0], file[1], file[2], file[3]);
  if (magic !== WATER_KEEP_MASK_MAGIC) return null;
  if (file[4] !== WATER_KEEP_MASK_VERSION) return null;
  const width = (file[5] << 8) | file[6];
  const height = (file[7] << 8) | file[8];
  if (width < 1 || height < 1) return null;
  return { width, height, payload: file.subarray(9) };
}

export function writeWaterKeepMaskFile(
  width: number,
  height: number,
  gzipBits: Uint8Array
): Uint8Array {
  const out = new Uint8Array(9 + gzipBits.length);
  out[0] = 0x52;
  out[1] = 0x57;
  out[2] = 0x4b;
  out[3] = 0x4d;
  out[4] = WATER_KEEP_MASK_VERSION;
  out[5] = (width >> 8) & 0xff;
  out[6] = width & 0xff;
  out[7] = (height >> 8) & 0xff;
  out[8] = height & 0xff;
  out.set(gzipBits, 9);
  return out;
}

function wrapLon(lon: number): number {
  const wrapped = ((((lon + 180) % 360) + 360) % 360) - 180;
  return wrapped === -180 ? 180 : wrapped;
}

/** True when this place may keep surface water. */
export function waterKeepBitAt(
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
  const i = y * mask.width + x;
  return ((mask.bits[i >> 3] ?? 0) & (0x80 >> (i & 7))) !== 0;
}

/** Inflate a keep-mask file. Returns null when the bytes are not a mask. */
export async function decodeWaterKeepMask(
  file: Uint8Array
): Promise<WaterKeepMask | null> {
  const parsed = readWaterKeepMaskFile(file);
  if (!parsed) return null;
  if (typeof DecompressionStream !== "function") return null;
  try {
    const payload = new Uint8Array(parsed.payload.byteLength);
    payload.set(parsed.payload);
    const stream = new Blob([payload])
      .stream()
      .pipeThrough(new DecompressionStream("gzip"));
    const bits = new Uint8Array(await new Response(stream).arrayBuffer());
    const expected = Math.ceil((parsed.width * parsed.height) / 8);
    if (bits.length < expected) return null;
    return { width: parsed.width, height: parsed.height, bits };
  } catch {
    return null;
  }
}
