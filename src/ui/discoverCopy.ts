/**
 * Everyday labels for the Discover menu. The top bar stays short, and
 * each experience stays one tap away from this list.
 */

export const DISCOVER_COPY = {
  button: "Discover",
  buttonLabel: "Discover things to try on Earth",
  title: "Discover",
  close: "Close",
} as const;

export type DiscoverControl =
  | "surprise"
  | "happening"
  | "tours"
  | "wonders"
  | "lights"
  | "guess"
  | "daynight"
  | "countries"
  | "station"
  | "extremes"
  | "wheretogo"
  | "clocks";

export interface DiscoverItem {
  readonly control: DiscoverControl;
  readonly label: string;
  readonly hint: string;
  readonly selector: string;
  /** Shown on a laptop bar already, so the desk menu can skip it. */
  readonly deskBar?: boolean;
}

export const DISCOVER_ITEMS: readonly DiscoverItem[] = [
  {
    control: "surprise",
    label: "Surprise me",
    hint: "Fly to a striking Earth view",
    selector: "#surprise-me",
    deskBar: true,
  },
  {
    control: "happening",
    label: "Happening now",
    hint: "Quakes, fires, storms, volcanoes, and the station",
    selector: "#happening-now",
    deskBar: true,
  },
  {
    control: "tours",
    label: "Tours",
    hint: "Take a guided trip",
    selector: "#tours-open",
    deskBar: true,
  },
  {
    control: "wonders",
    label: "Wonders",
    hint: "See famous places on the globe",
    selector: "#wonders-toggle",
  },
  {
    control: "lights",
    label: "Northern Lights",
    hint: "Where the aurora is tonight",
    selector: "#northern-lights-open",
  },
  {
    control: "guess",
    label: "Guess Where",
    hint: "Play a short globe game",
    selector: "#guess-where",
  },
  {
    control: "daynight",
    label: "Day & Night",
    hint: "Watch sunlight move around Earth",
    selector: "#day-night-toggle",
  },
  {
    control: "countries",
    label: "Countries",
    hint: "Open a country fact card",
    selector: "#countries-button",
  },
  {
    control: "station",
    label: "Space Station",
    hint: "See the station live",
    selector: "#iss-live-more",
  },
  {
    control: "extremes",
    label: "Earth's Extremes",
    hint: "Visit record holding places",
    selector: "#extremes-link",
  },
  {
    control: "wheretogo",
    label: "Where should I go",
    hint: "Find a place that fits the month",
    selector: "#where-to-go-link",
  },
  {
    control: "clocks",
    label: "World clocks",
    hint: "See local times and meeting hours",
    selector: "#world-clocks-link",
  },
];

export function discoverSelector(control: DiscoverControl): string {
  const item = DISCOVER_ITEMS.find((entry) => entry.control === control);
  return item?.selector ?? "";
}

export function discoverItemsFor(phone: boolean): readonly DiscoverItem[] {
  if (phone) return DISCOVER_ITEMS;
  return DISCOVER_ITEMS.filter((item) => !item.deskBar);
}
