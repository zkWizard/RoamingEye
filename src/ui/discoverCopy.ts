/**
 * Everyday labels for the Discover menu. The top bar stays short, and
 * each experience stays one tap away from this list.
 */

export const DISCOVER_COPY = {
  button: "Discover",
  buttonLabel: "Discover things to try on Earth",
  title: "Discover",
  lead: "The best of Earth, one tap away.",
  close: "Close",
  start: "Start here",
  more: "More to try",
} as const;

export type DiscoverChromeControl =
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

export type DiscoverViewControl =
  "minute" | "nightlights" | "lakes" | "rain" | "snowpack" | "change";

export type DiscoverControl = DiscoverChromeControl | DiscoverViewControl;

export interface DiscoverItem {
  readonly control: DiscoverControl;
  readonly label: string;
  readonly hint: string;
  readonly selector?: string;
  /** Shown on a laptop bar already, so the desk menu can skip it. */
  readonly deskBar?: boolean;
  /** Headline cards a first visit should see first. */
  readonly featured?: boolean;
}

const DISCOVER_JARGON =
  /\b(NDVI|EVI|SWE|IMERG|OPERA|GIBS|AOD|VIIRS|MODIS|USGS|NOAA|Black Marble|precipitation|equivalent|cryosphere|aerosol|reanalysis)\b/i;

export function hasDiscoverDash(text: string): boolean {
  return text.includes("\u2014") || text.includes("\u2013");
}

export function hasDiscoverJargon(text: string): boolean {
  return DISCOVER_JARGON.test(text);
}

/** One sentence: ends with a period and has no earlier sentence break. */
export function isDiscoverSentence(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed.endsWith(".")) return false;
  return !trimmed.slice(0, -1).includes(".");
}

export const DISCOVER_FEATURED: readonly DiscoverItem[] = [
  {
    control: "minute",
    label: "See Earth in one minute",
    hint: "A five-stop trip across night lights, lakes, rain, snow, and forest.",
    featured: true,
  },
  {
    control: "nightlights",
    label: "Night lights",
    hint: "Cities glow after dark across the Nile Delta and Europe.",
    featured: true,
  },
  {
    control: "lakes",
    label: "Lakes and rivers up close",
    hint: "Lake Mead and the Colorado River show as blue water.",
    featured: true,
  },
  {
    control: "rain",
    label: "Rain & snow today",
    hint: "A daily map of where rain and snow fell around the world.",
    featured: true,
  },
  {
    control: "snowpack",
    label: "Mountain snowpack",
    hint: "See how much water the mountain snow holds in the Rockies.",
    featured: true,
  },
  {
    control: "change",
    label: "20 years of change",
    hint: "Watch Lake Mead pull back from its old shore since 2001.",
    featured: true,
  },
  {
    control: "happening",
    label: "Happening now",
    hint: "Live earthquakes, fires, and volcanoes around the world.",
    selector: "#happening-now",
    featured: true,
  },
];

export const DISCOVER_ITEMS: readonly DiscoverItem[] = [
  {
    control: "surprise",
    label: "Surprise me",
    hint: "Fly to a striking Earth view.",
    selector: "#surprise-me",
    deskBar: true,
  },
  {
    control: "tours",
    label: "Tours",
    hint: "Pick a guided trip around Earth.",
    selector: "#tours-open",
    deskBar: true,
  },
  {
    control: "wonders",
    label: "Wonders",
    hint: "See famous places on the globe.",
    selector: "#wonders-toggle",
  },
  {
    control: "lights",
    label: "Northern Lights",
    hint: "Where the aurora is tonight.",
    selector: "#northern-lights-open",
  },
  {
    control: "guess",
    label: "Guess Where",
    hint: "Play a short globe game.",
    selector: "#guess-where",
  },
  {
    control: "daynight",
    label: "Day and night",
    hint: "See where it is day and night right now.",
    selector: "#day-night-toggle",
  },
  {
    control: "countries",
    label: "Countries",
    hint: "Open a country fact card.",
    selector: "#countries-button",
  },
  {
    control: "station",
    label: "Space Station",
    hint: "See the station live.",
    selector: "#iss-live-more",
  },
  {
    control: "extremes",
    label: "Earth's Extremes",
    hint: "See the hottest, coldest, and highest places.",
    selector: "#extremes-link",
  },
  {
    control: "wheretogo",
    label: "Where should I go",
    hint: "Find a place that fits the month.",
    selector: "#where-to-go-link",
  },
  {
    control: "clocks",
    label: "World clocks",
    hint: "See local times and meeting hours.",
    selector: "#world-clocks-link",
  },
];

export function isDiscoverView(
  control: DiscoverControl
): control is DiscoverViewControl {
  return (
    control === "minute" ||
    control === "nightlights" ||
    control === "lakes" ||
    control === "rain" ||
    control === "snowpack" ||
    control === "change"
  );
}

export function discoverSelector(control: DiscoverControl): string {
  const item = [...DISCOVER_FEATURED, ...DISCOVER_ITEMS].find(
    (entry) => entry.control === control
  );
  return item?.selector ?? "";
}

export function discoverItemsFor(phone: boolean): readonly DiscoverItem[] {
  const rest = phone
    ? DISCOVER_ITEMS
    : DISCOVER_ITEMS.filter((item) => !item.deskBar);
  return [...DISCOVER_FEATURED, ...rest];
}
