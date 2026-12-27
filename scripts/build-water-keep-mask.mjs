/**
 * Rebuild public/data/water-keep-mask.bin from Natural Earth 1:50 million
 * land and lakes. The mask keeps water on land, in lakes, in inland seas
 * that land treats as holes, and within 20 km of the shore. Open-ocean
 * swaths drop away.
 *
 *   node scripts/build-water-keep-mask.mjs
 *
 * Natural Earth is public domain. The committed file is the runtime mask.
 */
import { writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import {
  packWaterKeepBits,
  readWaterKeepMaskFile,
  unpackWaterKeepMask,
  waterKeepBitAt,
  writeWaterKeepMaskFile,
} from "./waterKeepMaskCodec.mjs";
import { gunzipSync } from "node:zlib";

const WIDTH = 7200;
const HEIGHT = 3600;
const BUFFER_KM = 20;
const LAND_URL =
  "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_land.geojson";
const LAKES_URL =
  "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_lakes.geojson";

function polygons(geo) {
  const out = [];
  for (const feature of geo.features) {
    const g = feature.geometry;
    if (!g) continue;
    if (g.type === "Polygon") out.push(g.coordinates);
    else if (g.type === "MultiPolygon") out.push(...g.coordinates);
  }
  return out;
}

function fillRing(mask, ring, value) {
  const pts = ring.map(([lon, lat]) => [
    ((lon + 180) / 360) * WIDTH,
    ((90 - lat) / 180) * HEIGHT,
  ]);
  let minY = HEIGHT - 1;
  let maxY = 0;
  for (const [, y] of pts) {
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const y0 = Math.max(0, Math.floor(minY));
  const y1 = Math.min(HEIGHT - 1, Math.ceil(maxY));
  for (let y = y0; y <= y1; y++) {
    const scan = y + 0.5;
    const xs = [];
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [x1, y1p] = pts[j];
      const [x2, y2p] = pts[i];
      if (y1p === y2p) continue;
      if (y1p > scan === y2p > scan) continue;
      xs.push(x1 + ((scan - y1p) * (x2 - x1)) / (y2p - y1p));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const xStart = Math.max(0, Math.ceil(xs[k] - 0.5));
      const xEnd = Math.min(WIDTH - 1, Math.floor(xs[k + 1] - 0.5));
      for (let x = xStart; x <= xEnd; x++) mask[y * WIDTH + x] = value;
    }
  }
}

function fillPolygons(mask, polys, landValue) {
  for (const poly of polys) {
    // Land holes are inland water such as the Caspian Sea. Keep them.
    fillRing(mask, poly[0], landValue);
  }
}

const land = await (await fetch(LAND_URL)).json();
const lakes = await (await fetch(LAKES_URL)).json();
const keep = new Uint8Array(WIDTH * HEIGHT);
fillPolygons(keep, polygons(land), 1);
fillPolygons(keep, polygons(lakes), 1);

const src = new Uint8Array(keep);
const degPerPxX = 360 / WIDTH;
const degPerPxY = 180 / HEIGHT;
for (let y = 0; y < HEIGHT; y++) {
  const lat = 90 - ((y + 0.5) / HEIGHT) * 180;
  const kmPerDegLon = Math.max(1, 111.32 * Math.cos((lat * Math.PI) / 180));
  const rx = Math.ceil(BUFFER_KM / (kmPerDegLon * degPerPxX));
  const ry = Math.ceil(BUFFER_KM / (110.57 * degPerPxY));
  for (let x = 0; x < WIDTH; x++) {
    if (!src[y * WIDTH + x]) continue;
    for (let dy = -ry; dy <= ry; dy++) {
      const yy = y + dy;
      if (yy < 0 || yy >= HEIGHT) continue;
      const lat2 = 90 - ((yy + 0.5) / HEIGHT) * 180;
      const kmLon2 = Math.max(1, 111.32 * Math.cos((lat2 * Math.PI) / 180));
      for (let dx = -rx; dx <= rx; dx++) {
        const northKm = dy * degPerPxY * 110.57;
        const eastKm = dx * degPerPxX * kmLon2;
        if (northKm * northKm + eastKm * eastKm > BUFFER_KM * BUFFER_KM) {
          continue;
        }
        let xx = x + dx;
        if (xx < 0) xx += WIDTH;
        if (xx >= WIDTH) xx -= WIDTH;
        keep[yy * WIDTH + xx] = 1;
      }
    }
  }
}

const packed = packWaterKeepBits(WIDTH, HEIGHT, keep);
const file = writeWaterKeepMaskFile(WIDTH, HEIGHT, gzipSync(packed));
const out = "public/data/water-keep-mask.bin";
writeFileSync(out, file);

const parsed = readWaterKeepMaskFile(file);
if (!parsed) throw new Error("mask header did not read back");
const bits = gunzipSync(parsed.payload);
const mask = unpackWaterKeepMask(parsed.width, parsed.height, bits);
const checks = [
  ["Lake Mead", -114.46, 36.14, true],
  ["Chesapeake Bay", -76.2, 38.0, true],
  ["Puget Sound", -122.4, 47.6, true],
  ["Mississippi delta", -89.3, 29.2, true],
  ["Caspian Sea", 50.5, 42, true],
  ["open Pacific", -140, 20, false],
];
for (const [name, lon, lat, want] of checks) {
  const got = waterKeepBitAt(mask, lon, lat);
  if (got !== want) {
    throw new Error(`${name} keep=${got}, expected ${want}`);
  }
}
console.log(`wrote ${out} (${file.length} bytes)`);
