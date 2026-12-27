import type { Bounds } from "./imagery";
import { boundsUsable } from "./probe";

/**
 * One-tap sample areas for Draw region. Each box is large enough to
 * chart, sits on land the monthly maps actually paint, and is a place
 * a first visit can recognize.
 */
export interface RegionSample {
  id: string;
  title: string;
  bounds: Bounds;
  lat: number;
  lon: number;
}

export const REGION_SAMPLES: readonly RegionSample[] = [
  {
    id: "amazon",
    title: "Amazon rainforest",
    bounds: { south: -5.4, west: -63.8, north: -2.2, east: -60.2 },
    lat: -3.8,
    lon: -62.0,
  },
  {
    id: "lake-mead",
    title: "Lake Mead",
    bounds: { south: 35.78, west: -115.12, north: 36.52, east: -113.88 },
    lat: 36.15,
    lon: -114.5,
  },
  {
    id: "houston",
    title: "Houston",
    bounds: { south: 29.38, west: -95.88, north: 30.18, east: -94.92 },
    lat: 29.78,
    lon: -95.4,
  },
];

export function regionSampleById(id: string): RegionSample | undefined {
  return REGION_SAMPLES.find((sample) => sample.id === id);
}

/** True when every sample box is large enough for the region chart. */
export function regionSamplesAreUsable(): boolean {
  return REGION_SAMPLES.every((sample) => boundsUsable(sample.bounds));
}
