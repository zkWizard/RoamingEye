import type { Position } from "../../lib/geojson";

/** One VIIRS thermal anomaly, a single satellite pixel. */
export interface FireDetection {
  id: string;
  lat: number;
  lon: number;
  /** Fire radiative power in megawatts, when the tile includes it. */
  frp: number | null;
  /** Raw confidence token: low, nominal, high, or the one-letter form. */
  confidence: string | null;
  /** Acquisition calendar day, YYYY-MM-DD. */
  acquiredDate: string | null;
  /** Acquisition clock, as published (for example 12:10). */
  acquiredTime: string | null;
  /** Satellite code from the tile (N20, N21, ...). */
  satellite: string | null;
  /** D for day, N for night. */
  dayNight: string | null;
  uid: string | null;
}

/** One outer ring of a mapped fire outline, longitude then latitude. */
export type FireRing = Position[];

/** A current U.S. wildfire perimeter from NIFC WFIGS. */
export interface FirePerimeter {
  id: string;
  name: string;
  /** Official size in acres, when reported. */
  acres: number | null;
  /** Discovery time in milliseconds since the Unix epoch. */
  discoveredMs: number | null;
  /** 0 to 100 when the feed reports containment. */
  containedPct: number | null;
  /** US-CA style code, when reported. */
  stateCode: string | null;
  rings: FireRing[];
  /** A point inside the outline, for the card and for picking. */
  lat: number;
  lon: number;
}
