/**
 * Second hosts for the basemap, and a small cache of the coarse tiles.
 *
 * Esri World Imagery is also published on services.arcgisonline.com.
 * Terrarium is the same AWS bucket in virtual-hosted form. GIBS answers
 * on gibs-a when the main host does not. Zoom 0 to 2 are stored so a later
 * outage of both hosts still has a world view. Finer tiles are not stored.
 */

import {
  LAST_GOOD_FEEDS,
  decodeLastGood,
  noteLastGood,
  sharedLastGoodStore,
  type LastGoodStore,
} from "./lastGood";
import { isAbortError } from "./net";

const HOST_SWAPS: readonly (readonly [string, string])[] = [
  ["https://server.arcgisonline.com/", "https://services.arcgisonline.com/"],
  [
    "https://s3.amazonaws.com/elevation-tiles-prod/",
    "https://elevation-tiles-prod.s3.amazonaws.com/",
  ],
  ["https://gibs.earthdata.nasa.gov/", "https://gibs-a.earthdata.nasa.gov/"],
];

/** Deepest zoom whose bytes are kept. z=2 is 16 tiles per layer. */
export const TILE_CACHE_MAX_ZOOM = 2;

let lastFreshNote = 0;

/** Swap a known tile host. Null when this URL has no second host. */
export function fallbackTileUrl(url: string): string | null {
  for (const [from, to] of HOST_SWAPS) {
    if (url.startsWith(from)) return to + url.slice(from.length);
  }
  return null;
}

/** Zoom of an Esri or Terrarium tile, or null for any other URL. */
export function tileCacheZoom(url: string): number | null {
  const terrarium = /\/terrarium\/(\d+)\/\d+\/\d+\.png(?:$|\?)/.exec(url);
  if (terrarium) return Number(terrarium[1]);
  const esri = /\/tile\/(\d+)\/\d+\/\d+(?:$|\?)/.exec(url);
  if (esri) return Number(esri[1]);
  return null;
}

export function resetTileFallbackForTests(): void {
  lastFreshNote = 0;
}

interface StoredTile {
  contentType: string;
  base64: string;
}

/**
 * Fetch a tile, then the alternate host, then a stored coarse copy.
 * Aborts are not retried. A live success of zoom 0 to 2 is stored under
 * the primary URL so the next outage can rebuild that tile.
 */
export async function fetchTileWithFallback(
  url: string,
  init?: RequestInit,
  deps?: {
    fetchImpl?: typeof fetch;
    store?: LastGoodStore;
    now?: () => number;
  }
): Promise<Response> {
  const fetchImpl = deps?.fetchImpl ?? fetch;
  const store = deps?.store ?? sharedLastGoodStore();
  const now = deps?.now ?? Date.now;
  if (init?.signal?.aborted) {
    throw new DOMException("Aborted", "AbortError");
  }
  const alt = fallbackTileUrl(url);
  const urls = alt ? [url, alt] : [url];
  let lastResponse: Response | null = null;
  let lastError: unknown = null;
  for (const candidate of urls) {
    try {
      const response = await fetchImpl(candidate, init);
      if (response.ok) {
        const savedAt = now();
        noteFreshBasemap(savedAt);
        await retainTile(url, response, savedAt, store);
        return response;
      }
      lastResponse = response;
      // A missing tile is missing on the second host too. Asking again
      // only doubles the 404s for GIBS edge tiles that were never published.
      if (response.status === 404) break;
    } catch (err) {
      if (isAbortError(err) || init?.signal?.aborted) throw err;
      lastError = err;
    }
  }
  const cached = await readTile(url, store);
  if (cached) {
    noteLastGood(LAST_GOOD_FEEDS.basemap, cached.savedAt, true);
    const body = new ArrayBuffer(cached.bytes.byteLength);
    new Uint8Array(body).set(cached.bytes);
    return new Response(body, {
      status: 200,
      headers: { "content-type": cached.contentType },
    });
  }
  if (lastResponse) return lastResponse;
  throw lastError instanceof Error ? lastError : new Error("Tile fetch failed");
}

function noteFreshBasemap(savedAt: number): void {
  if (lastFreshNote !== 0 && savedAt - lastFreshNote < 10_000) return;
  lastFreshNote = savedAt;
  noteLastGood(LAST_GOOD_FEEDS.basemap, savedAt, false);
}

async function retainTile(
  url: string,
  response: Response,
  savedAt: number,
  store: LastGoodStore
): Promise<void> {
  const zoom = tileCacheZoom(url);
  if (zoom === null || zoom > TILE_CACHE_MAX_ZOOM) return;
  const type = response.headers.get("content-type") ?? "";
  if (type.includes("html") || type.includes("xml") || type.includes("json")) {
    return;
  }
  let copy: Response;
  try {
    copy = response.clone();
  } catch {
    return;
  }
  const bytes = new Uint8Array(await copy.arrayBuffer());
  if (bytes.byteLength === 0) return;
  const data: StoredTile = {
    contentType: type || "application/octet-stream",
    base64: bytesToBase64(bytes),
  };
  try {
    await store.write(tileKey(url), JSON.stringify({ savedAt, data }));
  } catch {
    // The tile still draws. The next success can try the store again.
  }
}

async function readTile(
  url: string,
  store: LastGoodStore
): Promise<{ savedAt: number; contentType: string; bytes: Uint8Array } | null> {
  const raw = await store.read(tileKey(url)).catch(() => null);
  const decoded = decodeLastGood<StoredTile>(raw);
  if (!decoded || typeof decoded.data?.base64 !== "string") return null;
  try {
    return {
      savedAt: decoded.savedAt,
      contentType: decoded.data.contentType || "application/octet-stream",
      bytes: base64ToBytes(decoded.data.base64),
    };
  } catch {
    return null;
  }
}

function tileKey(url: string): string {
  return `tile:${url}`;
}

function bytesToBase64(bytes: Uint8Array): string {
  const chunk = 0x4000;
  let binary = "";
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}
