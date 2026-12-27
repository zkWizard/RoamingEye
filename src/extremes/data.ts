/**
 * Sixteen record places for the Earth's Extremes showcase.
 * Lat and lon are WGS84 geodetic degrees. Distance is the geocentric
 * camera radius flyTo uses. Copy stays in everyday words, with US and
 * metric units where a number helps.
 */

import type { ExtremePictureKind } from "./picture";

export type ExtremeCategory =
  "height" | "depth" | "heat" | "cold" | "water" | "remote";

export interface EarthExtreme {
  id: string;
  name: string;
  region: string;
  category: ExtremeCategory;
  /** Short everyday badge, for example "Deepest ocean". */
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
  /** Half the picture height, in degrees. */
  pictureHalfDeg: number;
  pictureKind: ExtremePictureKind;
  /** Optional picture center when the record itself is a blank close-up. */
  pictureLat?: number;
  pictureLon?: number;
  /** Extra phrases that should open this extreme from search. */
  aliases: readonly string[];
}

export const EXTREME_CATEGORIES: readonly {
  id: ExtremeCategory | "all";
  label: string;
}[] = [
  { id: "all", label: "All" },
  { id: "height", label: "Highest and lowest" },
  { id: "depth", label: "Deep places" },
  { id: "heat", label: "Hottest" },
  { id: "cold", label: "Coldest" },
  { id: "water", label: "Water" },
  { id: "remote", label: "Far away" },
];

export const EARTH_EXTREMES: readonly EarthExtreme[] = [
  {
    id: "everest",
    name: "Mount Everest",
    region: "Nepal and China",
    category: "height",
    badge: "Highest mountain",
    stat: "29,032 ft (8,849 m)",
    story:
      "This is the highest mountain on Earth. The air near the top is so thin that climbers need extra oxygen.",
    lat: 27.9881,
    lon: 86.925,
    distance: 1.28,
    pitch: 30,
    heading: -16,
    pictureHalfDeg: 1.6,
    pictureKind: "photo",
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
    badge: "Deepest ocean",
    stat: "About 36,000 ft (10,935 m) down",
    story:
      "This is the deepest known ocean spot. The pressure would crush a normal submarine.",
    lat: 11.373,
    lon: 142.592,
    distance: 1.62,
    pitch: 18,
    heading: 8,
    pictureHalfDeg: 5.5,
    pictureKind: "photo",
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
    badge: "Hottest place",
    stat: "134°F (56.7°C)",
    story:
      "In 1913 this valley hit 134°F (56.7°C), the hottest air on record. The floor sits below sea level.",
    lat: 36.462,
    lon: -116.867,
    distance: 1.36,
    pitch: 26,
    heading: 12,
    pictureHalfDeg: 1.8,
    pictureKind: "photo",
    aliases: ["hottest place", "hottest recorded place", "death valley"],
  },
  {
    id: "oymyakon",
    name: "Oymyakon",
    region: "Siberia, Russia",
    category: "cold",
    badge: "Coldest town",
    stat: "About -90°F (-67.7°C)",
    story:
      "People live here through winters near -90°F. Breath can freeze, and cars stay running.",
    lat: 63.464,
    lon: 142.786,
    distance: 1.42,
    pitch: 22,
    heading: -10,
    pictureHalfDeg: 2.2,
    pictureKind: "photo",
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
    badge: "Coldest place",
    stat: "-128.6°F (-89.2°C)",
    story:
      "This station sits on the high ice of East Antarctica. In 1983 it recorded the coldest air on record.",
    lat: -78.464,
    lon: 106.837,
    distance: 1.78,
    pitch: 16,
    heading: 20,
    pictureHalfDeg: 6,
    pictureKind: "photo",
    pictureLat: -64,
    pictureLon: 106.8,
    aliases: ["coldest spot", "coldest place", "vostok", "vostok station"],
  },
  {
    id: "mawsynram",
    name: "Mawsynram",
    region: "Meghalaya, India",
    category: "water",
    badge: "Wettest place",
    stat: "About 467 in (11,872 mm) of rain a year",
    story:
      "Monsoon clouds hit these hills and drop a huge amount of rain. It is often called the wettest town.",
    lat: 25.297,
    lon: 91.583,
    distance: 1.32,
    pitch: 24,
    heading: 6,
    pictureHalfDeg: 1.6,
    pictureKind: "photo",
    aliases: ["wettest place", "most rain", "mawsynram"],
  },
  {
    id: "atacama",
    name: "Atacama Desert",
    region: "Chile",
    category: "water",
    badge: "Driest desert",
    stat: "Some spots have gone years with no rain",
    story:
      "This is the driest hot desert on Earth. Some parts look so much like Mars that robots train here.",
    lat: -24.5,
    lon: -69.25,
    distance: 1.58,
    pitch: 22,
    heading: -14,
    pictureHalfDeg: 3,
    pictureKind: "photo",
    aliases: ["driest desert", "driest place", "atacama", "atacama desert"],
  },
  {
    id: "point-nemo",
    name: "Point Nemo",
    region: "South Pacific Ocean",
    category: "remote",
    badge: "Farthest from land",
    stat: "1,670 miles (2,688 km) from land",
    story:
      "No other ocean spot is farther from land. The nearest people are often astronauts overhead.",
    lat: -48.876,
    lon: -123.393,
    distance: 2.05,
    pitch: 8,
    heading: 0,
    pictureHalfDeg: 20,
    pictureKind: "photo",
    pictureLat: -44,
    pictureLon: -98,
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
    badge: "Most remote island",
    stat: "1,510 miles (2,430 km) from the nearest continent",
    story:
      "A few hundred people live on this volcanic island. There is no airport, only a long ship ride.",
    lat: -37.068,
    lon: -12.311,
    distance: 1.46,
    pitch: 26,
    heading: 18,
    pictureHalfDeg: 0.32,
    pictureKind: "photo",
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
    badge: "Tallest waterfall",
    stat: "3,212 ft (979 m)",
    story:
      "Water drops off a flat mountain and falls so far that much of it turns to mist before it reaches the jungle.",
    lat: 5.9701,
    lon: -62.5362,
    distance: 1.26,
    pitch: 32,
    heading: 14,
    pictureHalfDeg: 0.55,
    pictureKind: "relief",
    aliases: ["tallest waterfall", "highest waterfall", "angel falls"],
  },
  {
    id: "dead-sea",
    name: "Dead Sea",
    region: "Israel, Jordan, and the West Bank",
    category: "height",
    badge: "Lowest land",
    stat: "About 1,410 ft (430 m) below sea level",
    story:
      "This salty shore is the lowest dry land on Earth. People float here with almost no effort.",
    lat: 31.5,
    lon: 35.5,
    distance: 1.34,
    pitch: 24,
    heading: -8,
    pictureHalfDeg: 1.4,
    pictureKind: "photo",
    aliases: ["lowest land", "lowest land point", "dead sea", "lowest point"],
  },
  {
    id: "nile",
    name: "Nile River mouth",
    region: "Egypt",
    category: "water",
    badge: "Longest river",
    stat: "About 4,130 miles (6,650 km)",
    story:
      "The Nile is usually named the longest river. It ends in a wide green delta on the Mediterranean.",
    lat: 31.45,
    lon: 30.37,
    distance: 1.4,
    pitch: 20,
    heading: 4,
    pictureHalfDeg: 2.2,
    pictureKind: "photo",
    aliases: ["longest river", "longest river mouth", "nile", "nile delta"],
  },
  {
    id: "grand-canyon",
    name: "Grand Canyon",
    region: "Arizona, United States",
    category: "depth",
    badge: "Huge canyon",
    stat: "277 miles (446 km) long",
    story:
      "The Colorado River cut this huge canyon through rock. From the rim you can see a mile down.",
    lat: 36.1069,
    lon: -112.1129,
    distance: 1.38,
    pitch: 30,
    heading: -25,
    pictureHalfDeg: 1.8,
    pictureKind: "photo",
    aliases: [
      "largest canyon",
      "grand canyon",
      "biggest canyon",
      "huge canyon",
    ],
  },
  {
    id: "commonwealth-bay",
    name: "Commonwealth Bay",
    region: "Antarctica",
    category: "cold",
    badge: "Windiest coast",
    stat: "Gusts over 150 mph (240 km/h)",
    story:
      "Cold air races off the ice sheet down to this coast. It is often called the windiest place on Earth.",
    lat: -66.9,
    lon: 142.67,
    distance: 1.72,
    pitch: 18,
    heading: 10,
    pictureHalfDeg: 5,
    pictureKind: "photo",
    pictureLat: -65,
    pictureLon: 142.67,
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
    badge: "Deepest lake",
    stat: "5,387 ft (1,642 m) deep",
    story:
      "This is the deepest lake, and it holds more fresh water than any other. Winter ice can be very clear.",
    lat: 53.5,
    lon: 108.0,
    distance: 1.44,
    pitch: 22,
    heading: 12,
    pictureHalfDeg: 3.5,
    pictureKind: "photo",
    aliases: ["deepest lake", "lake baikal", "baikal"],
  },
  {
    id: "inga-falls",
    name: "Inga Falls",
    region: "DR Congo",
    category: "water",
    badge: "Most water",
    stat: "About 910,000 cubic feet (25,800 cubic meters) a second",
    story:
      "The Congo River drops through a long run of rapids here. Even with some water sent to the dams, more water passes than at any other waterfall.",
    lat: -5.52,
    lon: 13.62,
    distance: 1.34,
    pitch: 26,
    heading: -6,
    pictureHalfDeg: 1.6,
    pictureKind: "relief",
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
