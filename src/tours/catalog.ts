import {
  SNOW_WATER_SHOWCASE_DISTANCE,
  SNOW_WATER_SHOWCASE_LAT,
  SNOW_WATER_SHOWCASE_LON,
  snowWaterShowcaseMonth,
} from "../lib/snowWaterTimeline";
import type { LayerId, YearMonth } from "../lib/timeline";
import {
  WATER_SHOWCASE_LAT,
  WATER_SHOWCASE_LON,
  WATER_SHOWCASE_MONTH,
} from "../lib/waterTimeline";

/**
 * Curated multi-stop globe trips. Lat and lon are ordinary map degrees.
 * Distance is the camera radius flyTo uses. Pitch is degrees from straight
 * down. Copy stays in everyday language so a first visit can follow along.
 */

export type TourLayerHint = "photo" | LayerId;

export interface TourStop {
  id: string;
  name: string;
  region: string;
  /** One everyday sentence about what you are looking at. */
  story: string;
  lat: number;
  lon: number;
  distance: number;
  pitch: number;
  heading: number;
  /** Photo, or a science colour when that picture tells the story. */
  layer?: TourLayerHint;
  overlays?: readonly string[];
  /** Pin a known good month when the newest picture is blank or sparse. */
  date?: YearMonth;
  /** Use the newest published day, for daily rain and snow. */
  latest?: boolean;
}

export interface GuidedTour {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  accent: string;
  stops: readonly TourStop[];
}

export const HEADLINE_TOUR_ID = "earth-in-a-minute";

export const GUIDED_TOURS: readonly GuidedTour[] = [
  {
    id: HEADLINE_TOUR_ID,
    title: "See Earth in one minute",
    subtitle: "Night lights, river water, storms, snow, and forest.",
    badge: "Start here",
    accent: "#7eb6ff",
    stops: [
      {
        id: "nile-night-lights",
        name: "Nile lights at night",
        region: "Egypt",
        story: "City lights trace the Nile Delta and Cairo after dark.",
        lat: 30.05,
        lon: 31.24,
        distance: 1.38,
        pitch: 28,
        heading: 8,
        layer: "nightlights",
        date: { year: 2016, month: 1 },
      },
      {
        id: "lake-mead-water",
        name: "Lake Mead",
        region: "Nevada and Arizona, United States",
        story:
          "Lake Mead and the Colorado River show as blue water against pale desert.",
        lat: WATER_SHOWCASE_LAT,
        lon: WATER_SHOWCASE_LON,
        distance: 1.18,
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
        story:
          "Today's rain and snow paint a live storm map over the Pacific Northwest.",
        lat: 47.2,
        lon: -122.4,
        distance: 1.58,
        pitch: 22,
        heading: 6,
        layer: "precip",
        latest: true,
      },
      {
        id: "rockies-snow-water",
        name: "Rockies snow water",
        region: "Western United States and Canada",
        story:
          "Winter snow in the Rockies holds water that later feeds rivers and towns.",
        lat: SNOW_WATER_SHOWCASE_LAT,
        lon: SNOW_WATER_SHOWCASE_LON,
        distance: SNOW_WATER_SHOWCASE_DISTANCE,
        pitch: 22,
        heading: 8,
        layer: "swe",
        date: snowWaterShowcaseMonth(),
      },
      {
        id: "amazon-greenery",
        name: "Amazon greenery",
        region: "Brazil",
        story: "The Amazon basin stays deep green when seen from space.",
        lat: -3.1,
        lon: -60.0,
        distance: 1.55,
        pitch: 18,
        heading: 4,
        layer: "ndvi",
        date: { year: 2026, month: 11 },
      },
    ],
  },
  {
    id: "ring-of-fire",
    title: "Volcanoes around the Pacific",
    subtitle: "A loop of famous peaks around the Pacific Ocean.",
    badge: "Volcanoes",
    accent: "#ff8a4c",
    stops: [
      {
        id: "fuji",
        name: "Mount Fuji",
        region: "Japan",
        story:
          "A near perfect snow cone stands alone above the green country around it.",
        lat: 35.3606,
        lon: 138.7274,
        distance: 1.36,
        pitch: 28,
        heading: -16,
        layer: "photo",
        overlays: ["volcanoes"],
      },
      {
        id: "krakatau",
        name: "Krakatau",
        region: "Indonesia",
        story:
          "This island volcano sits in a sea strait between Java and Sumatra.",
        lat: -6.102,
        lon: 105.423,
        distance: 1.4,
        pitch: 26,
        heading: 10,
        layer: "photo",
        overlays: ["volcanoes"],
      },
      {
        id: "pinatubo",
        name: "Mount Pinatubo",
        region: "Philippines",
        story:
          "A wide mountain west of Manila still shows the pale scar of a huge blast.",
        lat: 15.13,
        lon: 120.35,
        distance: 1.38,
        pitch: 24,
        heading: 8,
        layer: "photo",
        overlays: ["volcanoes"],
      },
      {
        id: "st-helens",
        name: "Mount Saint Helens",
        region: "Washington, United States",
        story:
          "The north side of this peak is a pale open bowl facing a blue lake.",
        lat: 46.191,
        lon: -122.194,
        distance: 1.34,
        pitch: 30,
        heading: -20,
        layer: "photo",
        overlays: ["volcanoes"],
      },
      {
        id: "popocatepetl",
        name: "Popocatepetl",
        region: "Mexico",
        story:
          "A snowy volcano rises beside Mexico City, close enough that the city lights sit at its feet.",
        lat: 19.023,
        lon: -98.622,
        distance: 1.36,
        pitch: 28,
        heading: 14,
        layer: "photo",
        overlays: ["volcanoes"],
      },
      {
        id: "villarrica",
        name: "Villarrica",
        region: "Chile",
        story: "A steep cone stands over lakes and forest in southern Chile.",
        lat: -39.42,
        lon: -71.93,
        distance: 1.38,
        pitch: 26,
        heading: -8,
        layer: "photo",
        overlays: ["volcanoes"],
      },
    ],
  },
  {
    id: "great-rivers",
    title: "Great rivers",
    subtitle: "Follow famous rivers from high country to the sea.",
    badge: "Rivers",
    accent: "#4ea1ff",
    stops: [
      {
        id: "nile-delta",
        name: "Nile Delta",
        region: "Egypt",
        story:
          "The Nile spreads into a green fan just before it meets the sea.",
        lat: 30.9,
        lon: 31.2,
        distance: 1.55,
        pitch: 18,
        heading: 0,
        layer: "photo",
      },
      {
        id: "amazon-mouth",
        name: "Amazon River Mouth",
        region: "Brazil",
        story: "The Amazon pours a wide brown flood into the Atlantic.",
        lat: -0.1,
        lon: -50.0,
        distance: 1.7,
        pitch: 16,
        heading: 12,
        layer: "photo",
      },
      {
        id: "mississippi-delta",
        name: "Mississippi Delta",
        region: "Louisiana, United States",
        story:
          "The river splits into fingers of land and water on the Gulf coast.",
        lat: 29.15,
        lon: -89.25,
        distance: 1.48,
        pitch: 20,
        heading: -10,
        layer: "photo",
      },
      {
        id: "ganges-delta",
        name: "Ganges Delta",
        region: "Bangladesh",
        story: "Many rivers braid together into the world's largest delta.",
        lat: 22.0,
        lon: 89.5,
        distance: 1.62,
        pitch: 16,
        heading: 6,
        layer: "photo",
      },
      {
        id: "three-gorges",
        name: "Three Gorges",
        region: "China",
        story: "The Yangtze cuts a deep path through steep green hills.",
        lat: 30.82,
        lon: 111.0,
        distance: 1.46,
        pitch: 24,
        heading: -14,
        layer: "photo",
      },
      {
        id: "congo-river",
        name: "Congo River",
        region: "Democratic Republic of the Congo",
        story:
          "A huge brown river winds through thick rainforest near Kinshasa.",
        lat: -4.3,
        lon: 15.3,
        distance: 1.58,
        pitch: 18,
        heading: 8,
        layer: "ndvi",
        date: { year: 2026, month: 11 },
      },
    ],
  },
  {
    id: "natural-wonders",
    title: "Famous natural wonders",
    subtitle: "Canyons, falls, peaks, and bays you can spot from above.",
    badge: "Wonders",
    accent: "#5fd38a",
    stops: [
      {
        id: "grand-canyon",
        name: "Grand Canyon",
        region: "Arizona, United States",
        story: "A huge red crack cuts across the high desert.",
        lat: 36.1069,
        lon: -112.1129,
        distance: 1.4,
        pitch: 28,
        heading: -22,
        layer: "photo",
      },
      {
        id: "victoria-falls",
        name: "Victoria Falls",
        region: "Zambia and Zimbabwe",
        story:
          "The Zambezi drops into a narrow gorge and throws up a long white mist.",
        lat: -17.924,
        lon: 25.857,
        distance: 1.36,
        pitch: 26,
        heading: 10,
        layer: "photo",
      },
      {
        id: "everest",
        name: "Mount Everest",
        region: "Nepal",
        story: "The highest peak on Earth sits in a sea of white ridges.",
        lat: 27.988,
        lon: 86.925,
        distance: 1.42,
        pitch: 30,
        heading: 16,
        layer: "photo",
      },
      {
        id: "uluru",
        name: "Uluru",
        region: "Australia",
        story: "A lone red rock rises from a flat desert plain.",
        lat: -25.344,
        lon: 131.036,
        distance: 1.34,
        pitch: 24,
        heading: -6,
        layer: "photo",
      },
      {
        id: "iguazu",
        name: "Iguazu Falls",
        region: "Argentina and Brazil",
        story:
          "A wide horseshoe of white water drops through thick green forest.",
        lat: -25.695,
        lon: -54.437,
        distance: 1.36,
        pitch: 26,
        heading: 12,
        layer: "photo",
      },
      {
        id: "ha-long",
        name: "Ha Long Bay",
        region: "Vietnam",
        story:
          "Hundreds of steep green islands rise straight out of blue water.",
        lat: 20.91,
        lon: 107.18,
        distance: 1.4,
        pitch: 22,
        heading: 8,
        layer: "photo",
      },
    ],
  },
  {
    id: "islands-reefs",
    title: "Islands and reefs",
    subtitle: "Bright lagoons, coral edges, and island rings.",
    badge: "Islands",
    accent: "#3ec6c6",
    stops: [
      {
        id: "barrier-reef",
        name: "Great Barrier Reef",
        region: "Australia",
        story:
          "Turquoise reefs draw a long bright edge beside the deep blue Coral Sea.",
        lat: -18.287,
        lon: 147.699,
        distance: 1.5,
        pitch: 22,
        heading: 8,
        layer: "photo",
      },
      {
        id: "bora-bora",
        name: "Bora Bora",
        region: "French Polynesia",
        story: "A steep green island sits inside a ring of pale reef.",
        lat: -16.5004,
        lon: -151.7415,
        distance: 1.28,
        pitch: 28,
        heading: 14,
        layer: "photo",
      },
      {
        id: "maldives",
        name: "Maldives",
        region: "Maldives",
        story: "Tiny islands sit in rings of reef across the Indian Ocean.",
        lat: 3.2,
        lon: 73.22,
        distance: 1.52,
        pitch: 18,
        heading: 0,
        layer: "photo",
      },
      {
        id: "santorini",
        name: "Santorini",
        region: "Greece",
        story:
          "A drowned volcano left a crescent island around a deep blue bay.",
        lat: 36.3932,
        lon: 25.4615,
        distance: 1.3,
        pitch: 30,
        heading: 6,
        layer: "photo",
      },
      {
        id: "galapagos",
        name: "Galapagos Islands",
        region: "Ecuador",
        story:
          "Dark volcanic islands rise from the Pacific far off South America.",
        lat: -0.74,
        lon: -90.31,
        distance: 1.58,
        pitch: 20,
        heading: -8,
        layer: "photo",
      },
      {
        id: "hawaii",
        name: "Hawaii Island",
        region: "Hawaii, United States",
        story: "The largest Hawaiian island is built from huge volcanoes.",
        lat: 19.6,
        lon: -155.5,
        distance: 1.48,
        pitch: 24,
        heading: 10,
        layer: "photo",
        overlays: ["volcanoes"],
      },
    ],
  },
  {
    id: "extreme-deserts",
    title: "Deserts and icy places",
    subtitle: "Hot sand, cold ice, and some of the driest places on Earth.",
    badge: "Deserts",
    accent: "#ffb454",
    stops: [
      {
        id: "sahara",
        name: "Sahara Desert",
        region: "North Africa",
        story: "A sea of sand and rock stretches across North Africa.",
        lat: 23.4,
        lon: 12.0,
        distance: 1.85,
        pitch: 16,
        heading: 0,
        layer: "lst",
      },
      {
        id: "atacama",
        name: "Atacama Desert",
        region: "Chile",
        story: "This high desert is one of the driest places on Earth.",
        lat: -24.5,
        lon: -69.25,
        distance: 1.55,
        pitch: 20,
        heading: 8,
        layer: "photo",
      },
      {
        id: "death-valley",
        name: "Death Valley",
        region: "California, United States",
        story: "A long dry basin sits below nearby mountains.",
        lat: 36.46,
        lon: -116.87,
        distance: 1.42,
        pitch: 24,
        heading: -12,
        layer: "lst",
      },
      {
        id: "namib",
        name: "Namib Desert",
        region: "Namibia",
        story: "Red dunes run right up to the cold Atlantic coast.",
        lat: -24.7,
        lon: 15.3,
        distance: 1.58,
        pitch: 18,
        heading: 6,
        layer: "photo",
      },
      {
        id: "dry-valleys",
        name: "Dry Valleys",
        region: "Antarctica",
        story: "These valleys stay almost free of ice, even in Antarctica.",
        lat: -77.6,
        lon: 161.0,
        distance: 1.62,
        pitch: 22,
        heading: 10,
        layer: "snow",
      },
      {
        id: "arabian-desert",
        name: "Arabian Desert",
        region: "Saudi Arabia",
        story:
          "Pale dunes and hard desert cover much of the Arabian Peninsula.",
        lat: 23.0,
        lon: 45.0,
        distance: 1.8,
        pitch: 14,
        heading: 0,
        layer: "lst",
      },
    ],
  },
  {
    id: "ancient-cities",
    title: "Ancient cities",
    subtitle: "Old capitals, temples, and stone wonders still easy to find.",
    badge: "Cities",
    accent: "#c9a36a",
    stops: [
      {
        id: "giza",
        name: "Giza Pyramids",
        region: "Egypt",
        story: "Three sharp stone triangles stand at the edge of Cairo.",
        lat: 29.9792,
        lon: 31.1342,
        distance: 1.28,
        pitch: 32,
        heading: 10,
        layer: "photo",
      },
      {
        id: "rome",
        name: "Rome",
        region: "Italy",
        story:
          "The old city sits on the Tiber, with parks and pale stone in the middle of a modern capital.",
        lat: 41.8902,
        lon: 12.4922,
        distance: 1.32,
        pitch: 28,
        heading: -8,
        layer: "photo",
      },
      {
        id: "athens",
        name: "Athens",
        region: "Greece",
        story:
          "A rocky hill with ancient temples rises above a dense city by the sea.",
        lat: 37.9715,
        lon: 23.7267,
        distance: 1.3,
        pitch: 30,
        heading: 12,
        layer: "photo",
      },
      {
        id: "machu-picchu",
        name: "Machu Picchu",
        region: "Peru",
        story: "Stone terraces cling to a steep green ridge high in the Andes.",
        lat: -13.163,
        lon: -72.545,
        distance: 1.32,
        pitch: 30,
        heading: -14,
        layer: "photo",
      },
      {
        id: "angkor",
        name: "Angkor Wat",
        region: "Cambodia",
        story: "A huge temple sits inside a wide moat in the forest.",
        lat: 13.4125,
        lon: 103.867,
        distance: 1.3,
        pitch: 26,
        heading: 4,
        layer: "photo",
      },
      {
        id: "petra",
        name: "Petra",
        region: "Jordan",
        story:
          "An old city was carved into rose colored cliffs in a dry canyon.",
        lat: 30.3285,
        lon: 35.4444,
        distance: 1.3,
        pitch: 28,
        heading: -10,
        layer: "photo",
      },
    ],
  },
];

export const GUIDED_TOUR_COUNT = GUIDED_TOURS.length;

export function guidedTourById(id: string): GuidedTour | undefined {
  return GUIDED_TOURS.find((tour) => tour.id === id);
}

export function stopProgressLabel(tour: GuidedTour, stopIndex: number): string {
  const stop = tour.stops[stopIndex];
  if (!stop) return tour.title;
  return `Stop ${stopIndex + 1} of ${tour.stops.length}`;
}

export function stopAnnounceLabel(tour: GuidedTour, stopIndex: number): string {
  const stop = tour.stops[stopIndex];
  if (!stop) return tour.title;
  return `${stopProgressLabel(tour, stopIndex)}: ${stop.name}, ${stop.region}`;
}
