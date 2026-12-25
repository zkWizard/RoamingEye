/**
 * Everyday words for the Wonders layer. No codes, no office names.
 */

export const WONDER_FILTERS = [
  { id: "all", label: "All" },
  { id: "mountains", label: "Mountains and canyons" },
  { id: "coast", label: "Coast and reefs" },
  { id: "ancient", label: "Ancient sites" },
  { id: "wildlife", label: "Wildlife and forests" },
] as const;

export type WonderFilterId = (typeof WONDER_FILTERS)[number]["id"];

export const WONDER_CATEGORY_LABEL: Record<
  Exclude<WonderFilterId, "all">,
  string
> = {
  mountains: "Mountains and canyons",
  coast: "Coast and reefs",
  ancient: "Ancient sites",
  wildlife: "Wildlife and forests",
};

export const WONDERS_COPY = {
  toggle: "Wonders",
  toggleOn: "Wonders, showing famous places",
  toggleOff: "Wonders, hide famous places",
  panelTitle: "Wonders and landmarks",
  panelHint: "Pick a place to fly there.",
  closePanel: "Hide list",
  bestMonths: "Best months to visit",
  next: "Next wonder",
  share: "Share this spot",
  overTime: "See it over time",
  close: "Close",
  pinHint: "Famous place",
} as const;

export function wonderAnnounce(name: string, region: string): string {
  return `${name}, ${region}`;
}
