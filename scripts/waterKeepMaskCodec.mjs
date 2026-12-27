/**
 * Compact keep-mask for surface water.
 *
 * The file is a short header plus gzip-compressed bits, north row first.
 * A set bit means that place may keep painted water. The same decoder
 * reads the file in the app, the unit test, and the build script.
 */

export const WATER_KEEP_MASK_MAGIC = "RWKM";
export const WATER_KEEP_MASK_VERSION = 1;

/**
 * @param {number} width
 * @param {number} height
 * @param {Uint8Array} keep one byte per pixel, nonzero to keep
 * @returns {Uint8Array}
 */
export function packWaterKeepBits(width, height, keep) {
  const bits = new Uint8Array(Math.ceil((width * height) / 8));
  for (let i = 0; i < width * height; i++) {
    if (!keep[i]) continue;
    bits[i >> 3] |= 0x80 >> (i & 7);
  }
  return bits;
}

/**
 * @param {number} width
 * @param {number} height
 * @param {Uint8Array} bits
 * @returns {{ width: number, height: number, bits: Uint8Array }}
 */
export function unpackWaterKeepMask(width, height, bits) {
  return { width, height, bits };
}

/**
 * @param {Uint8Array} file
 * @returns {{ width: number, height: number, payload: Uint8Array } | null}
 */
export function readWaterKeepMaskFile(file) {
  if (file.length < 9) return null;
  const magic = String.fromCharCode(file[0], file[1], file[2], file[3]);
  if (magic !== WATER_KEEP_MASK_MAGIC) return null;
  if (file[4] !== WATER_KEEP_MASK_VERSION) return null;
  const width = (file[5] << 8) | file[6];
  const height = (file[7] << 8) | file[8];
  if (width < 1 || height < 1) return null;
  return { width, height, payload: file.subarray(9) };
}

/**
 * @param {number} width
 * @param {number} height
 * @param {Uint8Array} gzipBits
 * @returns {Uint8Array}
 */
export function writeWaterKeepMaskFile(width, height, gzipBits) {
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

/**
 * Inflate a keep-mask file. The app, the unit test, and the build script
 * all read the file through this decoder.
 * @param {Uint8Array} file
 * @returns {Promise<{ width: number, height: number, bits: Uint8Array } | null>}
 */
export async function decodeWaterKeepMask(file) {
  const parsed = readWaterKeepMaskFile(file);
  if (!parsed) return null;
  if (typeof DecompressionStream !== "function") return null;
  try {
    const stream = new Blob([parsed.payload])
      .stream()
      .pipeThrough(new DecompressionStream("gzip"));
    const bits = new Uint8Array(await new Response(stream).arrayBuffer());
    const expected = Math.ceil((parsed.width * parsed.height) / 8);
    if (bits.length < expected) return null;
    return unpackWaterKeepMask(parsed.width, parsed.height, bits);
  } catch {
    return null;
  }
}

/**
 * @param {{ width: number, height: number, bits: Uint8Array }} mask
 * @param {number} lon
 * @param {number} lat
 * @returns {boolean}
 */
export function waterKeepBitAt(mask, lon, lat) {
  if (mask.width < 1 || mask.height < 1) return true;
  const wrapped = ((((lon + 180) % 360) + 360) % 360) - 180;
  const lonNorm = wrapped === -180 ? 180 : wrapped;
  const x = Math.min(
    mask.width - 1,
    Math.max(0, Math.floor(((lonNorm + 180) / 360) * mask.width))
  );
  const y = Math.min(
    mask.height - 1,
    Math.max(0, Math.floor(((90 - lat) / 180) * mask.height))
  );
  const i = y * mask.width + x;
  return ((mask.bits[i >> 3] ?? 0) & (0x80 >> (i & 7))) !== 0;
}
