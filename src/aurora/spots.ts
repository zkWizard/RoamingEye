/**
 * Famous places people travel to for the northern and southern lights.
 */

export interface ViewingSpot {
  id: string;
  name: string;
  region: string;
  lat: number;
  lon: number;
  hemisphere: "north" | "south";
}

export const VIEWING_SPOTS: readonly ViewingSpot[] = [
  {
    id: "tromso",
    name: "Tromso",
    region: "Norway",
    lat: 69.6492,
    lon: 18.9553,
    hemisphere: "north",
  },
  {
    id: "reykjavik",
    name: "Reykjavik",
    region: "Iceland",
    lat: 64.1466,
    lon: -21.9426,
    hemisphere: "north",
  },
  {
    id: "fairbanks",
    name: "Fairbanks",
    region: "Alaska",
    lat: 64.8378,
    lon: -147.7164,
    hemisphere: "north",
  },
  {
    id: "yellowknife",
    name: "Yellowknife",
    region: "Canada",
    lat: 62.454,
    lon: -114.3718,
    hemisphere: "north",
  },
  {
    id: "rovaniemi",
    name: "Rovaniemi",
    region: "Finland",
    lat: 66.5039,
    lon: 25.7294,
    hemisphere: "north",
  },
  {
    id: "abisko",
    name: "Abisko",
    region: "Sweden",
    lat: 68.3495,
    lon: 18.8312,
    hemisphere: "north",
  },
  {
    id: "queenstown",
    name: "Queenstown",
    region: "New Zealand",
    lat: -45.0312,
    lon: 168.6626,
    hemisphere: "south",
  },
  {
    id: "hobart",
    name: "Hobart",
    region: "Australia",
    lat: -42.8821,
    lon: 147.3272,
    hemisphere: "south",
  },
];
