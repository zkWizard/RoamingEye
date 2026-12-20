/**
 * Sixteen record-holding places for the Earth's Extremes showcase.
 * Lat and lon are WGS84 geodetic degrees. Distance is the geocentric
 * camera radius flyTo uses. Copy stays in everyday words, with US and
 * metric units where a number helps.
 */

export type ExtremeCategory =
  "height" | "depth" | "heat" | "cold" | "water" | "remote";

export interface EarthExtreme {
  id: string;
  name: string;
  region: string;
  category: ExtremeCategory;
  /** Short all-caps badge, for example "DEEPEST OCEAN". */
  badge: string;
  /** Record line with US and metric units. */
  stat: string;
  /** One or two everyday sentences. */
  story: string;
  lat: number;
  lon: number;
  distance: number;
  pitch: number;
  heading: number;
  /** Extra phrases that should open this extreme from search. */
  aliases: readonly string[];
}

export const EXTREME_CATEGORIES: readonly {
  id: ExtremeCategory | "all";
  label: string;
}[] = [
  { id: "all", label: "All 16" },
  { id: "height", label: "High and low" },
  { id: "depth", label: "Deep places" },
  { id: "heat", label: "Hot" },
  { id: "cold", label: "Cold" },
  { id: "water", label: "Water" },
  { id: "remote", label: "Far away" },
];

export const EARTH_EXTREMES: readonly EarthExtreme[] = [
  {
    id: "everest",
    name: "Mount Everest",
    region: "Nepal and China",
    category: "height",
    badge: "HIGHEST PEAK",
    stat: "29,032 ft (8,849 m)",
    story:
      "This is the highest mountain on Earth. Climbers need extra oxygen near the top because the air is so thin.",
    lat: 27.9881,
    lon: 86.925,
    distance: 1.28,
    pitch: 30,
    heading: -16,
    aliases: [
      "highest mountain",
      "tallest mountain",
      "highest peak",
      "tallest peak",
      "everest",
    ],
  },
  {
    id: "mariana",
    name: "Mariana Trench",
    region: "Western Pacific Ocean",
    category: "depth",
    badge: "DEEPEST OCEAN",
    stat: "About 36,000 ft (10,935 m) down",
    story:
      "The Challenger Deep in this trench is the deepest known spot in the ocean. The pressure there would crush an ordinary submarine.",
    lat: 11.373,
    lon: 142.592,
    distance: 1.62,
    pitch: 18,
    heading: 8,
    aliases: [
      "deepest ocean",
      "deepest ocean trench",
      "mariana trench",
      "challenger deep",
      "deepest place",
    ],
  },
  {
    id: "death-valley",
    name: "Death Valley",
    region: "California, United States",
    category: "heat",
    badge: "HOTTEST PLACE",
    stat: "134 F (57 C)",
    story:
      "A weather station here recorded 134 F (57 C) in 1913, the hottest air temperature ever measured. The valley floor sits below sea level and bakes in summer.",
    lat: 36.462,
    lon: -116.867,
    distance: 1.36,
    pitch: 26,
    heading: 12,
    aliases: ["hottest place", "hottest recorded place", "death valley"],
  },
  {
    id: "oymyakon",
    name: "Oymyakon",
    region: "Siberia, Russia",
    category: "cold",
    badge: "COLDEST TOWN",
    stat: "About -90 F (-68 C)",
    story:
      "People live here through winters that drop near -90 F (-68 C). Breath can freeze in the air, and cars are often left running so they will start.",
    lat: 63.464,
    lon: 142.786,
    distance: 1.42,
    pitch: 22,
    heading: -10,
    aliases: [
      "coldest inhabited town",
      "coldest town",
      "coldest village",
      "oymyakon",
    ],
  },
  {
    id: "vostok",
    name: "Vostok Station",
    region: "Antarctica",
    category: "cold",
    badge: "COLDEST SPOT",
    stat: "-128.6 F (-89.2 C)",
    story:
      "This Russian research station sits on the high ice of East Antarctica. In 1983 it recorded -128.6 F (-89.2 C), the coldest air temperature on record.",
    lat: -78.464,
    lon: 106.837,
    distance: 1.78,
    pitch: 16,
    heading: 20,
    aliases: ["coldest spot", "coldest place", "vostok", "vostok station"],
  },
  {
    id: "mawsynram",
    name: "Mawsynram",
    region: "Meghalaya, India",
    category: "water",
    badge: "WETTEST PLACE",
    stat: "About 467 in (11,872 mm) of rain a year",
    story:
      "Monsoon clouds slam into these hills and drop a huge amount of rain. Mawsynram is often named the wettest inhabited place on Earth.",
    lat: 25.297,
    lon: 91.583,
    distance: 1.32,
    pitch: 24,
    heading: 6,
    aliases: ["wettest place", "most rain", "mawsynram"],
  },
  {
    id: "atacama",
    name: "Atacama Desert",
    region: "Chile",
    category: "water",
    badge: "DRIEST DESERT",
    stat: "Some spots have gone years with no rain",
    story:
      "The Atacama is the driest hot desert on Earth. Parts of it look so much like Mars that space agencies test robots here.",
    lat: -24.5,
    lon: -69.25,
    distance: 1.58,
    pitch: 22,
    heading: -14,
    aliases: ["driest desert", "driest place", "atacama", "atacama desert"],
  },
  {
    id: "point-nemo",
    name: "Point Nemo",
    region: "South Pacific Ocean",
    category: "remote",
    badge: "FARTHEST FROM LAND",
    stat: "1,670 miles (2,688 km) from the nearest shore",
    story:
      "This ocean point is farther from land than anywhere else. The closest humans are often astronauts passing overhead.",
    lat: -48.876,
    lon: -123.393,
    distance: 2.05,
    pitch: 8,
    heading: 0,
    aliases: [
      "farthest point from land",
      "farthest from land",
      "point nemo",
      "oceanic pole of inaccessibility",
    ],
  },
  {
    id: "tristan",
    name: "Tristan da Cunha",
    region: "South Atlantic Ocean",
    category: "remote",
    badge: "MOST REMOTE ISLAND",
    stat: "About 1,510 miles (2,430 km) from the nearest continent",
    story:
      "A few hundred people live on this volcanic island, with no airport and a long ship ride to the next town. It is the most remote inhabited island.",
    lat: -37.068,
    lon: -12.311,
    distance: 1.46,
    pitch: 26,
    heading: 18,
    aliases: [
      "most remote inhabited island",
      "most remote island",
      "tristan da cunha",
      "tristan",
    ],
  },
  {
    id: "angel-falls",
    name: "Angel Falls",
    region: "Venezuela",
    category: "water",
    badge: "TALLEST WATERFALL",
    stat: "3,212 ft (979 m)",
    story:
      "Water drops off a flat-topped mountain and falls so far that much of it turns to mist before it reaches the jungle below.",
    lat: 5.9701,
    lon: -62.5362,
    distance: 1.26,
    pitch: 32,
    heading: 14,
    aliases: ["tallest waterfall", "highest waterfall", "angel falls"],
  },
  {
    id: "dead-sea",
    name: "Dead Sea",
    region: "Israel, Jordan, and the West Bank",
    category: "height",
    badge: "LOWEST LAND",
    stat: "About 1,410 ft (430 m) below sea level",
    story:
      "The shore of this salty lake is the lowest dry land on Earth. The water is so dense that people float with almost no effort.",
    lat: 31.5,
    lon: 35.5,
    distance: 1.34,
    pitch: 24,
    heading: -8,
    aliases: ["lowest land", "lowest land point", "dead sea", "lowest point"],
  },
  {
    id: "nile",
    name: "Nile River mouth",
    region: "Egypt",
    category: "water",
    badge: "LONGEST RIVER",
    stat: "About 4,130 miles (6,650 km)",
    story:
      "The Nile is usually named the longest river. It ends in a wide green delta on the Mediterranean, after a journey from deep in Africa.",
    lat: 31.45,
    lon: 30.37,
    distance: 1.4,
    pitch: 20,
    heading: 4,
    aliases: ["longest river", "longest river mouth", "nile", "nile delta"],
  },
  {
    id: "grand-canyon",
    name: "Grand Canyon",
    region: "Arizona, United States",
    category: "depth",
    badge: "LARGEST CANYON",
    stat: "277 miles (446 km) long",
    story:
      "The Colorado River cut this huge canyon through layers of rock. From the rim you can see a mile down to the river.",
    lat: 36.1069,
    lon: -112.1129,
    distance: 1.38,
    pitch: 30,
    heading: -25,
    aliases: ["largest canyon", "grand canyon", "biggest canyon"],
  },
  {
    id: "commonwealth-bay",
    name: "Commonwealth Bay",
    region: "Antarctica",
    category: "cold",
    badge: "WINDIEST COAST",
    stat: "Gusts over 150 mph (240 km/h)",
    story:
      "Cold air pours off the ice sheet and races down to this coast. Explorers called it the windiest place on Earth.",
    lat: -66.9,
    lon: 142.67,
    distance: 1.72,
    pitch: 18,
    heading: 10,
    aliases: [
      "windiest coast",
      "windiest place",
      "commonwealth bay",
      "cape denison",
    ],
  },
  {
    id: "baikal",
    name: "Lake Baikal",
    region: "Siberia, Russia",
    category: "depth",
    badge: "DEEPEST LAKE",
    stat: "5,387 ft (1,642 m) deep",
    story:
      "Baikal is the deepest lake, and it holds more fresh water than any other lake. In winter the ice can be clear enough to see far down.",
    lat: 53.5,
    lon: 108.0,
    distance: 1.44,
    pitch: 22,
    heading: 12,
    aliases: ["deepest lake", "lake baikal", "baikal"],
  },
  {
    id: "inga-falls",
    name: "Inga Falls",
    region: "Democratic Republic of the Congo",
    category: "water",
    badge: "LARGEST WATERFALL FLOW",
    stat: "More water than any other waterfall",
    story:
      "The Congo River squeezes through rapids here and moves more water than any other waterfall. The roar carries for miles.",
    lat: -5.52,
    lon: 13.62,
    distance: 1.34,
    pitch: 26,
    heading: -6,
    aliases: [
      "largest waterfall",
      "largest waterfall volume",
      "biggest waterfall",
      "inga falls",
    ],
  },
];

export const EXTREME_COUNT = EARTH_EXTREMES.length;

export function extremeById(id: string): EarthExtreme | undefined {
  return EARTH_EXTREMES.find((extreme) => extreme.id === id);
}
