/**
 * Slippy tiles to fetch before a flight or a zoom arrives.
 *
 * The camera moves too fast to ask the mesh for every altitude on the way.
 * These URLs go into the HTTP cache, so the tiles the landing actually
 * draws are already on the machine.
 */

const MERCATOR_MPP_Z0 = 156543.03392804097;

export const ESRI_IMAGERY_TILE =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile";

/** Close city searches land near this ground size, so the warm list matches. */
export const CITY_WARM_MPP = 5;
/** A place wider than this is a region, not a city close-up. */
export const CITY_WARM_SPAN_DEG = 1.5;
const DESKTOP_WARM_CAP = 18;
const PHONE_WARM_CAP = 12;
const HIGHLIGHT_DESKTOP_CAP = 8;
const HIGHLIGHT_PHONE_CAP = 5;
const DESKTOP_WARM_JOBS = 6;
const PHONE_WARM_JOBS = 3;

export interface FlightTile {
  z: number;
  x: number;
  y: number;
}

export interface CityWarmOptions {
  phone?: boolean;
  highlight?: boolean;
  /**
   * Landing ground size. A search warm leaves this out, because the
   * landing height is not known yet, and uses the city default.
   */
  metresPerPixel?: number;
}

/**
 * Web Mercator zoom whose pixels are about the size of the screen pixels.
 * A city view (finer than 80 m per pixel) asks for one level more, matching
 * the satellite overlay's 512px canvas.
 */
export function imageryZoom(metresPerPixel: number, latDeg: number): number {
  if (!(metresPerPixel > 0)) return 2;
  const cos = Math.max(0.2, Math.abs(Math.cos((latDeg * Math.PI) / 180)));
  const raw = Math.log2((MERCATOR_MPP_Z0 * cos) / metresPerPixel);
  let zoom = Math.round(raw);
  if (metresPerPixel < 80) zoom += 1;
  return Math.min(18, Math.max(2, zoom));
}

function clampIndex(value: number, n: number): number {
  if (value < 0) return 0;
  if (value >= n) return n - 1;
  return value;
}

/** Centre tile of a lat/lon at zoom `z`. Longitude wraps. Latitude clamps. */
export function slippyTileAt(
  latDeg: number,
  lonDeg: number,
  z: number
): FlightTile {
  const n = 2 ** z;
  const x = Math.floor(((lonDeg + 180) / 360) * n);
  const lat = (Math.max(-85, Math.min(85, latDeg)) * Math.PI) / 180;
  const y = Math.floor(
    ((1 - Math.log(Math.tan(lat) + 1 / Math.cos(lat)) / Math.PI) / 2) * n
  );
  const wrapped = ((x % n) + n) % n;
  return { z, x: wrapped, y: clampIndex(y, n) };
}

function addBlock(
  out: FlightTile[],
  seen: Set<string>,
  lat: number,
  lon: number,
  z: number,
  radius: number
): void {
  if (z < 1) return;
  const center = slippyTileAt(lat, lon, z);
  const n = 2 ** z;
  // Centre first, then the ring around it, so the tile under the landing
  // is in the cache before the edges of the view.
  for (let ring = 0; ring <= radius; ring++) {
    for (let dy = -ring; dy <= ring; dy++) {
      for (let dx = -ring; dx <= ring; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
        const x = (((center.x + dx) % n) + n) % n;
        const y = center.y + dy;
        if (y < 0 || y >= n) continue;
        const key = `${z}/${y}/${x}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ z, x, y });
      }
    }
  }
}

function spanDegrees(
  boundingBox: [number, number, number, number] | null | undefined
): number {
  if (!boundingBox) return 0;
  const latSpan = Math.abs(boundingBox[1] - boundingBox[0]);
  const west = boundingBox[2];
  const east = boundingBox[3];
  const lonSpan = east >= west ? east - west : east + 360 - west;
  return Math.max(latSpan, lonSpan > 180 ? 360 - lonSpan : lonSpan);
}

/** True when a search hit is small enough to open as a city close-up. */
export function cityLikePlace(
  boundingBox: [number, number, number, number] | null | undefined
): boolean {
  const span = spanDegrees(boundingBox);
  if (!boundingBox) return true;
  return span > 0 && span <= CITY_WARM_SPAN_DEG;
}

export function cityWarmCap(options: CityWarmOptions = {}): number {
  if (options.highlight) {
    return options.phone ? HIGHLIGHT_PHONE_CAP : HIGHLIGHT_DESKTOP_CAP;
  }
  return options.phone ? PHONE_WARM_CAP : DESKTOP_WARM_CAP;
}

/**
 * A short list for a flight already under way: the fine block under the
 * destination, then one coarser block so a slow link still has something
 * to draw. Capped so a phone on a modest connection is not asked for a
 * whole city at once.
 */
export function flightTilePlan(
  lat: number,
  lon: number,
  metresPerPixel: number,
  cap = DESKTOP_WARM_CAP
): FlightTile[] {
  const fine = imageryZoom(metresPerPixel, lat);
  const out: FlightTile[] = [];
  const seen = new Set<string>();
  addBlock(out, seen, lat, lon, fine, 1);
  addBlock(out, seen, lat, lon, fine - 1, 1);
  return out.slice(0, Math.max(1, cap));
}

/**
 * Tiles to warm as soon as a city is chosen, or while its row is highlighted.
 * The middle zoom comes first so the landing is a readable photo, then the
 * street zoom fills the centre of the view. A highlight asks for fewer tiles.
 */
export function cityWarmPlan(
  lat: number,
  lon: number,
  options: CityWarmOptions = {}
): FlightTile[] {
  const mpp =
    options.metresPerPixel != null && options.metresPerPixel > 0
      ? options.metresPerPixel
      : CITY_WARM_MPP;
  const fine = imageryZoom(mpp, lat);
  const middle = Math.max(2, fine - 2);
  const out: FlightTile[] = [];
  const seen = new Set<string>();
  addBlock(out, seen, lat, lon, middle, options.highlight ? 0 : 1);
  if (!options.highlight) {
    addBlock(out, seen, lat, lon, middle + 1, 0);
    addBlock(out, seen, lat, lon, fine, 1);
  } else {
    addBlock(out, seen, lat, lon, fine, 0);
  }
  return out.slice(0, cityWarmCap(options));
}

export function esriTileUrl(tile: FlightTile): string {
  return `${ESRI_IMAGERY_TILE}/${tile.z}/${tile.y}/${tile.x}`;
}

export function flightTileUrls(
  lat: number,
  lon: number,
  metresPerPixel: number,
  cap = DESKTOP_WARM_CAP
): string[] {
  return flightTilePlan(lat, lon, metresPerPixel, cap).map(esriTileUrl);
}

export function cityWarmUrls(
  lat: number,
  lon: number,
  options: CityWarmOptions = {}
): string[] {
  return cityWarmPlan(lat, lon, options).map(esriTileUrl);
}

let warmAbort: AbortController | null = null;
let warmKey = "";
let warmHighlight = false;
let warmQueue: string[] = [];
let warmSeen = new Set<string>();
let warmNext = 0;
let warmActive = 0;
let warmJobs = DESKTOP_WARM_JOBS;
let warmGen = 0;
let cancelQueued = false;

function warmCityKey(lat: number, lon: number, phone: boolean): string {
  return `${lat.toFixed(3)}:${lon.toFixed(3)}:${phone ? "m" : "d"}`;
}

function pumpCityWarm(abort: AbortController): void {
  const gen = warmGen;
  while (
    warmActive < warmJobs &&
    warmNext < warmQueue.length &&
    !abort.signal.aborted
  ) {
    const url = warmQueue[warmNext++];
    if (!url) return;
    warmActive += 1;
    void fetch(url, { cache: "force-cache", signal: abort.signal })
      .catch(() => {
        // A missed warm is a slower tile later. The globe still asks.
      })
      .finally(() => {
        if (gen !== warmGen) return;
        warmActive -= 1;
        if (warmAbort === abort) pumpCityWarm(abort);
      });
  }
}

function enqueueCityWarm(urls: readonly string[]): void {
  for (const url of urls) {
    if (warmSeen.has(url)) continue;
    warmSeen.add(url);
    warmQueue.push(url);
  }
}

/**
 * Fetch a bounded city photo list into the HTTP cache. A new city cancels
 * the previous warm. Choosing the city that is already warming keeps that
 * in-flight list and adds any tiles the pick still needs.
 * Failures are ignored: the globe still asks later.
 */
export function warmCityPhoto(
  lat: number,
  lon: number,
  options: CityWarmOptions = {}
): void {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
  // A pick runs in the same turn as the list close. Keep the warm that
  // close asked to cancel, then decide whether this city can reuse it.
  cancelQueued = false;
  const phone = options.phone === true;
  const key = warmCityKey(lat, lon, phone);
  const urls = cityWarmUrls(lat, lon, options);
  if (key === warmKey && warmAbort && !warmAbort.signal.aborted) {
    if (options.highlight && warmHighlight) return;
    warmHighlight = false;
    warmJobs = phone ? PHONE_WARM_JOBS : DESKTOP_WARM_JOBS;
    enqueueCityWarm(urls);
    pumpCityWarm(warmAbort);
    return;
  }
  warmAbort?.abort();
  warmGen += 1;
  const abort = new AbortController();
  warmAbort = abort;
  warmKey = key;
  warmHighlight = options.highlight === true;
  warmQueue = [];
  warmSeen = new Set<string>();
  warmNext = 0;
  warmActive = 0;
  warmJobs = phone ? PHONE_WARM_JOBS : DESKTOP_WARM_JOBS;
  enqueueCityWarm(urls);
  pumpCityWarm(abort);
}

function abortCityWarm(): void {
  warmGen += 1;
  warmAbort?.abort();
  warmAbort = null;
  warmKey = "";
  warmHighlight = false;
  warmQueue = [];
  warmSeen = new Set<string>();
  warmNext = 0;
  warmActive = 0;
}

/**
 * Stop a highlight warm when the search list closes. The abort waits until
 * the current turn ends, so choosing that same city can keep the warm.
 */
export function cancelCityWarm(): void {
  cancelQueued = true;
  queueMicrotask(() => {
    if (!cancelQueued) return;
    cancelQueued = false;
    abortCityWarm();
  });
}
