/**
 * Neighbourhood frames for a few names that geocoders answer with a whole
 * borough or the wrong city. The box is a few kilometres, so a 3D fly-in
 * is close enough for building footprints to read.
 */

import { globeLatitude } from "../geo";

export interface CityFrame {
  name: string;
  lat: number;
  lon: number;
  south: number;
  north: number;
  west: number;
  east: number;
}

const FRAMES: Record<string, CityFrame> = {
  manhattan: {
    name: "Manhattan",
    lat: globeLatitude(40.758),
    lon: -73.9855,
    south: globeLatitude(40.748),
    north: globeLatitude(40.768),
    west: -73.996,
    east: -73.975,
  },
  midtown: {
    name: "Midtown Manhattan",
    lat: globeLatitude(40.758),
    lon: -73.9855,
    south: globeLatitude(40.748),
    north: globeLatitude(40.768),
    west: -73.996,
    east: -73.975,
  },
  "times square": {
    name: "Times Square",
    lat: globeLatitude(40.758),
    lon: -73.9855,
    south: globeLatitude(40.754),
    north: globeLatitude(40.762),
    west: -73.99,
    east: -73.98,
  },
  "lower manhattan": {
    name: "Lower Manhattan",
    lat: globeLatitude(40.7074),
    lon: -74.0113,
    south: globeLatitude(40.7),
    north: globeLatitude(40.715),
    west: -74.02,
    east: -74.002,
  },
};

export function cityFrameForQuery(query: string): CityFrame | null {
  const key = query
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
  return FRAMES[key] ?? null;
}
