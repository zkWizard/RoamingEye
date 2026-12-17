import type { SearchHit } from "./provider";
import { matchScore } from "./rank";

/**
 * Famous places the local lists do not already name. Choosing one is the
 * same place flight as a city. The world geocoder still covers the rest,
 * and only when the reader asks for it.
 */
interface Landmark {
  name: string;
  subtitle: string;
  lat: number;
  lon: number;
}

function pointBox(
  lat: number,
  lon: number,
  pad: number
): [number, number, number, number] {
  const south = Math.max(-90, lat - pad);
  const north = Math.min(90, lat + pad);
  let west = lon - pad;
  let east = lon + pad;
  if (west < -180) west += 360;
  if (east > 180) east -= 360;
  return [south, north, west, east];
}

const LANDMARKS: readonly Landmark[] = [
  {
    name: "Eiffel Tower",
    subtitle: "A landmark in Paris",
    lat: 48.8584,
    lon: 2.2945,
  },
  {
    name: "Statue of Liberty",
    subtitle: "A landmark in New York",
    lat: 40.6892,
    lon: -74.0445,
  },
  {
    name: "Colosseum",
    subtitle: "A landmark in Rome",
    lat: 41.8902,
    lon: 12.4922,
  },
  {
    name: "Taj Mahal",
    subtitle: "A landmark in India",
    lat: 27.1751,
    lon: 78.0421,
  },
  {
    name: "Great Wall of China",
    subtitle: "A landmark in China",
    lat: 40.4319,
    lon: 116.5704,
  },
  {
    name: "Machu Picchu",
    subtitle: "A landmark in Peru",
    lat: -13.1631,
    lon: -72.545,
  },
  {
    name: "Pyramids of Giza",
    subtitle: "A landmark in Egypt",
    lat: 29.9792,
    lon: 31.1342,
  },
  {
    name: "Sydney Opera House",
    subtitle: "A landmark in Sydney",
    lat: -33.8568,
    lon: 151.2153,
  },
  {
    name: "Christ the Redeemer",
    subtitle: "A landmark in Rio de Janeiro",
    lat: -22.9519,
    lon: -43.2105,
  },
  {
    name: "Grand Canyon",
    subtitle: "A landmark in Arizona",
    lat: 36.1069,
    lon: -112.1129,
  },
  {
    name: "Mount Everest",
    subtitle: "The tallest mountain",
    lat: 27.9881,
    lon: 86.925,
  },
  {
    name: "K2",
    subtitle: "A very tall mountain",
    lat: 35.8808,
    lon: 76.5155,
  },
  {
    name: "Denali",
    subtitle: "The tallest mountain in North America",
    lat: 63.0692,
    lon: -151.007,
  },
  {
    name: "Kilimanjaro",
    subtitle: "A mountain in Tanzania",
    lat: -3.0674,
    lon: 37.3556,
  },
  {
    name: "Matterhorn",
    subtitle: "A mountain in the Alps",
    lat: 45.9763,
    lon: 7.6586,
  },
  {
    name: "Uluru",
    subtitle: "A landmark in Australia",
    lat: -25.3444,
    lon: 131.0369,
  },
  {
    name: "Niagara Falls",
    subtitle: "A landmark on the US and Canada border",
    lat: 43.0799,
    lon: -79.0747,
  },
  {
    name: "Stonehenge",
    subtitle: "A landmark in England",
    lat: 51.1789,
    lon: -1.8262,
  },
  {
    name: "Petra",
    subtitle: "A landmark in Jordan",
    lat: 30.3285,
    lon: 35.4444,
  },
  {
    name: "Angkor Wat",
    subtitle: "A landmark in Cambodia",
    lat: 13.4125,
    lon: 103.867,
  },
  {
    name: "Sagrada Familia",
    subtitle: "A landmark in Barcelona",
    lat: 41.4036,
    lon: 2.1744,
  },
  {
    name: "Golden Gate Bridge",
    subtitle: "A landmark in San Francisco",
    lat: 37.8199,
    lon: -122.4783,
  },
];

const GROUP = "Landmarks";

export function matchLandmarks(query: string): SearchHit[] {
  const hits: SearchHit[] = [];
  for (const place of LANDMARKS) {
    const score = matchScore(query, place.name);
    if (score === null) continue;
    hits.push({
      id: `landmark:${place.name}`,
      group: GROUP,
      title: place.name,
      subtitle: place.subtitle,
      score,
      data: {
        type: "place",
        name: place.name,
        subtitle: place.subtitle,
        lat: place.lat,
        lon: place.lon,
        boundingBox: pointBox(place.lat, place.lon, 0.08),
        geometry: null,
      },
    });
  }
  return hits.sort(
    (a, b) => b.score - a.score || a.title.localeCompare(b.title)
  );
}
