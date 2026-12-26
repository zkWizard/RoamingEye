/**
 * Cache for satellite photos, elevation, and NASA imagery tiles.
 * The app registers this from src/boot/tileCache.ts, and only after
 * the first sharp picture. Hosts and caps must match that file.
 * The app shell (the page, scripts, and styles) is never stored here,
 * so a new deploy is always the new files.
 */
const CACHE = "roamingeye-tiles-v1";
const MAX_TILES = 280;
const MAX_BYTES = 50 * 1024 * 1024;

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

function tileBytes(response) {
  const header = Number(response.headers.get("content-length"));
  if (header > 0) return header;
  return 20000;
}

async function trim(cache) {
  const keys = await cache.keys();
  const sizes = [];
  let total = 0;
  for (const key of keys) {
    const hit = await cache.match(key);
    const bytes = hit ? tileBytes(hit) : 0;
    sizes.push(bytes);
    total += bytes;
  }
  let drop = 0;
  let count = keys.length;
  while (drop < keys.length && (count > MAX_TILES || total > MAX_BYTES)) {
    total -= sizes[drop];
    count -= 1;
    drop += 1;
  }
  for (let i = 0; i < drop; i++) await cache.delete(keys[i]);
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
  if (event.request.mode === "navigate") return;
  const dest = event.request.destination;
  if (
    dest === "document" ||
    dest === "script" ||
    dest === "style" ||
    dest === "worker"
  ) {
    return;
  }
  let url;
  try {
    url = new URL(event.request.url);
  } catch {
    return;
  }
  if (url.origin === self.location.origin) return;
  if (!isTile(url)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(event.request);
      if (hit) return hit;
      const response = await fetch(event.request);
      if (response.ok && response.type !== "opaque") {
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
