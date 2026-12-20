/**
 * Famous places a first-time visitor can find on the globe.
 * Lat and lon are ordinary map degrees.
 */

import type { WonderFilterId } from "./copy";

export type WonderCategory = Exclude<WonderFilterId, "all">;

export interface WonderPlace {
  id: string;
  name: string;
  region: string;
  category: WonderCategory;
  lat: number;
  lon: number;
  /** How far the camera sits when it arrives. Wider than a street view. */
  distance: number;
  blurb: string;
  bestMonths: string;
}

export const WONDER_PLACES: readonly WonderPlace[] = [
  {
    id: "grand-canyon",
    name: "Grand Canyon",
    region: "Arizona, United States",
    category: "mountains",
    lat: 36.1069,
    lon: -112.1129,
    distance: 1.42,
    blurb:
      "A huge red canyon cuts across the desert, with the river as a thin dark line far below.",
    bestMonths: "March to May, and September to November",
  },
  {
    id: "mount-fuji",
    name: "Mount Fuji",
    region: "Japan",
    category: "mountains",
    lat: 35.3606,
    lon: 138.7274,
    distance: 1.34,
    blurb:
      "A snowy cone stands alone above the green country around it, easy to spot even from far away.",
    bestMonths: "July and August for the climb, or winter for a clear view",
  },
  {
    id: "yosemite",
    name: "Yosemite Valley",
    region: "California, United States",
    category: "mountains",
    lat: 37.7456,
    lon: -119.5936,
    distance: 1.32,
    blurb:
      "Tall granite walls and falling water sit in a deep valley of pine forest.",
    bestMonths: "April to June, and September to October",
  },
  {
    id: "mount-everest",
    name: "Mount Everest",
    region: "Nepal and China",
    category: "mountains",
    lat: 27.9881,
    lon: 86.925,
    distance: 1.3,
    blurb:
      "The highest mountain on Earth rises in a sea of ice ridges and dark rock.",
    bestMonths: "April to May, and October to November",
  },
  {
    id: "kilimanjaro",
    name: "Mount Kilimanjaro",
    region: "Tanzania",
    category: "mountains",
    lat: -3.0674,
    lon: 37.3556,
    distance: 1.34,
    blurb:
      "Africa's tallest mountain stands alone, with a pale ice cap above the dry plains.",
    bestMonths: "January to March, and June to October",
  },
  {
    id: "banff",
    name: "Banff",
    region: "Alberta, Canada",
    category: "mountains",
    lat: 51.4968,
    lon: -115.9281,
    distance: 1.36,
    blurb:
      "Blue lakes sit under sharp Rocky Mountain peaks, with forest running down to the water.",
    bestMonths: "June to September",
  },
  {
    id: "patagonia",
    name: "Patagonia",
    region: "Chile",
    category: "mountains",
    lat: -50.9423,
    lon: -73.4068,
    distance: 1.4,
    blurb:
      "Granite towers and blue lakes sit under ice fields at the wild tip of the Andes.",
    bestMonths: "November to March",
  },
  {
    id: "uluru",
    name: "Uluru",
    region: "Australia",
    category: "mountains",
    lat: -25.3444,
    lon: 131.0369,
    distance: 1.28,
    blurb:
      "A lone red rock rises from the flat desert and turns deeper red at sunset.",
    bestMonths: "May to September",
  },
  {
    id: "victoria-falls",
    name: "Victoria Falls",
    region: "Zambia and Zimbabwe",
    category: "mountains",
    lat: -17.9243,
    lon: 25.8572,
    distance: 1.26,
    blurb:
      "The Zambezi River drops into a narrow crack, and a white plume hangs over the gorge.",
    bestMonths: "February to May for the fullest water",
  },
  {
    id: "zhangjiajie",
    name: "Zhangjiajie",
    region: "China",
    category: "mountains",
    lat: 29.325,
    lon: 110.434,
    distance: 1.28,
    blurb:
      "Hundreds of skinny stone towers rise out of the forest like a field of needles.",
    bestMonths: "April to June, and September to November",
  },
  {
    id: "monument-valley",
    name: "Monument Valley",
    region: "Arizona and Utah, United States",
    category: "mountains",
    lat: 36.998,
    lon: -110.098,
    distance: 1.32,
    blurb:
      "Red sandstone towers stand on a flat desert floor under a wide open sky.",
    bestMonths: "April to June, and September to October",
  },
  {
    id: "iguazu-falls",
    name: "Iguazu Falls",
    region: "Argentina and Brazil",
    category: "mountains",
    lat: -25.6953,
    lon: -54.4367,
    distance: 1.28,
    blurb:
      "A wide horseshoe of white water drops through thick green forest on two countries.",
    bestMonths: "March to May, and August to October",
  },
  {
    id: "great-barrier-reef",
    name: "Great Barrier Reef",
    region: "Australia",
    category: "coast",
    lat: -18.287,
    lon: 147.699,
    distance: 1.5,
    blurb:
      "Turquoise reefs draw a long bright edge beside the deep blue Coral Sea.",
    bestMonths: "June to October",
  },
  {
    id: "ha-long-bay",
    name: "Ha Long Bay",
    region: "Vietnam",
    category: "coast",
    lat: 20.9101,
    lon: 107.1839,
    distance: 1.3,
    blurb:
      "Hundreds of steep limestone towers rise straight out of green coastal water.",
    bestMonths: "October to December, and March to April",
  },
  {
    id: "santorini",
    name: "Santorini",
    region: "Greece",
    category: "coast",
    lat: 36.3932,
    lon: 25.4615,
    distance: 1.26,
    blurb:
      "A drowned volcano left a crescent island around a deep blue flooded crater.",
    bestMonths: "April to June, and September to October",
  },
  {
    id: "galapagos",
    name: "Galapagos Islands",
    region: "Ecuador",
    category: "coast",
    lat: -0.743,
    lon: -90.313,
    distance: 1.54,
    blurb:
      "Dark volcanic islands sit alone in the Pacific, home to animals found almost nowhere else.",
    bestMonths: "December to May",
  },
  {
    id: "maldives",
    name: "Maldives",
    region: "Maldives",
    category: "coast",
    lat: 3.2028,
    lon: 73.2207,
    distance: 1.36,
    blurb:
      "Rings of pale reef float in the Indian Ocean, each one a necklace of tiny islands.",
    bestMonths: "November to April",
  },
  {
    id: "norwegian-fjords",
    name: "Norwegian fjords",
    region: "Norway",
    category: "coast",
    lat: 62.101,
    lon: 7.094,
    distance: 1.44,
    blurb:
      "Deep blue inlets cut far inland between steep green walls and snowy ridges.",
    bestMonths: "June to August",
  },
  {
    id: "iceland-aurora",
    name: "Iceland northern lights",
    region: "Iceland",
    category: "coast",
    lat: 64.9631,
    lon: -19.0208,
    distance: 1.58,
    blurb:
      "A volcanic island of ice, black sand, and dark winter skies sits under the northern lights.",
    bestMonths:
      "September to March for the lights, June to August for long days",
  },
  {
    id: "great-blue-hole",
    name: "Great Blue Hole",
    region: "Belize",
    category: "coast",
    lat: 17.316,
    lon: -87.535,
    distance: 1.24,
    blurb:
      "A perfect dark circle of deep water sits in the middle of a pale coral reef.",
    bestMonths: "March to June",
  },
  {
    id: "bora-bora",
    name: "Bora Bora",
    region: "French Polynesia",
    category: "coast",
    lat: -16.5004,
    lon: -151.7415,
    distance: 1.24,
    blurb:
      "A steep green island sits inside a ring of pale reef and bright blue lagoon.",
    bestMonths: "May to October",
  },
  {
    id: "cliffs-of-moher",
    name: "Cliffs of Moher",
    region: "Ireland",
    category: "coast",
    lat: 52.9715,
    lon: -9.4309,
    distance: 1.26,
    blurb:
      "Tall dark cliffs drop straight into the Atlantic, with green fields right up to the edge.",
    bestMonths: "May to September",
  },
  {
    id: "cape-of-good-hope",
    name: "Cape of Good Hope",
    region: "South Africa",
    category: "coast",
    lat: -34.357,
    lon: 18.474,
    distance: 1.32,
    blurb:
      "A rocky point juts into the ocean at the tip of Africa, where two seas meet.",
    bestMonths: "September to November, and February to April",
  },
  {
    id: "machu-picchu",
    name: "Machu Picchu",
    region: "Peru",
    category: "ancient",
    lat: -13.1631,
    lon: -72.545,
    distance: 1.24,
    blurb:
      "Stone terraces cling to a green ridge high above a river bend in the Andes.",
    bestMonths: "April to October",
  },
  {
    id: "petra",
    name: "Petra",
    region: "Jordan",
    category: "ancient",
    lat: 30.3285,
    lon: 35.4444,
    distance: 1.24,
    blurb:
      "Rose red rock canyons hide a carved city in the dry hills south of the Dead Sea.",
    bestMonths: "March to May, and September to November",
  },
  {
    id: "angkor-wat",
    name: "Angkor Wat",
    region: "Cambodia",
    category: "ancient",
    lat: 13.4125,
    lon: 103.867,
    distance: 1.24,
    blurb:
      "A vast stone temple rises from the forest, with towers that catch the morning light.",
    bestMonths: "November to February",
  },
  {
    id: "giza-pyramids",
    name: "Pyramids of Giza",
    region: "Egypt",
    category: "ancient",
    lat: 29.9792,
    lon: 31.1342,
    distance: 1.22,
    blurb:
      "Three sharp stone triangles stand at the edge of Cairo, right where the desert begins.",
    bestMonths: "October to April",
  },
  {
    id: "great-wall",
    name: "Great Wall of China",
    region: "China",
    category: "ancient",
    lat: 40.4319,
    lon: 116.5704,
    distance: 1.26,
    blurb:
      "A long stone wall snakes over dry mountain ridges north of Beijing.",
    bestMonths: "April to May, and September to October",
  },
  {
    id: "taj-mahal",
    name: "Taj Mahal",
    region: "India",
    category: "ancient",
    lat: 27.1751,
    lon: 78.0421,
    distance: 1.2,
    blurb:
      "A white marble tomb sits beside a long reflecting pool, built as a monument to love.",
    bestMonths: "October to March",
  },
  {
    id: "colosseum",
    name: "Colosseum",
    region: "Italy",
    category: "ancient",
    lat: 41.8902,
    lon: 12.4922,
    distance: 1.2,
    blurb:
      "A huge stone arena still stands in the middle of Rome, open to the sky.",
    bestMonths: "April to June, and September to October",
  },
  {
    id: "stonehenge",
    name: "Stonehenge",
    region: "England",
    category: "ancient",
    lat: 51.1789,
    lon: -1.8262,
    distance: 1.22,
    blurb:
      "A ring of giant standing stones sits on open grassland, older than written history in Britain.",
    bestMonths: "April to June, and September",
  },
  {
    id: "chichen-itza",
    name: "Chichen Itza",
    region: "Mexico",
    category: "ancient",
    lat: 20.6843,
    lon: -88.5678,
    distance: 1.22,
    blurb:
      "A stepped stone pyramid rises from the flat green land of the Yucatan.",
    bestMonths: "November to March",
  },
  {
    id: "acropolis",
    name: "Acropolis of Athens",
    region: "Greece",
    category: "ancient",
    lat: 37.9715,
    lon: 23.7267,
    distance: 1.2,
    blurb:
      "Marble temples stand on a rocky hill above Athens, looking out over the city.",
    bestMonths: "April to June, and September to October",
  },
  {
    id: "easter-island",
    name: "Easter Island",
    region: "Chile",
    category: "ancient",
    lat: -27.1127,
    lon: -109.3497,
    distance: 1.28,
    blurb:
      "Giant stone heads stand on a lonely Pacific island, facing inland from the coast.",
    bestMonths: "January to March, and October to November",
  },
  {
    id: "serengeti",
    name: "Serengeti",
    region: "Tanzania",
    category: "wildlife",
    lat: -2.333,
    lon: 34.833,
    distance: 1.52,
    blurb:
      "A huge grassland plain stretches to the horizon, green after rain and gold in the dry months.",
    bestMonths: "June to October",
  },
  {
    id: "amazon",
    name: "Amazon rainforest",
    region: "Brazil",
    category: "wildlife",
    lat: -3.13,
    lon: -59.9,
    distance: 1.42,
    blurb:
      "The world's largest rainforest spreads in every direction, cut by a wide brown river.",
    bestMonths: "June to November",
  },
  {
    id: "okavango",
    name: "Okavango Delta",
    region: "Botswana",
    category: "wildlife",
    lat: -19.3,
    lon: 22.8,
    distance: 1.58,
    blurb:
      "A river fans into a green wetland in the middle of dry southern Africa.",
    bestMonths: "June to August",
  },
  {
    id: "yellowstone",
    name: "Yellowstone",
    region: "Wyoming, United States",
    category: "wildlife",
    lat: 44.428,
    lon: -110.5885,
    distance: 1.4,
    blurb:
      "Hot springs, steam, and wide valleys sit in a park full of bison and forest.",
    bestMonths: "April to May, and September to October",
  },
  {
    id: "redwoods",
    name: "Redwood forests",
    region: "California, United States",
    category: "wildlife",
    lat: 41.2132,
    lon: -124.0046,
    distance: 1.3,
    blurb:
      "The tallest trees on Earth grow in a cool coastal forest of fog and ferns.",
    bestMonths: "May to September",
  },
  {
    id: "borneo",
    name: "Borneo rainforest",
    region: "Malaysia and Indonesia",
    category: "wildlife",
    lat: 1.05,
    lon: 114.15,
    distance: 1.5,
    blurb:
      "Thick green forest covers a huge island, home to orangutans and winding rivers.",
    bestMonths: "March to October",
  },
  {
    id: "madagascar",
    name: "Madagascar forests",
    region: "Madagascar",
    category: "wildlife",
    lat: -18.7669,
    lon: 46.8691,
    distance: 1.48,
    blurb:
      "A large island off Africa holds forests and animals found almost nowhere else.",
    bestMonths: "April to May, and September to November",
  },
  {
    id: "pantanal",
    name: "Pantanal",
    region: "Brazil",
    category: "wildlife",
    lat: -17.5,
    lon: -56.7,
    distance: 1.56,
    blurb:
      "A vast wetland floods and dries with the seasons, packed with birds and other wildlife.",
    bestMonths: "July to October",
  },
  {
    id: "kruger",
    name: "Kruger National Park",
    region: "South Africa",
    category: "wildlife",
    lat: -23.9884,
    lon: 31.5547,
    distance: 1.46,
    blurb:
      "Open savanna and river thickets shelter lions, elephants, and many other animals.",
    bestMonths: "May to September",
  },
  {
    id: "plitvice",
    name: "Plitvice Lakes",
    region: "Croatia",
    category: "wildlife",
    lat: 44.8654,
    lon: 15.582,
    distance: 1.24,
    blurb:
      "A chain of turquoise lakes steps down through forest, linked by white waterfalls.",
    bestMonths: "May to June, and September to October",
  },
];

export const WONDER_PLACE_COUNT = WONDER_PLACES.length;

export function wonderById(id: string): WonderPlace | undefined {
  return WONDER_PLACES.find((place) => place.id === id);
}
