import type { Position } from "../../lib/geojson";
import type {
  CycloneConeGeometry,
  CycloneStorm,
  CyclonesBundle,
  CycloneTrackGeometry,
} from "./types";

const CYCLONES_URL = `${import.meta.env.BASE_URL}data/cyclones.json`;

/** Public domain NHC active-storm status (see DATA_SOURCES.md). */
export const CYCLONES_DATA_URL = CYCLONES_URL;

export function cyclonesDataUrl(): string {
  return CYCLONES_URL;
}

/**
 * Classification abbreviations NHC uses in CurrentStorms.json (see NHC JSON
 * reference PDF).
 */
export const NHC_CLASS_LABELS: Record<string, string> = {
  TD: "Tropical depression",
  STD: "Subtropical depression",
  TS: "Tropical storm",
  HU: "Hurricane",
  STS: "Subtropical storm",
  PTC: "Post-tropical cyclone",
  TY: "Typhoon",
  PC: "Potential tropical cyclone",
};

export function classificationLabel(abbrev: string): string {
  const key = abbrev.trim().toUpperCase();
  return NHC_CLASS_LABELS[key] ?? abbrev;
}

const MOVEMENT_POINTS = [
  "north",
  "northeast",
  "east",
  "southeast",
  "south",
  "southwest",
  "west",
  "northwest",
] as const;

/** Eight plain compass words. 280 degrees is west. */
export function movementCompass(dirDeg: number): string {
  const wrapped = ((dirDeg % 360) + 360) % 360;
  return MOVEMENT_POINTS[Math.round(wrapped / 45) % 8] ?? "north";
}

export function formatMovement(
  dirDeg: number | null,
  speedMph: number | null
): string {
  const toward =
    dirDeg !== null && Number.isFinite(dirDeg)
      ? `toward the ${movementCompass(dirDeg)}`
      : null;
  let pace: string | null = null;
  if (speedMph !== null && Number.isFinite(speedMph)) {
    const mph = Math.round(speedMph);
    pace = mph < 1 ? "under 1 mile an hour" : `${mph} miles an hour`;
  }
  if (toward && pace) return sentence(`${toward}, ${pace}`);
  if (toward) return sentence(toward);
  if (pace) return sentence(pace);
  return "Not reported";
}

function sentence(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function parseCyclonesBundle(raw: unknown): CyclonesBundle {
  if (!raw || typeof raw !== "object") {
    throw new Error("Cyclones bundle must be an object");
  }
  const record = raw as Record<string, unknown>;
  const generated =
    typeof record.generated === "string" ? record.generated : "";
  const source = record.source === "nhc" ? ("nhc" as const) : ("nhc" as const);
  const stormsRaw = record.storms;
  if (!Array.isArray(stormsRaw)) {
    throw new Error("Cyclones bundle.storms must be an array");
  }
  const storms = stormsRaw
    .map((item, index) => parseStorm(item, index))
    .filter((storm): storm is CycloneStorm => storm !== null);
  return { generated, source, storms };
}

function parseStorm(raw: unknown, index: number): CycloneStorm | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const id = stringField(row.id);
  const name = stringField(row.name);
  if (!id || !name) return null;
  const lat = numberField(row.lat);
  const lon = numberField(row.lon);
  if (lat === null || lon === null) {
    throw new Error(`Cyclone ${id || index}: missing position`);
  }
  return {
    id,
    name,
    classification: stringField(row.classification) ?? "Unknown",
    intensityKnots: numberField(row.intensityKnots),
    pressureMb: numberField(row.pressureMb),
    lat,
    lon,
    movementDirDeg: numberField(row.movementDirDeg),
    movementSpeedMph: numberField(row.movementSpeedMph),
    lastUpdate: stringField(row.lastUpdate),
    track: parseTrack(row.track),
    cone: parseCone(row.cone),
  };
}

function parseTrack(raw: unknown): CycloneTrackGeometry | null {
  if (!raw || typeof raw !== "object") return null;
  const geom = raw as Record<string, unknown>;
  if (geom.type !== "LineString") return null;
  const coordinates = parsePositions(geom.coordinates);
  if (coordinates.length < 2) return null;
  return { type: "LineString", coordinates };
}

function parseCone(raw: unknown): CycloneConeGeometry | null {
  if (!raw || typeof raw !== "object") return null;
  const geom = raw as Record<string, unknown>;
  if (geom.type !== "Polygon") return null;
  const rings = parsePolygonRings(geom.coordinates);
  if (rings.length === 0) return null;
  return { type: "Polygon", coordinates: rings };
}

function parsePolygonRings(raw: unknown): Position[][] {
  if (!Array.isArray(raw)) return [];
  const rings: Position[][] = [];
  for (const ring of raw) {
    const positions = parsePositions(ring);
    if (positions.length >= 3) rings.push(positions);
  }
  return rings;
}

function parsePositions(raw: unknown): Position[] {
  if (!Array.isArray(raw)) return [];
  const out: Position[] = [];
  for (const item of raw) {
    if (!Array.isArray(item) || item.length < 2) continue;
    const lon = numberAt(item[0]);
    const lat = numberAt(item[1]);
    if (lon === null || lat === null) continue;
    out.push([lon, lat]);
  }
  return out;
}

function stringField(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function numberField(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function numberAt(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  return null;
}

/** Parse one raw NHC CurrentStorms.json storm object (build script helper). */
export function parseNhcActiveStorm(raw: unknown): {
  id: string;
  name: string;
  classification: string;
  intensityKnots: number | null;
  pressureMb: number | null;
  lat: number | null;
  lon: number | null;
  movementDirDeg: number | null;
  movementSpeedMph: number | null;
  lastUpdate: string | null;
} | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const id = stringField(row.id);
  const name = stringField(row.name);
  if (!id || !name) return null;
  const lat =
    numberField(row.latitude_numeric) ?? numberField(row.latitudeNumeric);
  const lon =
    numberField(row.longitude_numeric) ?? numberField(row.longitudeNumeric);
  return {
    id,
    name,
    classification: stringField(row.classification) ?? "Unknown",
    intensityKnots: numberField(row.intensity),
    pressureMb: numberField(row.pressure),
    lat,
    lon,
    movementDirDeg: numberField(row.movementDir),
    movementSpeedMph: numberField(row.movementSpeed),
    lastUpdate: stringField(row.lastUpdate),
  };
}
