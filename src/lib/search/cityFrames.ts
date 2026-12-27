/**
 * Neighbourhood frames for a few names that geocoders answer with a whole
 * borough or the wrong city. The box is a few kilometres, so a 3D fly-in
 * is close enough for building footprints to read.
 *
 * Latitudes are WGS84 geodetic degrees, the same as the city catalog and
 * the geocoder. The search handler converts them once for the globe.
 */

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
    lat: 40.758,
    lon: -73.9855,
    south: 40.748,
    north: 40.768,
    west: -73.996,
    east: -73.975,
  },
  midtown: {
    name: "Midtown Manhattan",
    lat: 40.758,
    lon: -73.9855,
    south: 40.748,
    north: 40.768,
    west: -73.996,
    east: -73.975,
  },
  "times square": {
    name: "Times Square",
    lat: 40.758,
    lon: -73.9855,
    south: 40.754,
    north: 40.762,
    west: -73.99,
    east: -73.98,
  },
  "lower manhattan": {
    name: "Lower Manhattan",
    lat: 40.7074,
    lon: -74.0113,
    south: 40.7,
    north: 40.715,
    west: -74.02,
    east: -74.002,
  },
  "lake mead": {
    name: "Lake Mead",
    lat: 36.14,
    lon: -114.46,
    south: 35.95,
    north: 36.38,
    west: -114.82,
    east: -114.12,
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
