import { resolveCompareMonths } from "./thenNow";
import {
  LAYERS,
  monthRangeForLayer,
  nearestMonthIndex,
  type LayerId,
  type YearMonth,
} from "./timeline";
import { matchScore } from "./search/rank";

/**
 * Curated Then vs Now views. Each one is a real change a visitor can see
 * by dragging the Compare slider. Coordinates are WGS84. Distance is the
 * geocentric camera radius flyTo uses. Months are pinned to the compiled
 * layer record so a cold boot can open them without a freshness probe.
 */
export interface ThenNowPreset {
  id: string;
  title: string;
  place: string;
  lat: number;
  lon: number;
  distance: number;
  layerId: LayerId;
  earlier: YearMonth;
  later: YearMonth;
  /** One everyday sentence for the story banner. */
  story: string;
  aliases: readonly string[];
  /** Short chip label. Falls back to the title. */
  chip?: string;
  /** Year pair or short hint under the chip. */
  hint?: string;
  /** Divider position so the line sits across the change. */
  split?: number;
}

export const THEN_NOW_PICKER_PHRASES = [
  "then vs now",
  "then versus now",
  "then and now",
  "compare over time",
  "see how earth changed",
  "how earth changed",
  "how the earth changed",
  "earth changed over time",
] as const;

export const THEN_NOW_PRESETS: readonly ThenNowPreset[] = [
  {
    id: "las-vegas",
    title: "Las Vegas desert boom",
    place: "Las Vegas",
    lat: 36.17,
    lon: -115.14,
    distance: 1.38,
    layerId: "landcover",
    earlier: { year: 2001, month: 1 },
    later: { year: 2024, month: 1 },
    story:
      "Drag the slider to see Las Vegas grow into the Mojave Desert from 2001 to 2024.",
    aliases: ["las vegas", "vegas sprawl", "mojave city"],
  },
  {
    id: "dubai",
    title: "Dubai coastal islands",
    place: "Dubai",
    lat: 25.12,
    lon: 55.14,
    distance: 1.08,
    layerId: "landcover",
    earlier: { year: 2001, month: 1 },
    later: { year: 2024, month: 1 },
    story:
      "Drag the slider to see Dubai add islands and fill the coast from 2001 to 2024.",
    aliases: ["dubai", "palm islands", "dubai coast"],
  },
  {
    id: "aral-sea",
    title: "Aral Sea shrinking",
    place: "Aral Sea",
    lat: 45.0,
    lon: 59.6,
    distance: 1.62,
    layerId: "landcover",
    earlier: { year: 2001, month: 1 },
    later: { year: 2024, month: 1 },
    story:
      "Drag the slider to see the Aral Sea shrink and leave dry lake bed from 2001 to 2024.",
    aliases: ["aral sea", "aral", "shrinking sea"],
  },
  {
    id: "amazon",
    title: "Amazon rainforest frontier",
    place: "Amazon",
    lat: -10.2,
    lon: -55.4,
    distance: 1.72,
    layerId: "ndvi",
    earlier: { year: 2000, month: 7 },
    later: { year: 2026, month: 7 },
    story: "The Amazon forest edge thinned from July 2000 to July 2026.",
    aliases: ["amazon", "rainforest", "amazon frontier"],
    chip: "Amazon forest",
    hint: "2000 vs 2026",
    split: 0.5,
  },
  {
    id: "lake-mead",
    title: "Lake Mead water drop",
    place: "Lake Mead",
    lat: 36.15,
    lon: -114.4,
    distance: 1.028,
    layerId: "landcover",
    earlier: { year: 2001, month: 1 },
    later: { year: 2024, month: 1 },
    story: "Lake Mead pulled back from its old shore from 2001 to 2024.",
    aliases: ["lake mead", "mead", "hoover reservoir"],
    chip: "Lake Mead",
    hint: "2001 vs 2024",
    split: 0.5,
  },
  {
    id: "las-vegas-lights",
    title: "Las Vegas city lights",
    place: "Las Vegas",
    lat: 36.17,
    lon: -115.14,
    distance: 1.045,
    layerId: "nightlights",
    earlier: { year: 2012, month: 1 },
    later: { year: 2016, month: 1 },
    story:
      "Las Vegas city lights spread farther into the desert from 2012 to 2016.",
    aliases: ["las vegas lights", "vegas lights", "vegas at night"],
    chip: "Las Vegas lights",
    hint: "2012 vs 2016",
    split: 0.5,
  },
  {
    id: "rockies-snow",
    title: "Rockies snowpack",
    place: "Rockies",
    lat: 44.5,
    lon: -110.5,
    distance: 1.62,
    layerId: "snow",
    earlier: { year: 2015, month: 1 },
    later: { year: 2023, month: 1 },
    story:
      "Rockies snow jumped from the dry January 2015 to the deep January 2023.",
    aliases: ["rockies", "rockies snow", "rockies snowpack"],
    chip: "Rockies snow",
    hint: "2015 vs 2023",
    split: 0.5,
  },
  {
    id: "greenland",
    title: "Greenland glacier retreat",
    place: "Greenland",
    lat: 69.2,
    lon: -49.8,
    distance: 1.68,
    layerId: "snow",
    earlier: { year: 2000, month: 9 },
    later: { year: 2025, month: 9 },
    story:
      "Drag the slider to see Greenland snow and ice pull back from September 2000 to September 2025.",
    aliases: ["greenland", "glacier", "greenland ice"],
  },
  {
    id: "sahara",
    title: "Sahara dust and greening",
    place: "Sahel",
    lat: 15.4,
    lon: 2.1,
    distance: 1.88,
    layerId: "ndvi",
    earlier: { year: 2000, month: 8 },
    later: { year: 2025, month: 8 },
    story:
      "Drag the slider to see the dry Sahel south of the Sahara green up from August 2000 to August 2025.",
    aliases: ["sahara", "sahel", "sahara greening"],
  },
  {
    id: "shanghai",
    title: "Shanghai growth",
    place: "Shanghai",
    lat: 31.23,
    lon: 121.47,
    distance: 1.34,
    layerId: "landcover",
    earlier: { year: 2001, month: 1 },
    later: { year: 2024, month: 1 },
    story:
      "Drag the slider to see Shanghai spread across fields and river banks from 2001 to 2024.",
    aliases: ["shanghai", "yangtze city"],
  },
  {
    id: "pearl-river",
    title: "Pearl River Delta growth",
    place: "Pearl River Delta",
    lat: 22.7,
    lon: 113.6,
    distance: 1.42,
    layerId: "landcover",
    earlier: { year: 2001, month: 1 },
    later: { year: 2024, month: 1 },
    story:
      "Drag the slider to see the Pearl River Delta fill with cities from 2001 to 2024.",
    aliases: ["pearl river", "pearl river delta", "guangzhou shenzhen"],
  },
  {
    id: "sierra-snow",
    title: "California Sierra snowpack",
    place: "Sierra Nevada",
    lat: 37.4,
    lon: -119.0,
    distance: 1.52,
    layerId: "snow",
    earlier: { year: 2015, month: 1 },
    later: { year: 2023, month: 1 },
    story:
      "Drag the slider to see Sierra snow jump from the dry January 2015 to the deep January 2023.",
    aliases: ["sierra", "sierra nevada", "california snow", "snowpack"],
  },
  {
    id: "lake-chad",
    title: "Lake Chad change",
    place: "Lake Chad",
    lat: 13.2,
    lon: 14.0,
    distance: 1.48,
    layerId: "ndvi",
    earlier: { year: 2000, month: 8 },
    later: { year: 2025, month: 8 },
    story:
      "Drag the slider to see Lake Chad and the green land around it change from August 2000 to August 2025.",
    aliases: ["lake chad", "chad"],
  },
  {
    id: "kuwait-city",
    title: "Kuwait coast growth",
    place: "Kuwait City",
    lat: 29.37,
    lon: 47.98,
    distance: 1.34,
    layerId: "landcover",
    earlier: { year: 2001, month: 1 },
    later: { year: 2024, month: 1 },
    story:
      "Drag the slider to see Kuwait City spread along the gulf coast from 2001 to 2024.",
    aliases: ["kuwait", "kuwait city"],
  },
];

const BY_ID = new Map(THEN_NOW_PRESETS.map((preset) => [preset.id, preset]));

/** Four one-tap places a first visit can see at a glance. */
export const THEN_NOW_FEATURED_IDS = [
  "lake-mead",
  "las-vegas-lights",
  "amazon",
  "rockies-snow",
] as const;

export const THIS_SPOT_STORY =
  "Drag the line to compare this view with an earlier month.";

export function thenNowPresetById(id: string): ThenNowPreset | undefined {
  return BY_ID.get(id);
}

export function thenNowFeaturedPresets(): ThenNowPreset[] {
  return THEN_NOW_FEATURED_IDS.map((id) => {
    const preset = BY_ID.get(id);
    if (!preset) throw new Error(`missing featured Then vs Now preset ${id}`);
    return preset;
  });
}

export function thenNowChipLabel(preset: ThenNowPreset): string {
  return preset.chip?.trim() || preset.title;
}

export function thenNowChipHint(preset: ThenNowPreset): string {
  if (preset.hint?.trim()) return preset.hint;
  return `${preset.earlier.year} vs ${preset.later.year}`;
}

function foldQuery(query: string): string {
  return query
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

/** True when the typed words ask for the curated Then vs Now list. */
export function matchesThenNowPickerQuery(query: string): boolean {
  const folded = foldQuery(query);
  if (folded.length < 4) return false;
  return THEN_NOW_PICKER_PHRASES.some(
    (phrase) => folded === phrase || folded.includes(phrase)
  );
}

/** Presets whose title or alias matches the query. */
export function matchThenNowPresets(query: string): ThenNowPreset[] {
  const folded = foldQuery(query);
  if (folded.length < 3) return [];
  const hits: { preset: ThenNowPreset; score: number }[] = [];
  for (const preset of THEN_NOW_PRESETS) {
    let score = matchScore(query, preset.title) ?? 0;
    for (const alias of preset.aliases) {
      const aliasScore = matchScore(query, alias);
      if (aliasScore !== null) score = Math.max(score, aliasScore);
    }
    if (score > 0) hits.push({ preset, score });
  }
  return hits
    .sort(
      (a, b) =>
        b.score - a.score || a.preset.title.localeCompare(b.preset.title)
    )
    .map((hit) => hit.preset);
}

/** Next featured chip. Wraps from the last featured place to the first. */
export function nextThenNowPreset(id: string): ThenNowPreset {
  const featured = thenNowFeaturedPresets();
  const index = featured.findIndex((preset) => preset.id === id);
  const next = index < 0 ? 0 : (index + 1) % featured.length;
  return featured[next];
}

function monthInRecord(layerId: LayerId, month: YearMonth): boolean {
  return monthRangeForLayer(LAYERS[layerId]).some(
    (entry) => entry.year === month.year && entry.month === month.month
  );
}

/** Problems that would keep a preset from opening. Empty means it is valid. */
export function thenNowPresetProblems(preset: ThenNowPreset): string[] {
  const problems: string[] = [];
  if (!preset.id.trim()) problems.push("missing id");
  if (!preset.title.trim()) problems.push("missing title");
  if (!preset.story.trim()) problems.push("missing story");
  const copy = `${preset.title} ${preset.story} ${preset.chip ?? ""} ${preset.hint ?? ""}`;
  if (copy.includes("\u2014") || copy.includes("\u2013")) {
    problems.push("em dash in copy");
  }
  if (preset.split != null && (preset.split < 0.08 || preset.split > 0.92)) {
    problems.push("split is outside the divider range");
  }
  if (!Number.isFinite(preset.lat) || Math.abs(preset.lat) > 90) {
    problems.push("latitude out of range");
  }
  if (!Number.isFinite(preset.lon) || Math.abs(preset.lon) > 180) {
    problems.push("longitude out of range");
  }
  if (!Number.isFinite(preset.distance) || preset.distance <= 1.02) {
    problems.push("camera too close");
  }
  if (preset.distance > 3.2) problems.push("camera too far");
  if (!Object.hasOwn(LAYERS, preset.layerId)) {
    problems.push("unknown layer");
    return problems;
  }
  const layer = LAYERS[preset.layerId];
  if (layer.static) problems.push("static layer cannot compare months");
  if (!monthInRecord(preset.layerId, preset.earlier)) {
    problems.push("earlier month is outside the layer record");
  }
  if (!monthInRecord(preset.layerId, preset.later)) {
    problems.push("later month is outside the layer record");
  }
  const pair = resolveCompareMonths(monthRangeForLayer(layer), {
    place: preset.place,
    layer: preset.layerId,
    earlier: preset.earlier,
    later: { year: preset.later.year, month: preset.later.month },
  });
  if (!pair) problems.push("months cannot be pinned for compare");
  if (
    preset.earlier.year > preset.later.year ||
    (preset.earlier.year === preset.later.year &&
      preset.earlier.month >= preset.later.month)
  ) {
    problems.push("then month is not before now");
  }
  return problems;
}

export interface ThenNowPresetHost {
  announce(message: string): void;
  months(): readonly YearMonth[];
  prepareLayer(id: LayerId): void;
  seek(index: number): void;
  fly(lat: number, lon: number, distance: number): void;
  endFlight(): void;
  clearHighlight(): void;
  hideStudy(): void;
  enableMonthCompare(earlier: YearMonth): void;
  clearSharedSearch(): void;
  scheduleHashSync(): void;
  /** Close of a Then vs Now story puts the newest month back. */
  leavePreset?(): void;
  /** Park the swipe line across the change. */
  setSplit?(fraction: number): void;
  /** Compare the month already on screen with an earlier month. */
  compareThisSpot?(): boolean;
}

/** Fly, switch layer, and pin Then vs Now. Does not geocode. */
export function applyThenNowPreset(
  preset: ThenNowPreset,
  host: ThenNowPresetHost
): boolean {
  if (thenNowPresetProblems(preset).length > 0) return false;
  host.clearSharedSearch();
  host.prepareLayer(preset.layerId);
  host.hideStudy();
  host.clearHighlight();
  host.endFlight();
  host.fly(preset.lat, preset.lon, preset.distance);
  const pair = resolveCompareMonths([...host.months()], {
    place: preset.place,
    layer: preset.layerId,
    earlier: preset.earlier,
    later: { year: preset.later.year, month: preset.later.month },
  });
  if (!pair) {
    host.announce("Those months aren't in this layer's record.");
    host.scheduleHashSync();
    return false;
  }
  host.seek(nearestMonthIndex([...host.months()], pair.later));
  host.setSplit?.(preset.split ?? 0.5);
  host.enableMonthCompare(pair.earlier);
  host.scheduleHashSync();
  host.announce(preset.story);
  return true;
}
