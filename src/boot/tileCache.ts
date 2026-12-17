/**
 * Remember satellite and elevation tiles in a service worker.
 *
 * The worker file is `public/sw.js`. It is not part of the app bundle.
 * The host list here is the one the worker uses. A test reads both.
 */

export const TILE_CACHE_HOSTS = [
  "server.arcgisonline.com",
  "services.arcgisonline.com",
  "gibs.earthdata.nasa.gov",
  "gibs-a.earthdata.nasa.gov",
  "s3.amazonaws.com",
  "elevation-tiles-prod.s3.amazonaws.com",
] as const;

/** Oldest tiles past this count leave the cache first. */
export const TILE_CACHE_MAX_COUNT = 280;
/** Oldest tiles past this many bytes leave the cache first. */
export const TILE_CACHE_MAX_BYTES = 50 * 1024 * 1024;

/**
 * How many oldest entries to drop so the cache fits the count and the
 * byte cap. Index 0 is the oldest.
 */
export function tileCacheDropCount(
  entries: readonly { bytes: number }[],
  maxCount = TILE_CACHE_MAX_COUNT,
  maxBytes = TILE_CACHE_MAX_BYTES
): number {
  let count = entries.length;
  let bytes = 0;
  for (const entry of entries) bytes += Math.max(0, entry.bytes);
  let drop = 0;
  while (drop < entries.length && (count > maxCount || bytes > maxBytes)) {
    bytes -= Math.max(0, entries[drop]?.bytes ?? 0);
    count -= 1;
    drop += 1;
  }
  return drop;
}

/** True for a tile image this app is willing to keep. */
export function isCachedTileUrl(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  const host = url.hostname;
  if (
    host === "server.arcgisonline.com" ||
    host === "services.arcgisonline.com"
  ) {
    return /\/tile\/\d+\/\d+\/\d+/.test(url.pathname);
  }
  if (
    host === "s3.amazonaws.com" ||
    host === "elevation-tiles-prod.s3.amazonaws.com"
  ) {
    return url.pathname.includes("/terrarium/");
  }
  if (
    host === "gibs.earthdata.nasa.gov" ||
    host === "gibs-a.earthdata.nasa.gov"
  ) {
    return (
      /\.(png|jpe?g)$/i.test(url.pathname) || url.pathname.includes("/wmts/")
    );
  }
  return false;
}

/** Start the tile cache. No-op in dev, and no-op when the browser cannot. */
export function enableTileCache(): void {
  if (!import.meta.env.PROD) return;
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator))
    return;
  const host = location.hostname;
  const local = host === "localhost" || host === "127.0.0.1";
  if (location.protocol !== "https:" && !local) return;
  void navigator.serviceWorker.register("/sw.js").catch(() => {
    // A blocked worker still leaves the HTTP cache. The globe keeps working.
  });
}
