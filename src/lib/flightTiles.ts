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

export interface FlightTile {
  z: number;
  x: number;
  y: number;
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
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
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

/**
 * A short list: the fine block under the destination, then one coarser
 * block so a slow link still has something to draw. Capped so a phone
 * on a modest connection is not asked for a whole city at once.
 */
export function flightTilePlan(
  lat: number,
  lon: number,
  metresPerPixel: number
): FlightTile[] {
  const fine = imageryZoom(metresPerPixel, lat);
  const out: FlightTile[] = [];
  const seen = new Set<string>();
  addBlock(out, seen, lat, lon, fine, 1);
  addBlock(out, seen, lat, lon, fine - 1, 1);
  return out.slice(0, 18);
}

export function esriTileUrl(tile: FlightTile): string {
  return `${ESRI_IMAGERY_TILE}/${tile.z}/${tile.y}/${tile.x}`;
}

export function flightTileUrls(
  lat: number,
  lon: number,
  metresPerPixel: number
): string[] {
  return flightTilePlan(lat, lon, metresPerPixel).map(esriTileUrl);
}
