#!/usr/bin/env node
/**
 * Fetch NHC CurrentStorms.json (no browser CORS on the origin) and NOAA ArcGIS
 * forecast track / error-cone layers, then write public/data/cyclones.json.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const NHC_STATUS = "https://www.nhc.noaa.gov/CurrentStorms.json";
const TRACK_QUERY =
  "https://services9.arcgis.com/RHVPKKiFTONKtxq3/arcgis/rest/services/Active_Hurricanes_v1/FeatureServer/2/query?where=1%3D1&outFields=STORMNAME&f=geojson&returnGeometry=true";
const CONE_QUERY =
  "https://services9.arcgis.com/RHVPKKiFTONKtxq3/arcgis/rest/services/Active_Hurricanes_v1/FeatureServer/4/query?where=1%3D1&outFields=STORMNAME&f=geojson&returnGeometry=true";

const outPath = join(process.cwd(), "public", "data", "cyclones.json");

function stringField(value) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function numberField(value) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function parseNhcStorm(raw) {
  if (!raw || typeof raw !== "object") return null;
  const id = stringField(raw.id);
  const name = stringField(raw.name);
  if (!id || !name) return null;
  const lat = numberField(raw.latitude_numeric);
  const lon = numberField(raw.longitude_numeric);
  if (lat === null || lon === null) return null;
  return {
    id,
    name,
    classification: stringField(raw.classification) ?? "Unknown",
    intensityKnots: numberField(raw.intensity),
    pressureMb: numberField(raw.pressure),
    lat,
    lon,
    movementDirDeg: numberField(raw.movementDir),
    movementSpeedMph: numberField(raw.movementSpeed),
    lastUpdate: stringField(raw.lastUpdate),
    track: null,
    cone: null,
  };
}

function featuresByName(collection) {
  const map = new Map();
  if (!collection?.features) return map;
  for (const feature of collection.features) {
    const name = stringField(feature?.properties?.STORMNAME);
    if (!name) continue;
    const key = name.toUpperCase();
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(feature);
  }
  return map;
}

function lineFromFeature(feature) {
  const coords = feature?.geometry?.coordinates;
  if (!Array.isArray(coords) || coords.length < 2) return null;
  return { type: "LineString", coordinates: coords };
}

function polygonFromFeature(feature) {
  const coords = feature?.geometry?.coordinates;
  if (!Array.isArray(coords) || coords.length === 0) return null;
  return { type: "Polygon", coordinates: coords };
}

async function main() {
  const [statusRes, trackRes, coneRes] = await Promise.all([
    fetch(NHC_STATUS),
    fetch(TRACK_QUERY),
    fetch(CONE_QUERY),
  ]);
  if (!statusRes.ok) {
    throw new Error(`NHC status ${statusRes.status}`);
  }
  const status = await statusRes.json();
  const active = Array.isArray(status.activeStorms) ? status.activeStorms : [];
  const storms = active.map(parseNhcStorm).filter((storm) => storm !== null);

  let trackByName = new Map();
  let coneByName = new Map();
  if (storms.length > 0) {
    if (trackRes.ok) {
      trackByName = featuresByName(await trackRes.json());
    }
    if (coneRes.ok) {
      coneByName = featuresByName(await coneRes.json());
    }
  }

  for (const storm of storms) {
    const key = storm.name.toUpperCase();
    const tracks = trackByName.get(key) ?? [];
    const cones = coneByName.get(key) ?? [];
    if (tracks[0]) storm.track = lineFromFeature(tracks[0]);
    if (cones[0]) storm.cone = polygonFromFeature(cones[0]);
  }

  const bundle = {
    generated: new Date().toISOString(),
    source: "nhc",
    storms,
  };
  writeFileSync(outPath, `${JSON.stringify(bundle)}\n`);
  console.log(`Wrote ${storms.length} active storm(s) to ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
