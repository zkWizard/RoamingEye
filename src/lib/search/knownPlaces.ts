import { matchScore } from "./rank";
import type { SearchHit } from "./provider";

/**
 * Towns people type that the local city list does not carry.
 * Used only when the world place search fails or comes back empty.
 */
const KNOWN_PLACES: readonly {
  name: string;
  subtitle: string;
  lat: number;
  lon: number;
  boundingBox: [number, number, number, number];
}[] = [
  {
    name: "Austin",
    subtitle: "Austin, Texas, United States",
    lat: 30.2672,
    lon: -97.7431,
    boundingBox: [30.098, 30.516, -97.938, -97.561],
  },
  {
    name: "Seattle",
    subtitle: "Seattle, Washington, United States",
    lat: 47.6062,
    lon: -122.3321,
    boundingBox: [47.491, 47.734, -122.436, -122.224],
  },
  {
    name: "Portland",
    subtitle: "Portland, Oregon, United States",
    lat: 45.5152,
    lon: -122.6784,
    boundingBox: [45.432, 45.654, -122.836, -122.472],
  },
  {
    name: "Dallas",
    subtitle: "Dallas, Texas, United States",
    lat: 32.7767,
    lon: -96.797,
    boundingBox: [32.62, 33.02, -96.99, -96.55],
  },
  {
    name: "San Antonio",
    subtitle: "San Antonio, Texas, United States",
    lat: 29.4241,
    lon: -98.4936,
    boundingBox: [29.23, 29.73, -98.75, -98.22],
  },
  {
    name: "Phoenix",
    subtitle: "Phoenix, Arizona, United States",
    lat: 33.4484,
    lon: -112.074,
    boundingBox: [33.29, 33.92, -112.32, -111.93],
  },
];

/** Known places whose names match the typed query. */
export function matchKnownPlaces(query: string): SearchHit[] {
  const hits: SearchHit[] = [];
  for (const place of KNOWN_PLACES) {
    const score = matchScore(query, place.name);
    if (score == null) continue;
    hits.push({
      id: `known:${place.name}`,
      group: "Cities",
      title: place.name,
      subtitle: place.subtitle,
      score,
      data: {
        type: "place",
        name: place.name,
        subtitle: place.subtitle,
        lat: place.lat,
        lon: place.lon,
        boundingBox: place.boundingBox,
        geometry: null,
      },
    });
  }
  return hits.sort(
    (a, b) => b.score - a.score || a.title.localeCompare(b.title)
  );
}
