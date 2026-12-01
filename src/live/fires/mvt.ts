import type { FireDetection } from "./types";

/**
 * Read point features out of a GIBS VIIRS thermal-anomaly vector tile.
 * Properties carry latitude and longitude, so the tile geometry is skipped.
 * A gzip body (the tiles are served Content-Encoding: gzip) is inflated
 * first. Browsers usually inflate that before the bytes arrive; a raw
 * gzip payload is still accepted.
 */
export async function parseViirsTile(
  bytes: Uint8Array
): Promise<FireDetection[]> {
  if (bytes.length === 0) return [];
  const raw = await inflateGzip(bytes);
  return detectionsFromMvt(raw);
}

export async function inflateGzip(bytes: Uint8Array): Promise<Uint8Array> {
  if (bytes.length < 2 || bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes;
  if (typeof DecompressionStream === "undefined") {
    throw new Error("This browser cannot unpack the fire tile");
  }
  const stream = new Blob([bytes as BlobPart])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"));
  const buf = await new Response(stream).arrayBuffer();
  return new Uint8Array(buf);
}

interface Field {
  field: number;
  wire: number;
  num?: number;
  bytes?: Uint8Array;
}

function detectionsFromMvt(bytes: Uint8Array): FireDetection[] {
  let fields: Field[];
  try {
    fields = readFields(bytes, 0, bytes.length);
  } catch {
    throw new Error("Could not read the fire tile");
  }
  const out: FireDetection[] = [];
  for (const field of fields) {
    if (field.field !== 3 || !field.bytes) continue;
    out.push(...detectionsFromLayer(field.bytes));
  }
  return out;
}

function detectionsFromLayer(bytes: Uint8Array): FireDetection[] {
  const keys: string[] = [];
  const values: unknown[] = [];
  const features: Uint8Array[] = [];
  for (const field of readFields(bytes, 0, bytes.length)) {
    if (field.field === 3 && field.bytes) keys.push(decodeText(field.bytes));
    else if (field.field === 4 && field.bytes)
      values.push(parseValue(field.bytes));
    else if (field.field === 2 && field.bytes) features.push(field.bytes);
  }
  const out: FireDetection[] = [];
  for (let index = 0; index < features.length; index += 1) {
    const detection = detectionFromFeature(
      features[index]!,
      keys,
      values,
      index
    );
    if (detection) out.push(detection);
  }
  return out;
}

function detectionFromFeature(
  bytes: Uint8Array,
  keys: readonly string[],
  values: readonly unknown[],
  index: number
): FireDetection | null {
  const tags: number[] = [];
  for (const field of readFields(bytes, 0, bytes.length)) {
    if (field.field !== 2) continue;
    if (field.wire === 0 && field.num !== undefined) tags.push(field.num);
    else if (field.bytes) tags.push(...readPackedVarints(field.bytes));
  }
  const props: Record<string, unknown> = {};
  for (let i = 0; i + 1 < tags.length; i += 2) {
    const key = keys[tags[i]!];
    if (!key) continue;
    props[key] = values[tags[i + 1]!];
  }
  const lat = asNumber(lookup(props, "LATITUDE"));
  const lon = asNumber(lookup(props, "LONGITUDE"));
  if (lat === null || lon === null) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  const satellite = asString(lookup(props, "SATELLITE"));
  const uid = asString(lookup(props, "UID"));
  const acquiredDate = asString(lookup(props, "ACQ_DATE"));
  const acquiredTime = asString(lookup(props, "ACQ_TIME"));
  return {
    id: `${satellite ?? "VIIRS"}:${uid ?? index}:${lat.toFixed(4)}:${lon.toFixed(4)}`,
    lat,
    lon,
    frp: asNumber(lookup(props, "FRP")),
    confidence: asString(lookup(props, "CONFIDENCE")),
    acquiredDate,
    acquiredTime,
    satellite,
    dayNight: asString(lookup(props, "DAYNIGHT")),
    uid,
  };
}

function lookup(props: Record<string, unknown>, name: string): unknown {
  if (name in props) return props[name];
  const lower = name.toLowerCase();
  for (const key of Object.keys(props)) {
    if (key.toLowerCase() === lower) return props[key];
  }
  return undefined;
}

function parseValue(bytes: Uint8Array): unknown {
  for (const field of readFields(bytes, 0, bytes.length)) {
    if (field.field === 1 && field.bytes) return decodeText(field.bytes);
    if (field.field === 2 && field.wire === 5 && field.bytes) {
      return new DataView(
        field.bytes.buffer,
        field.bytes.byteOffset,
        field.bytes.byteLength
      ).getFloat32(0, true);
    }
    if (field.field === 3 && field.wire === 1 && field.bytes) {
      return new DataView(
        field.bytes.buffer,
        field.bytes.byteOffset,
        field.bytes.byteLength
      ).getFloat64(0, true);
    }
    if ((field.field === 4 || field.field === 5) && field.num !== undefined) {
      return field.num;
    }
    if (field.field === 6 && field.num !== undefined) {
      return zigzag(field.num);
    }
    if (field.field === 7 && field.num !== undefined) return field.num !== 0;
  }
  return null;
}

function zigzag(value: number): number {
  return (value >>> 1) ^ -(value & 1);
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function asString(value: unknown): string | null {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return null;
}

const textDecoder = new TextDecoder();

function decodeText(bytes: Uint8Array): string {
  return textDecoder.decode(bytes);
}

function readPackedVarints(bytes: Uint8Array): number[] {
  const out: number[] = [];
  let pos = 0;
  while (pos < bytes.length) {
    const [value, next] = readVarint(bytes, pos);
    out.push(value);
    pos = next;
  }
  return out;
}

function readFields(bytes: Uint8Array, start: number, end: number): Field[] {
  const out: Field[] = [];
  let pos = start;
  while (pos < end) {
    const [tag, afterTag] = readVarint(bytes, pos);
    pos = afterTag;
    const field = tag >>> 3;
    const wire = tag & 7;
    if (wire === 0) {
      const [num, next] = readVarint(bytes, pos);
      out.push({ field, wire, num });
      pos = next;
    } else if (wire === 2) {
      const [length, next] = readVarint(bytes, pos);
      pos = next;
      if (length < 0 || pos + length > bytes.length) {
        throw new Error("Could not read the fire tile");
      }
      out.push({ field, wire, bytes: bytes.subarray(pos, pos + length) });
      pos += length;
    } else if (wire === 5) {
      if (pos + 4 > bytes.length)
        throw new Error("Could not read the fire tile");
      out.push({ field, wire, bytes: bytes.subarray(pos, pos + 4) });
      pos += 4;
    } else if (wire === 1) {
      if (pos + 8 > bytes.length)
        throw new Error("Could not read the fire tile");
      out.push({ field, wire, bytes: bytes.subarray(pos, pos + 8) });
      pos += 8;
    } else {
      throw new Error("Could not read the fire tile");
    }
  }
  return out;
}

function readVarint(bytes: Uint8Array, pos: number): [number, number] {
  let result = 0;
  let shift = 0;
  while (pos < bytes.length && shift <= 28) {
    const byte = bytes[pos]!;
    pos += 1;
    result += (byte & 0x7f) * 2 ** shift;
    if ((byte & 0x80) === 0) return [result, pos];
    shift += 7;
  }
  // Values wider than 31 bits (a large UID) still fit in a JS number.
  while (pos < bytes.length && shift <= 49) {
    const byte = bytes[pos]!;
    pos += 1;
    result += (byte & 0x7f) * 2 ** shift;
    if ((byte & 0x80) === 0) return [result, pos];
    shift += 7;
  }
  throw new Error("Could not read the fire tile");
}
