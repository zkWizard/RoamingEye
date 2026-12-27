import { fold } from "./rank";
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
  place("Austin", "Austin, Texas, United States", 30.2672, -97.7431),
  place("Seattle", "Seattle, Washington, United States", 47.6062, -122.3321),
  place("Portland", "Portland, Oregon, United States", 45.5152, -122.6784),
  place("Dallas", "Dallas, Texas, United States", 32.7767, -96.797),
  place("San Antonio", "San Antonio, Texas, United States", 29.4241, -98.4936),
  place("Phoenix", "Phoenix, Arizona, United States", 33.4484, -112.074),
  place("Boston", "Boston, Massachusetts, United States", 42.3601, -71.0589),
  place("Las Vegas", "Las Vegas, Nevada, United States", 36.1699, -115.1398),
  place("Nashville", "Nashville, Tennessee, United States", 36.1627, -86.7816),
  place(
    "Charlotte",
    "Charlotte, North Carolina, United States",
    35.2271,
    -80.8431
  ),
  place(
    "Minneapolis",
    "Minneapolis, Minnesota, United States",
    44.9778,
    -93.265
  ),
  place("Detroit", "Detroit, Michigan, United States", 42.3314, -83.0458),
  place("Baltimore", "Baltimore, Maryland, United States", 39.2904, -76.6122),
  place("Orlando", "Orlando, Florida, United States", 28.5383, -81.3792),
  place("Tampa", "Tampa, Florida, United States", 27.9506, -82.4572),
  place(
    "Sacramento",
    "Sacramento, California, United States",
    38.5816,
    -121.4944
  ),
  place(
    "Salt Lake City",
    "Salt Lake City, Utah, United States",
    40.7608,
    -111.891
  ),
  place(
    "Kansas City",
    "Kansas City, Missouri, United States",
    39.0997,
    -94.5786
  ),
  place("St. Louis", "St. Louis, Missouri, United States", 38.627, -90.1994),
  place(
    "Pittsburgh",
    "Pittsburgh, Pennsylvania, United States",
    40.4406,
    -79.9959
  ),
  place("Cleveland", "Cleveland, Ohio, United States", 41.4993, -81.6944),
  place("Cincinnati", "Cincinnati, Ohio, United States", 39.1031, -84.512),
  place(
    "Indianapolis",
    "Indianapolis, Indiana, United States",
    39.7684,
    -86.1581
  ),
  place("Columbus", "Columbus, Ohio, United States", 39.9612, -82.9988),
  place("Milwaukee", "Milwaukee, Wisconsin, United States", 43.0389, -87.9065),
  place("Raleigh", "Raleigh, North Carolina, United States", 35.7796, -78.6382),
  place("Richmond", "Richmond, Virginia, United States", 37.5407, -77.436),
  place("Honolulu", "Honolulu, Hawaii, United States", 21.3069, -157.8583),
  place("Anchorage", "Anchorage, Alaska, United States", 61.2181, -149.9003),
  place(
    "San Diego",
    "San Diego, California, United States",
    32.7157,
    -117.1611
  ),
  place(
    "Philadelphia",
    "Philadelphia, Pennsylvania, United States",
    39.9526,
    -75.1652
  ),
  place("Montreal", "Montreal, Quebec, Canada", 45.5019, -73.5674),
  place("Delhi", "Delhi, India", 28.6139, 77.209),
  place("Osaka", "Osaka, Japan", 34.6937, 135.5023),
  place("Bangalore", "Bangalore, India", 12.9716, 77.5946),
  place("Barcelona", "Barcelona, Spain", 41.3874, 2.1686),
  place("Ho Chi Minh City", "Ho Chi Minh City, Vietnam", 10.8231, 106.6297),
  place("Karachi", "Karachi, Pakistan", 24.8607, 67.0011),
  place("Lahore", "Lahore, Pakistan", 31.5204, 74.3587),
  place("Chennai", "Chennai, India", 13.0827, 80.2707),
  place("Hyderabad", "Hyderabad, India", 17.385, 78.4867),
  place("Pune", "Pune, India", 18.5204, 73.8567),
  place("Manchester", "Manchester, England, United Kingdom", 53.4808, -2.2426),
  place("Edinburgh", "Edinburgh, Scotland, United Kingdom", 55.9533, -3.1883),
  place("Zurich", "Zurich, Switzerland", 47.3769, 8.5417),
];

function place(
  name: string,
  subtitle: string,
  lat: number,
  lon: number
): {
  name: string;
  subtitle: string;
  lat: number;
  lon: number;
  boundingBox: [number, number, number, number];
} {
  return {
    name,
    subtitle,
    lat,
    lon,
    boundingBox: [lat - 0.18, lat + 0.18, lon - 0.22, lon + 0.22],
  };
}

/** Known places whose names start with at least three typed letters. */
export function matchKnownPlaces(query: string): SearchHit[] {
  const q = fold(query).trim();
  if (q.length < 3) return [];
  const hits: SearchHit[] = [];
  for (const place of KNOWN_PLACES) {
    const name = fold(place.name);
    if (name !== q && !name.startsWith(q)) continue;
    hits.push({
      id: `known:${place.name}`,
      group: "Cities",
      title: place.name,
      subtitle: place.subtitle,
      score: name === q ? 1000 : 800,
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
