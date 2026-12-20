/**
 * Major ocean currents drawn as simple paths a first visit can follow.
 * Warm currents carry tropical water. Cool currents carry polar water.
 * Paths are schematic, not a live forecast.
 */

export type CurrentKind = "warm" | "cool";

export interface OceanCurrent {
  id: string;
  name: string;
  kind: CurrentKind;
  /** Waypoints as latitude, longitude in degrees. */
  path: ReadonlyArray<readonly [number, number]>;
  /** Camera target that frames this current. */
  focus: { lat: number; lon: number; distance: number };
  /** How this current shapes nearby weather, in everyday words. */
  weather: string;
  /** One sea life or sailing fact. */
  fact: string;
}

export const WARM_COLOR = 0xff6a3d;
export const COOL_COLOR = 0x3ec8ff;
export const WARM_GLOW = 0xffb089;
export const COOL_GLOW = 0x9ae7ff;

export const OCEAN_CURRENTS: readonly OceanCurrent[] = [
  {
    id: "gulf-stream",
    name: "Gulf Stream",
    kind: "warm",
    path: [
      [24.5, -80.2],
      [27.2, -79.6],
      [30.4, -79.4],
      [33.6, -76.8],
      [36.2, -74.2],
      [38.4, -69.5],
      [40.2, -63.0],
      [42.0, -55.5],
      [44.5, -48.0],
    ],
    focus: { lat: 35.5, lon: -70.0, distance: 1.55 },
    weather:
      "Carries warm tropical water across the Atlantic, keeping London and Ireland much milder in winter than cities at the same latitude in Canada.",
    fact: "Sailors have ridden this river in the sea for centuries, because a ship heading north can pick up a free push of several miles an hour.",
  },
  {
    id: "kuroshio",
    name: "Kuroshio",
    kind: "warm",
    path: [
      [18.5, 123.5],
      [22.0, 123.8],
      [26.0, 125.5],
      [30.0, 129.5],
      [33.5, 135.5],
      [35.5, 141.0],
      [37.0, 146.5],
      [38.5, 152.0],
    ],
    focus: { lat: 30.0, lon: 134.0, distance: 1.5 },
    weather:
      "Brings warm Pacific water past Japan, so Tokyo winters stay wetter and milder than inland cities farther north.",
    fact: "The name means Black Current, because the deep blue water looks almost black next to the greener coastal sea.",
  },
  {
    id: "agulhas",
    name: "Agulhas",
    kind: "warm",
    path: [
      [-26.0, 35.5],
      [-28.5, 33.8],
      [-31.5, 31.5],
      [-34.0, 27.5],
      [-35.8, 23.0],
      [-37.2, 19.5],
      [-38.5, 16.0],
    ],
    focus: { lat: -30.0, lon: 20.0, distance: 1.85 },
    weather:
      "Sweeps warm Indian Ocean water down the east coast of Africa, feeding humid air and summer storms over southeastern South Africa.",
    fact: "Where this current meets the cold Atlantic, sailors can hit some of the steepest waves on Earth.",
  },
  {
    id: "brazil",
    name: "Brazil Current",
    kind: "warm",
    path: [
      [-8.0, -34.5],
      [-12.5, -36.5],
      [-17.5, -38.0],
      [-22.5, -40.0],
      [-27.5, -45.5],
      [-32.0, -49.5],
      [-36.0, -52.0],
    ],
    focus: { lat: -23.0, lon: -40.5, distance: 1.5 },
    weather:
      "Carries warm water south along Brazil, keeping Rio and nearby coasts warmer and wetter than the dry lands just inland.",
    fact: "Sea turtles ride this current between nesting beaches and feeding grounds far offshore.",
  },
  {
    id: "east-australian",
    name: "East Australian Current",
    kind: "warm",
    path: [
      [-18.0, 147.5],
      [-22.5, 152.0],
      [-27.0, 154.2],
      [-31.5, 153.8],
      [-35.5, 152.0],
      [-39.0, 150.5],
    ],
    focus: { lat: -30.0, lon: 154.0, distance: 1.45 },
    weather:
      "Pushes warm Coral Sea water down Australia's east coast, feeding humid summers from Queensland toward Sydney.",
    fact: "This is the current in the film Finding Nemo, where fish hitch a ride south along the reef.",
  },
  {
    id: "humboldt",
    name: "Humboldt Current",
    kind: "cool",
    path: [
      [-45.0, -75.5],
      [-38.0, -74.5],
      [-30.0, -72.5],
      [-22.0, -71.5],
      [-14.0, -77.5],
      [-6.0, -81.5],
      [0.5, -82.5],
    ],
    focus: { lat: -18.0, lon: -75.0, distance: 1.55 },
    weather:
      "Lifts cold deep water along Chile and Peru, so the nearby desert stays dry while the sea fills with fish.",
    fact: "This cool, rich water supports one of the world's largest fisheries, especially anchovies.",
  },
  {
    id: "california",
    name: "California Current",
    kind: "cool",
    path: [
      [48.0, -126.5],
      [44.0, -125.5],
      [40.0, -125.0],
      [36.0, -123.0],
      [32.5, -119.5],
      [28.0, -116.5],
      [24.0, -113.5],
    ],
    focus: { lat: 36.0, lon: -124.0, distance: 1.5 },
    weather:
      "Brings cool northern water down the US West Coast, feeding summer fog around San Francisco and keeping beaches chilly.",
    fact: "Gray whales follow this coast on their long trip between Arctic feeding grounds and Mexican lagoons.",
  },
  {
    id: "canary",
    name: "Canary Current",
    kind: "cool",
    path: [
      [43.0, -10.0],
      [39.0, -10.5],
      [35.0, -11.5],
      [31.0, -13.5],
      [27.0, -16.0],
      [23.0, -17.5],
      [19.0, -18.0],
    ],
    focus: { lat: 30.0, lon: -14.5, distance: 1.5 },
    weather:
      "Carries cool Atlantic water south past Portugal and Morocco, helping keep the nearby desert coast dry.",
    fact: "Sailors bound for the Americas long used this current, then the trade winds, as a natural route out of Europe.",
  },
  {
    id: "benguela",
    name: "Benguela Current",
    kind: "cool",
    path: [
      [-34.5, 18.0],
      [-31.0, 16.5],
      [-27.0, 14.5],
      [-22.5, 13.0],
      [-18.0, 11.5],
      [-13.5, 12.0],
    ],
    focus: { lat: -23.0, lon: 13.0, distance: 1.45 },
    weather:
      "Pulls cold water up along Namibia and Angola, so the Namib Desert stays dry even though it sits beside the ocean.",
    fact: "Cape fur seals hunt in this cool, food-rich water along the southwest African coast.",
  },
  {
    id: "labrador",
    name: "Labrador Current",
    kind: "cool",
    path: [
      [62.0, -62.0],
      [58.5, -60.0],
      [55.0, -56.5],
      [52.0, -53.5],
      [48.5, -51.0],
      [45.5, -49.5],
      [43.0, -50.0],
    ],
    focus: { lat: 52.0, lon: -54.0, distance: 1.5 },
    weather:
      "Brings icy Arctic water south past Labrador and Newfoundland, keeping summers cool and carrying sea ice and fog.",
    fact: "Icebergs from Greenland often drift with this current, which is why ships watch it so carefully.",
  },
  {
    id: "oyashio",
    name: "Oyashio",
    kind: "cool",
    path: [
      [52.0, 158.0],
      [48.5, 155.0],
      [45.5, 150.5],
      [43.0, 146.5],
      [41.0, 143.5],
      [39.5, 142.5],
    ],
    focus: { lat: 45.0, lon: 150.0, distance: 1.45 },
    weather:
      "Carries cold water south from the Arctic toward northern Japan, feeding fog and cool summers around Hokkaido.",
    fact: "Where this cold current meets the warm Kuroshio, the mixed water becomes a rich fishing ground.",
  },
  {
    id: "acc",
    name: "Antarctic Circumpolar Current",
    kind: "cool",
    path: [
      [-56.0, -170.0],
      [-58.0, -120.0],
      [-57.0, -70.0],
      [-55.0, -20.0],
      [-52.0, 20.0],
      [-50.0, 70.0],
      [-52.0, 120.0],
      [-55.0, 170.0],
      [-56.0, -170.0],
    ],
    focus: { lat: -56.0, lon: 20.0, distance: 2.05 },
    weather:
      "Circles Antarctica without a land barrier, keeping the far south cold and steering storms around the Southern Ocean.",
    fact: "This is the largest ocean current on Earth, and it links the Atlantic, Pacific, and Indian Oceans.",
  },
];

export function currentById(id: string): OceanCurrent | undefined {
  return OCEAN_CURRENTS.find((current) => current.id === id);
}

export function currentColor(kind: CurrentKind): number {
  return kind === "warm" ? WARM_COLOR : COOL_COLOR;
}

export function currentGlow(kind: CurrentKind): number {
  return kind === "warm" ? WARM_GLOW : COOL_GLOW;
}

/** Everyday badge text for a current. */
export function currentKindLabel(kind: CurrentKind): "Warm" | "Cool" {
  return kind === "warm" ? "Warm" : "Cool";
}
