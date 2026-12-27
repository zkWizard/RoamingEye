import {
  SNOW_WATER_SHOWCASE_DISTANCE,
  SNOW_WATER_SHOWCASE_LAT,
  SNOW_WATER_SHOWCASE_LON,
  snowWaterShowcaseMonth,
} from "../lib/snowWaterTimeline";
import {
  WATER_SHOWCASE_LAT,
  WATER_SHOWCASE_LON,
  WATER_SHOWCASE_MONTH,
} from "../lib/waterTimeline";
import { wonderById, type Wonder } from "./deck";

/**
 * Surprise me opens this reel, not the full wonder list. Each spot is a
 * view a first-time visitor can enjoy, including the everyday maps.
 * Photo wonders stay reachable by share link through the wonder catalog.
 */

function photoSpot(id: string): Wonder {
  const wonder = wonderById(id);
  if (!wonder) throw new Error(`Showcase is missing wonder ${id}`);
  return wonder;
}

export const SHOWCASE_SPOTS: readonly Wonder[] = [
  {
    id: "nile-night-lights",
    name: "Nile lights at night",
    region: "Egypt",
    blurb: "City lights trace the Nile Delta and Cairo after dark.",
    lat: 30.05,
    lon: 31.24,
    distance: 1.38,
    pitch: 28,
    heading: 8,
    layer: "nightlights",
    date: { year: 2016, month: 1 },
  },
  {
    id: "tokyo-night-lights",
    name: "Tokyo at night",
    region: "Japan",
    blurb: "Tokyo and the nearby cities glow as one bright cluster at night.",
    lat: 35.68,
    lon: 139.76,
    distance: 1.36,
    pitch: 30,
    heading: -12,
    layer: "nightlights",
    date: { year: 2016, month: 1 },
  },
  {
    id: "europe-night-lights",
    name: "Europe at night",
    region: "Europe",
    blurb: "Towns and cities light up Europe from the North Sea to Italy.",
    lat: 48.5,
    lon: 10.5,
    distance: 1.82,
    pitch: 18,
    heading: 0,
    layer: "nightlights",
    date: { year: 2016, month: 1 },
  },
  {
    id: "lake-mead-water",
    name: "Lake Mead",
    region: "Nevada and Arizona, United States",
    blurb:
      "Lake Mead and the Colorado River show as blue water in August 2026.",
    lat: WATER_SHOWCASE_LAT,
    lon: WATER_SHOWCASE_LON,
    distance: 1.16,
    pitch: 26,
    heading: 10,
    layer: "water",
    date: {
      year: WATER_SHOWCASE_MONTH.year,
      month: WATER_SHOWCASE_MONTH.month,
    },
  },
  {
    id: "pacific-northwest-rain",
    name: "Pacific Northwest rain",
    region: "Washington and Oregon, United States",
    blurb: "Rain and snow paint the Pacific Northwest on the newest daily map.",
    lat: 47.2,
    lon: -122.4,
    distance: 1.58,
    pitch: 22,
    heading: 6,
    layer: "precip",
    latest: true,
  },
  {
    id: "amazon-rain-band",
    name: "Amazon rain",
    region: "Brazil",
    blurb: "A wide rain band sits over the green Amazon forest.",
    lat: -3.4,
    lon: -60.2,
    distance: 1.62,
    pitch: 18,
    heading: 0,
    layer: "precip",
    latest: true,
  },
  {
    id: "rockies-snow-water",
    name: "Rockies snow water",
    region: "Western United States and Canada",
    blurb: "Winter snow in the Rockies holds water that later feeds rivers.",
    lat: SNOW_WATER_SHOWCASE_LAT,
    lon: SNOW_WATER_SHOWCASE_LON,
    distance: SNOW_WATER_SHOWCASE_DISTANCE,
    pitch: 22,
    heading: 8,
    layer: "swe",
    date: snowWaterShowcaseMonth(),
  },
  {
    id: "alps-snow-cover",
    name: "Alps snow",
    region: "The Alps",
    blurb: "Snow covers the Alps in the middle of winter.",
    lat: 46.6,
    lon: 10.4,
    distance: 1.42,
    pitch: 28,
    heading: 4,
    layer: "snow",
    date: { year: 2026, month: 1 },
  },
  {
    id: "amazon-greenery",
    name: "Amazon greenery",
    region: "Brazil",
    blurb: "The Amazon basin stays deep green from space.",
    lat: -3.1,
    lon: -60.0,
    distance: 1.55,
    pitch: 18,
    heading: 4,
    layer: "ndvi",
    date: { year: 2026, month: 11 },
  },
  {
    id: "arctic-sea-ice",
    name: "Arctic ice",
    region: "Arctic Ocean",
    blurb: "Snow and ice cover the Arctic in late winter.",
    lat: 78,
    lon: -40,
    distance: 1.88,
    pitch: 16,
    heading: 0,
    layer: "snow",
    date: { year: 2026, month: 3 },
  },
  {
    id: "sahara-dust",
    name: "Sahara dust",
    region: "Sahara",
    blurb: "A pale dust plume hangs over the Sahara.",
    lat: 20.5,
    lon: 8,
    distance: 1.74,
    pitch: 18,
    heading: 6,
    layer: "aerosol",
    date: { year: 2026, month: 7 },
  },
  photoSpot("eye-of-the-sahara"),
  photoSpot("grand-canyon"),
  photoSpot("great-barrier-reef"),
  photoSpot("venice-canals"),
  photoSpot("mount-fuji"),
  photoSpot("victoria-falls"),
  photoSpot("salar-de-uyuni"),
  photoSpot("bora-bora"),
  photoSpot("iguazu-falls"),
  photoSpot("maldives-atolls"),
];

export const SHOWCASE_COUNT = SHOWCASE_SPOTS.length;

export function showcaseById(id: string): Wonder | undefined {
  return SHOWCASE_SPOTS.find((spot) => spot.id === id);
}
