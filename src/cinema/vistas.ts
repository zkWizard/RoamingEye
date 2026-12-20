/**
 * Curated Earth views for Cinema mode. Lat and lon are WGS84 degrees.
 * Distance is the geocentric camera radius flyTo uses. Pitch is degrees
 * from straight down. Captions stay short enough for a phone pill.
 */

export interface CinemaVista {
  id: string;
  name: string;
  region: string;
  caption: string;
  lat: number;
  lon: number;
  distance: number;
  pitch: number;
  heading: number;
}

export const CINEMA_VISTAS: readonly CinemaVista[] = [
  {
    id: "himalayas",
    name: "Himalayas",
    region: "Nepal and China",
    caption: "A wall of snow peaks runs along the top of the Indian plains.",
    lat: 28.05,
    lon: 86.86,
    distance: 1.62,
    pitch: 26,
    heading: -12,
  },
  {
    id: "sahara-eye",
    name: "Sahara Eye",
    region: "Mauritania",
    caption: "A 25-mile ring of ancient rock is easy to spot from space.",
    lat: 21.124,
    lon: -11.402,
    distance: 1.52,
    pitch: 22,
    heading: 10,
  },
  {
    id: "great-barrier-reef",
    name: "Great Barrier Reef",
    region: "Australia",
    caption: "Turquoise reefs draw a bright edge beside the deep Coral Sea.",
    lat: -18.287,
    lon: 147.699,
    distance: 1.58,
    pitch: 20,
    heading: 8,
  },
  {
    id: "amazon-basin",
    name: "Amazon Basin",
    region: "Brazil",
    caption: "The world's largest rainforest spreads in every direction.",
    lat: -3.4,
    lon: -62.2,
    distance: 1.78,
    pitch: 16,
    heading: 4,
  },
  {
    id: "iceland-glaciers",
    name: "Iceland glaciers",
    region: "Iceland",
    caption:
      "White ice caps sit on a dark volcanic island in the North Atlantic.",
    lat: 64.15,
    lon: -18.6,
    distance: 1.64,
    pitch: 22,
    heading: -6,
  },
  {
    id: "nile-delta",
    name: "Nile Delta",
    region: "Egypt",
    caption: "A green fan of farmland opens where the Nile meets the sea.",
    lat: 31.05,
    lon: 31.25,
    distance: 1.58,
    pitch: 18,
    heading: 0,
  },
  {
    id: "patagonia",
    name: "Patagonia",
    region: "Chile and Argentina",
    caption: "Ice fields and sharp peaks run down the tip of South America.",
    lat: -49.3,
    lon: -73.05,
    distance: 1.68,
    pitch: 24,
    heading: 14,
  },
  {
    id: "grand-canyon",
    name: "Grand Canyon",
    region: "United States",
    caption: "A huge red crack cuts across the high desert plateau.",
    lat: 36.107,
    lon: -112.113,
    distance: 1.5,
    pitch: 26,
    heading: -22,
  },
  {
    id: "tokyo-bay",
    name: "Tokyo Bay",
    region: "Japan",
    caption: "A crowded bay sits between the city lights and the open Pacific.",
    lat: 35.45,
    lon: 139.85,
    distance: 1.62,
    pitch: 20,
    heading: 16,
  },
  {
    id: "maldives",
    name: "Maldives",
    region: "Indian Ocean",
    caption:
      "Rings of pale reef sit in water that shifts from teal to deep blue.",
    lat: 3.2,
    lon: 73.22,
    distance: 1.6,
    pitch: 18,
    heading: 6,
  },
  {
    id: "alps",
    name: "The Alps",
    region: "Switzerland and Italy",
    caption: "Snow ridges fold across the middle of Europe.",
    lat: 46.52,
    lon: 9.84,
    distance: 1.6,
    pitch: 24,
    heading: -8,
  },
  {
    id: "norway-north",
    name: "Northern Norway",
    region: "Norway",
    caption: "Dark fjords cut inland under skies that can glow green at night.",
    lat: 69.65,
    lon: 18.96,
    distance: 1.7,
    pitch: 22,
    heading: 10,
  },
  {
    id: "kilimanjaro",
    name: "Mount Kilimanjaro",
    region: "Tanzania",
    caption: "Africa's tallest mountain stands alone above the savanna.",
    lat: -3.067,
    lon: 37.356,
    distance: 1.52,
    pitch: 26,
    heading: 12,
  },
  {
    id: "hawaii",
    name: "Hawaiian Islands",
    region: "United States",
    caption: "A chain of volcanic islands rises out of the central Pacific.",
    lat: 20.8,
    lon: -156.4,
    distance: 1.68,
    pitch: 18,
    heading: -10,
  },
  {
    id: "new-zealand",
    name: "Southern Alps",
    region: "New Zealand",
    caption: "A snowy spine runs down the South Island beside green valleys.",
    lat: -43.6,
    lon: 170.15,
    distance: 1.64,
    pitch: 24,
    heading: 8,
  },
  {
    id: "uyuni",
    name: "Salar de Uyuni",
    region: "Bolivia",
    caption:
      "The world's largest salt flat is a white sheet high in the Andes.",
    lat: -20.134,
    lon: -67.489,
    distance: 1.62,
    pitch: 18,
    heading: 0,
  },
];

export const CINEMA_VISTA_COUNT = CINEMA_VISTAS.length;

/** Place, region, and the short line, ready for the caption pill. */
export function cinemaCaptionLine(vista: CinemaVista): string {
  return `${vista.name}, ${vista.region}: ${vista.caption}`;
}
