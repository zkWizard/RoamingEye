/**
 * A small PMTiles v3 reader. Overture publishes buildings as one archive
 * of about 180 GB. Only the directory and the tiles under the camera are
 * fetched, with HTTP range requests. No key.
 *
 * The directory encoding follows the v3 spec: delta tile ids, then run
 * lengths, lengths, and offsets. A zero offset means the blob sits right
 * after the previous one.
 */

export interface TileEntry {
  tileId: number;
  runLength: number;
  length: number;
  offset: number;
}

export interface PmHeader {
  rootOffset: number;
  rootLength: number;
  leafOffset: number;
  tileOffset: number;
  internalCompression: number;
  tileCompression: number;
  minZoom: number;
  maxZoom: number;
}

const HEADER_BYTES = 127;
const FIRST_RANGE = 16384;
/** A single tile or directory. Larger than this is refused. */
const MAX_RANGE = 8_000_000;

export function zxyToTileId(z: number, x: number, y: number): number {
  let acc = 0;
  for (let tz = 0; tz < z; tz++) acc += (1 << tz) * (1 << tz);
  let d = 0;
  const n = 1 << z;
  let s = n >> 1;
  while (s > 0) {
    const rx = (x & s) > 0 ? 1 : 0;
    const ry = (y & s) > 0 ? 1 : 0;
    d += s * s * ((3 * rx) ^ ry);
    [x, y] = rotate(n, x, y, rx, ry);
    s >>= 1;
  }
  return acc + d;
}

function rotate(
  n: number,
  x: number,
  y: number,
  rx: number,
  ry: number
): [number, number] {
  if (ry === 0) {
    if (rx === 1) {
      x = n - 1 - x;
      y = n - 1 - y;
    }
    return [y, x];
  }
  return [x, y];
}

export function readVarint(
  buf: Uint8Array,
  index: number
): { value: number; index: number } {
  let value = 0;
  let shift = 0;
  let i = index;
  while (i < buf.length && shift <= 56) {
    const byte = buf[i];
    i += 1;
    value += (byte & 0x7f) * 2 ** shift;
    if ((byte & 0x80) === 0) return { value, index: i };
    shift += 7;
  }
  throw new Error("Bad PMTiles number");
}

export function decodeDirectory(raw: Uint8Array): TileEntry[] {
  let i = 0;
  const countRead = readVarint(raw, i);
  i = countRead.index;
  const count = countRead.value;
  const ids: number[] = [];
  let last = 0;
  for (let k = 0; k < count; k++) {
    const delta = readVarint(raw, i);
    i = delta.index;
    last += delta.value;
    ids.push(last);
  }
  const runs: number[] = [];
  for (let k = 0; k < count; k++) {
    const run = readVarint(raw, i);
    i = run.index;
    runs.push(run.value);
  }
  const lengths: number[] = [];
  for (let k = 0; k < count; k++) {
    const length = readVarint(raw, i);
    i = length.index;
    lengths.push(length.value);
  }
  const entries: TileEntry[] = [];
  for (let k = 0; k < count; k++) {
    const read = readVarint(raw, i);
    i = read.index;
    const offset =
      read.value === 0 && k > 0
        ? entries[k - 1].offset + entries[k - 1].length
        : read.value - 1;
    entries.push({
      tileId: ids[k],
      runLength: runs[k],
      length: lengths[k],
      offset,
    });
  }
  return entries;
}

/** The entry whose run covers this tile id, or the leaf pointer to follow. */
export function findEntry(
  entries: readonly TileEntry[],
  tileId: number
): TileEntry | null {
  let lo = 0;
  let hi = entries.length - 1;
  let found: TileEntry | null = null;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const entry = entries[mid];
    if (entry.tileId <= tileId) {
      found = entry;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  if (!found) return null;
  if (found.runLength === 0) return found;
  if (tileId < found.tileId + found.runLength) return found;
  return null;
}

export function readHeader(buf: Uint8Array): PmHeader {
  if (buf.length < HEADER_BYTES) throw new Error("Short PMTiles header");
  const magic = String.fromCharCode(
    buf[0],
    buf[1],
    buf[2],
    buf[3],
    buf[4],
    buf[5],
    buf[6]
  );
  if (magic !== "PMTiles" || buf[7] !== 3)
    throw new Error("Not a PMTiles v3 archive");
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  return {
    rootOffset: Number(view.getBigUint64(8, true)),
    rootLength: Number(view.getBigUint64(16, true)),
    leafOffset: Number(view.getBigUint64(40, true)),
    tileOffset: Number(view.getBigUint64(56, true)),
    internalCompression: buf[97],
    tileCompression: buf[98],
    minZoom: buf[100],
    maxZoom: buf[101],
  };
}

/** Gzip (2) is what Overture ships. 1 is already plain. */
export async function maybeDecompress(
  bytes: Uint8Array,
  compression: number
): Promise<Uint8Array> {
  if (compression === 0 || compression === 1) return bytes;
  if (compression !== 2) throw new Error("Unsupported PMTiles compression");
  const copy = new Uint8Array(bytes);
  const stream = new Blob([copy])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function fetchRange(
  url: string,
  start: number,
  length: number
): Promise<Uint8Array> {
  if (!(length > 0) || length > MAX_RANGE) throw new Error("PMTiles range");
  const end = start + length - 1;
  const res = await fetch(url, {
    headers: { Range: `bytes=${start}-${end}` },
    cache: "force-cache",
  });
  if (res.status !== 206) {
    await res.body?.cancel();
    throw new Error("PMTiles range was not partial");
  }
  const buf = new Uint8Array(await res.arrayBuffer());
  if (buf.byteLength !== length) throw new Error("PMTiles range length");
  return buf;
}

/**
 * One archive. The header and root directory are read once. Leaf
 * directories are cached, because a city view reuses them.
 */
export class PmArchive {
  private header: PmHeader | null = null;
  private root: TileEntry[] | null = null;
  private opening: Promise<void> | null = null;
  private readonly leaves = new Map<number, Promise<TileEntry[]>>();

  constructor(private readonly url: string) {}

  async ready(): Promise<void> {
    if (this.root && this.header) return;
    if (!this.opening) {
      this.opening = this.loadHeader().finally(() => {
        this.opening = null;
      });
    }
    await this.opening;
  }

  private async loadHeader(): Promise<void> {
    const bytes = await fetchRange(this.url, 0, FIRST_RANGE);
    const header = readHeader(bytes);
    const end = header.rootOffset + header.rootLength;
    if (end > bytes.length) throw new Error("PMTiles root does not fit");
    const raw = await maybeDecompress(
      bytes.subarray(header.rootOffset, end),
      header.internalCompression
    );
    this.header = header;
    this.root = decodeDirectory(raw);
  }

  async getTile(z: number, x: number, y: number): Promise<Uint8Array | null> {
    await this.ready();
    const header = this.header;
    const root = this.root;
    if (!header || !root) return null;
    if (z < header.minZoom || z > header.maxZoom) return null;
    const id = zxyToTileId(z, x, y);
    let entry = findEntry(root, id);
    if (!entry) return null;
    if (entry.runLength === 0) {
      const leaf = await this.leaf(entry.offset, entry.length);
      entry = findEntry(leaf, id);
      if (!entry || entry.runLength === 0) return null;
    }
    const blob = await fetchRange(
      this.url,
      header.tileOffset + entry.offset,
      entry.length
    );
    return maybeDecompress(blob, header.tileCompression);
  }

  private leaf(offset: number, length: number): Promise<TileEntry[]> {
    const cached = this.leaves.get(offset);
    if (cached) return cached;
    const job = (async () => {
      const header = this.header;
      if (!header) throw new Error("PMTiles header");
      const blob = await fetchRange(
        this.url,
        header.leafOffset + offset,
        length
      );
      const raw = await maybeDecompress(blob, header.internalCompression);
      return decodeDirectory(raw);
    })();
    this.leaves.set(offset, job);
    return job;
  }
}
