/**
 * Cache for satellite photos, elevation, and NASA imagery tiles.
 * The app registers this from src/boot/tileCache.ts. Hosts must match
 * TILE_CACHE_HOSTS in that file.
 */
const CACHE = "roamingeye-tiles-v1";
const MAX_TILES = 280;

const HOSTS = new Set([
  "server.arcgisonline.com",
  "services.arcgisonline.com",
  "gibs.earthdata.nasa.gov",
  "gibs-a.earthdata.nasa.gov",
  "s3.amazonaws.com",
  "elevation-tiles-prod.s3.amazonaws.com",
]);

function isTile(url) {
  if (!HOSTS.has(url.hostname)) return false;
  const path = url.pathname;
  if (
    url.hostname === "server.arcgisonline.com" ||
    url.hostname === "services.arcgisonline.com"
  ) {
    return /\/tile\/\d+\/\d+\/\d+/.test(path);
  }
  if (
    url.hostname === "s3.amazonaws.com" ||
    url.hostname === "elevation-tiles-prod.s3.amazonaws.com"
  ) {
    return path.includes("/terrarium/");
  }
  return /\.(png|jpe?g)$/i.test(path) || path.includes("/wmts/");
}

async function trim(cache) {
  const keys = await cache.keys();
  if (keys.length <= MAX_TILES) return;
  const extra = keys.length - MAX_TILES;
  for (let i = 0; i < extra; i++) await cache.delete(keys[i]);
}

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name !== CACHE)
          .map((name) => caches.delete(name))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  let url;
  try {
    url = new URL(event.request.url);
  } catch {
    return;
  }
  if (!isTile(url)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(event.request);
      if (hit) return hit;
      const response = await fetch(event.request);
      if (response.ok) {
        try {
          await cache.put(event.request, response.clone());
          void trim(cache);
        } catch {
          // The picture still goes on screen if the cache is full.
        }
      }
      return response;
    })()
  );
});
