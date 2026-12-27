import type { LayerId, YearMonth } from "../lib/timeline";

/** Live marks a showcase spot can turn on with the picture. */
export type WonderOverlay = "fires" | "quakes";

/**
 * A curated place that reads clearly from orbit. Lat and lon are WGS84
 * geodetic degrees. Distance is the geocentric camera radius flyTo uses.
 * Pitch is degrees from straight down.
 */
export interface Wonder {
  id: string;
  name: string;
  region: string;
  /** One everyday sentence about what makes the place easy to spot from space. */
  blurb: string;
  lat: number;
  lon: number;
  distance: number;
  pitch: number;
  heading: number;
  /** Satellite photo, or a science layer when that colour tells the story. */
  layer: "photo" | LayerId;
  /** Known good month or day for a historical or swath layer. */
  date?: YearMonth;
  /** Use the newest published rain day instead of a fixed date. */
  latest?: boolean;
  /** Live marks to turn on after the camera starts moving. */
  overlays?: readonly WonderOverlay[];
}

export const WONDERS: readonly Wonder[] = [
  {
    id: "eye-of-the-sahara",
    name: "Eye of the Sahara",
    region: "Mauritania",
    blurb:
      "A giant stone bullseye sits in the desert, with rings you can pick out from orbit.",
    lat: 21.124,
    lon: -11.402,
    distance: 1.42,
    pitch: 28,
    heading: 12,
    layer: "photo",
  },
  {
    id: "venice-canals",
    name: "Venice Canals",
    region: "Italy",
    blurb:
      "A city of bright canals sits on a lagoon, with water streets instead of roads.",
    lat: 45.437,
    lon: 12.335,
    distance: 1.16,
    pitch: 34,
    heading: 20,
    layer: "photo",
  },
  {
    id: "mount-fuji",
    name: "Mount Fuji",
    region: "Japan",
    blurb:
      "A near-perfect snow cone rises alone above the green country around it.",
    lat: 35.3606,
    lon: 138.7274,
    distance: 1.28,
    pitch: 32,
    heading: -18,
    layer: "photo",
  },
  {
    id: "great-barrier-reef",
    name: "Great Barrier Reef",
    region: "Australia",
    blurb:
      "Turquoise reefs draw a long bright edge beside the deep blue Coral Sea.",
    lat: -18.287,
    lon: 147.699,
    distance: 1.48,
    pitch: 24,
    heading: 8,
    layer: "photo",
  },
  {
    id: "bora-bora",
    name: "Bora Bora",
    region: "French Polynesia",
    blurb:
      "A steep green island sits inside a ring of pale reef and electric-blue lagoon.",
    lat: -16.5004,
    lon: -151.7415,
    distance: 1.18,
    pitch: 30,
    heading: 15,
    layer: "photo",
  },
  {
    id: "grand-canyon",
    name: "Grand Canyon",
    region: "Arizona, United States",
    blurb:
      "A huge red crack cuts across the plateau, with the river as a thin dark line.",
    lat: 36.1069,
    lon: -112.1129,
    distance: 1.38,
    pitch: 30,
    heading: -25,
    layer: "photo",
  },
  {
    id: "giza-pyramids",
    name: "Giza Pyramids",
    region: "Egypt",
    blurb:
      "Three sharp stone triangles stand at the edge of Cairo, right where the desert begins.",
    lat: 29.9792,
    lon: 31.1342,
    distance: 1.14,
    pitch: 36,
    heading: 10,
    layer: "photo",
  },
  {
    id: "santorini",
    name: "Santorini",
    region: "Greece",
    blurb:
      "A drowned volcano left a crescent island around a deep blue flooded crater.",
    lat: 36.3932,
    lon: 25.4615,
    distance: 1.2,
    pitch: 32,
    heading: 5,
    layer: "photo",
  },
  {
    id: "palm-jumeirah",
    name: "Palm Jumeirah",
    region: "Dubai, United Arab Emirates",
    blurb:
      "A palm-shaped island fans into the sea, with a curved breakwater around the fronds.",
    lat: 25.1124,
    lon: 55.139,
    distance: 1.16,
    pitch: 34,
    heading: -12,
    layer: "photo",
  },
  {
    id: "salar-de-uyuni",
    name: "Salar de Uyuni",
    region: "Bolivia",
    blurb:
      "The world's largest salt flat is a blinding white sheet high in the Andes.",
    lat: -20.1338,
    lon: -67.4891,
    distance: 1.55,
    pitch: 22,
    heading: 0,
    layer: "photo",
  },
  {
    id: "iguazu-falls",
    name: "Iguazu Falls",
    region: "Argentina and Brazil",
    blurb:
      "A wide horseshoe of white water drops through thick green forest on two countries.",
    lat: -25.6953,
    lon: -54.4367,
    distance: 1.22,
    pitch: 30,
    heading: 18,
    layer: "photo",
  },
  {
    id: "norwegian-fjords",
    name: "Norwegian Fjords",
    region: "Norway",
    blurb:
      "Deep blue inlets cut far inland between steep green walls and snowy ridges.",
    lat: 62.101,
    lon: 7.094,
    distance: 1.4,
    pitch: 28,
    heading: -8,
    layer: "photo",
  },
  {
    id: "kilimanjaro",
    name: "Mount Kilimanjaro",
    region: "Tanzania",
    blurb:
      "Africa's tallest mountain stands alone, with a pale ice cap above the savanna.",
    lat: -3.0674,
    lon: 37.3556,
    distance: 1.3,
    pitch: 30,
    heading: 14,
    layer: "photo",
  },
  {
    id: "amazon-river-bend",
    name: "Amazon River Bend",
    region: "Brazil",
    blurb:
      "The Amazon and the dark Rio Negro meet at Manaus and run side by side without mixing.",
    lat: -3.13,
    lon: -59.9,
    distance: 1.36,
    pitch: 22,
    heading: 6,
    layer: "ndvi",
  },
  {
    id: "mount-everest",
    name: "Mount Everest",
    region: "Nepal and China",
    blurb:
      "The highest peak on Earth sits in a sea of ice ridges and dark rock faces.",
    lat: 27.9881,
    lon: 86.925,
    distance: 1.26,
    pitch: 34,
    heading: -10,
    layer: "photo",
  },
  {
    id: "machu-picchu",
    name: "Machu Picchu",
    region: "Peru",
    blurb:
      "Stone terraces cling to a green ridge high above a river bend in the Andes.",
    lat: -13.1631,
    lon: -72.545,
    distance: 1.18,
    pitch: 36,
    heading: 22,
    layer: "photo",
  },
  {
    id: "golden-gate-bridge",
    name: "Golden Gate Bridge",
    region: "California, United States",
    blurb:
      "A slim orange span crosses the mouth of the bay between the city and the open Pacific.",
    lat: 37.8199,
    lon: -122.4783,
    distance: 1.14,
    pitch: 36,
    heading: 28,
    layer: "photo",
  },
  {
    id: "victoria-falls",
    name: "Victoria Falls",
    region: "Zambia and Zimbabwe",
    blurb:
      "The Zambezi drops into a narrow crack, and a white plume hangs over the gorge.",
    lat: -17.9243,
    lon: 25.8572,
    distance: 1.2,
    pitch: 30,
    heading: -16,
    layer: "photo",
  },
  {
    id: "ross-ice-shelf",
    name: "Antarctica Ice Shelf",
    region: "Antarctica",
    blurb:
      "A vast white ice shelf spreads into the Ross Sea like a frozen lid on the ocean.",
    lat: -81.5,
    lon: 175,
    distance: 1.72,
    pitch: 20,
    heading: 0,
    layer: "snow",
  },
  {
    id: "petra",
    name: "Petra",
    region: "Jordan",
    blurb:
      "Rose-red rock canyons hide a carved city in the dry hills south of the Dead Sea.",
    lat: 30.3285,
    lon: 35.4444,
    distance: 1.18,
    pitch: 34,
    heading: 8,
    layer: "photo",
  },
  {
    id: "vatnajokull",
    name: "Iceland Glaciers",
    region: "Iceland",
    blurb:
      "Europe's largest ice cap sits on a volcanic island, with white ice against black sand.",
    lat: 64.4,
    lon: -16.8,
    distance: 1.46,
    pitch: 26,
    heading: 4,
    layer: "snow",
  },
  {
    id: "maldives-atolls",
    name: "Maldives Atolls",
    region: "Maldives",
    blurb:
      "Rings of pale reef float in the Indian Ocean, each one a necklace of tiny islands.",
    lat: 3.2028,
    lon: 73.2207,
    distance: 1.32,
    pitch: 24,
    heading: 0,
    layer: "photo",
  },
  {
    id: "uluru",
    name: "Uluru",
    region: "Australia",
    blurb:
      "A lone red rock rises from the flat desert, easy to spot as a dark oval from above.",
    lat: -25.3444,
    lon: 131.0369,
    distance: 1.22,
    pitch: 32,
    heading: 16,
    layer: "photo",
  },
  {
    id: "serengeti",
    name: "Serengeti",
    region: "Tanzania",
    blurb:
      "A huge grassland plain stretches to the horizon, green after rain and gold in the dry months.",
    lat: -2.333,
    lon: 34.833,
    distance: 1.5,
    pitch: 20,
    heading: 0,
    layer: "ndvi",
  },
  {
    id: "ha-long-bay",
    name: "Ha Long Bay",
    region: "Vietnam",
    blurb:
      "Hundreds of steep limestone towers rise straight out of green coastal water.",
    lat: 20.9101,
    lon: 107.1839,
    distance: 1.24,
    pitch: 30,
    heading: 12,
    layer: "photo",
  },
  {
    id: "great-blue-hole",
    name: "Great Blue Hole",
    region: "Belize",
    blurb:
      "A perfect dark circle of deep water sits in the middle of a pale coral reef.",
    lat: 17.316,
    lon: -87.535,
    distance: 1.18,
    pitch: 28,
    heading: 0,
    layer: "photo",
  },
  {
    id: "niagara-falls",
    name: "Niagara Falls",
    region: "United States and Canada",
    blurb:
      "A wide curtain of white water splits around an island on the river between two lakes.",
    lat: 43.0799,
    lon: -79.0747,
    distance: 1.16,
    pitch: 34,
    heading: -20,
    layer: "photo",
  },
  {
    id: "dead-sea",
    name: "Dead Sea",
    region: "Jordan, Israel, and Palestine",
    blurb:
      "A long blue lake sits in a deep desert rift, with pale salt crusts along the shore.",
    lat: 31.5,
    lon: 35.5,
    distance: 1.38,
    pitch: 24,
    heading: 6,
    layer: "photo",
  },
  {
    id: "sossusvlei",
    name: "Sossusvlei Dunes",
    region: "Namibia",
    blurb:
      "Giant rust-red dunes pile up beside a white clay pan in the Namib Desert.",
    lat: -24.727,
    lon: 15.342,
    distance: 1.34,
    pitch: 28,
    heading: 10,
    layer: "photo",
  },
  {
    id: "zhangjiajie",
    name: "Zhangjiajie Pillars",
    region: "China",
    blurb:
      "Hundreds of skinny stone towers rise out of the forest like a field of stone needles.",
    lat: 29.325,
    lon: 110.434,
    distance: 1.22,
    pitch: 34,
    heading: -14,
    layer: "photo",
  },
  {
    id: "galapagos",
    name: "Galapagos Islands",
    region: "Ecuador",
    blurb:
      "Dark volcanic islands sit alone in the Pacific, ringed by deep blue water.",
    lat: -0.743,
    lon: -90.313,
    distance: 1.52,
    pitch: 22,
    heading: 0,
    layer: "photo",
  },
  {
    id: "plitvice",
    name: "Plitvice Lakes",
    region: "Croatia",
    blurb:
      "A chain of turquoise lakes steps down through forest, linked by white waterfalls.",
    lat: 44.8654,
    lon: 15.582,
    distance: 1.18,
    pitch: 32,
    heading: 8,
    layer: "photo",
  },
  {
    id: "monument-valley",
    name: "Monument Valley",
    region: "Arizona and Utah, United States",
    blurb:
      "Red sandstone towers stand on a flat desert floor like giant stone thumbs.",
    lat: 36.998,
    lon: -110.098,
    distance: 1.26,
    pitch: 30,
    heading: 18,
    layer: "photo",
  },
  {
    id: "pamukkale",
    name: "Pamukkale",
    region: "Turkey",
    blurb:
      "White mineral terraces spill down a hillside like a frozen cotton castle.",
    lat: 37.924,
    lon: 29.121,
    distance: 1.16,
    pitch: 34,
    heading: -6,
    layer: "photo",
  },
  {
    id: "okavango-delta",
    name: "Okavango Delta",
    region: "Botswana",
    blurb:
      "A river fans into a green wetland in the middle of dry southern Africa.",
    lat: -19.3,
    lon: 22.8,
    distance: 1.58,
    pitch: 20,
    heading: 0,
    layer: "ndvi",
  },
  {
    id: "torres-del-paine",
    name: "Torres del Paine",
    region: "Chile",
    blurb:
      "Granite towers and blue lakes sit under ice fields at the tip of the Andes.",
    lat: -50.9423,
    lon: -73.4068,
    distance: 1.36,
    pitch: 30,
    heading: 12,
    layer: "photo",
  },
  {
    id: "lake-baikal",
    name: "Lake Baikal",
    region: "Russia",
    blurb:
      "The world's deepest lake is a long blue crescent cutting through Siberian forest.",
    lat: 53.5,
    lon: 108,
    distance: 1.7,
    pitch: 18,
    heading: 20,
    layer: "photo",
  },
  {
    id: "chocolate-hills",
    name: "Chocolate Hills",
    region: "Philippines",
    blurb:
      "Hundreds of round green hills cover the land like a tray of matching mounds.",
    lat: 9.916,
    lon: 124.167,
    distance: 1.24,
    pitch: 30,
    heading: 4,
    layer: "photo",
  },
  {
    id: "cape-of-good-hope",
    name: "Cape of Good Hope",
    region: "South Africa",
    blurb:
      "A rocky point juts into the ocean where two seas meet at the tip of Africa.",
    lat: -34.357,
    lon: 18.474,
    distance: 1.28,
    pitch: 28,
    heading: -22,
    layer: "photo",
  },
  {
    id: "angel-falls",
    name: "Angel Falls",
    region: "Venezuela",
    blurb:
      "The world's tallest waterfall drops off a flat-topped mountain into the jungle.",
    lat: 5.9701,
    lon: -62.5362,
    distance: 1.26,
    pitch: 32,
    heading: 14,
    layer: "photo",
  },
];

export const WONDER_COUNT = WONDERS.length;

export function wonderById(id: string): Wonder | undefined {
  return WONDERS.find((wonder) => wonder.id === id);
}
