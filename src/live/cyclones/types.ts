import type { Position } from "../../lib/geojson";

/** One line ring or path in WGS84 degrees. */
export type LonLatRing = Position[];

export interface CycloneTrackGeometry {
  type: "LineString";
  coordinates: Position[];
}

export interface CycloneConeGeometry {
  type: "Polygon";
  coordinates: LonLatRing[];
}

export interface CycloneStorm {
  id: string;
  name: string;
  /** NHC classification abbreviation (TD, TS, HU, …). */
  classification: string;
  intensityKnots: number | null;
  pressureMb: number | null;
  lat: number;
  lon: number;
  movementDirDeg: number | null;
  movementSpeedMph: number | null;
  lastUpdate: string | null;
  track: CycloneTrackGeometry | null;
  cone: CycloneConeGeometry | null;
}

export interface CyclonesBundle {
  generated: string;
  source: "nhc";
  storms: CycloneStorm[];
}
