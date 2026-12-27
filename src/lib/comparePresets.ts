import type { LayerId } from "./timeline";

/**
 * One-tap city pairs for the Compare picker. Each pair is a contrast a
 * first visit can see at a glance: rain, greenery, or temperature.
 */
export interface ComparePreset {
  id: string;
  title: string;
  hint: string;
  placeA: string;
  placeB: string;
  layerId: LayerId;
  defaultMonth: number;
  /** Search text stored on the share link. */
  query: string;
}

export const COMPARE_PRESETS: readonly ComparePreset[] = [
  {
    id: "houston-austin",
    title: "Houston vs Austin",
    hint: "Rainfall",
    placeA: "Houston",
    placeB: "Austin",
    layerId: "precip",
    defaultMonth: 9,
    query: "Houston vs Austin rainfall",
  },
  {
    id: "phoenix-seattle",
    title: "Phoenix vs Seattle",
    hint: "Rain and greenery",
    placeA: "Phoenix",
    placeB: "Seattle",
    layerId: "ndvi",
    defaultMonth: 8,
    query: "Phoenix vs Seattle greenery",
  },
  {
    id: "london-tokyo",
    title: "London vs Tokyo",
    hint: "Temperature and rain",
    placeA: "London",
    placeB: "Tokyo",
    layerId: "lst",
    defaultMonth: 7,
    query: "London vs Tokyo temperature",
  },
  {
    id: "miami-reykjavik",
    title: "Miami vs Reykjavik",
    hint: "Temperature contrast",
    placeA: "Miami",
    placeB: "Reykjavik",
    layerId: "lst",
    defaultMonth: 7,
    query: "Miami vs Reykjavik temperature",
  },
];

export function comparePresetById(id: string): ComparePreset | undefined {
  return COMPARE_PRESETS.find((preset) => preset.id === id);
}

export function comparePresetProblems(preset: ComparePreset): string[] {
  const problems: string[] = [];
  if (!preset.id.trim()) problems.push("missing id");
  if (!preset.title.includes(" vs ")) problems.push("title is not a pair");
  if (preset.placeA.trim().length < 2 || preset.placeB.trim().length < 2) {
    problems.push("place name is too short");
  }
  if (preset.placeA.toLowerCase() === preset.placeB.toLowerCase()) {
    problems.push("both sides are the same place");
  }
  if (!preset.hint.trim()) problems.push("missing hint");
  if (!preset.query.trim()) problems.push("missing query");
  if (preset.defaultMonth < 1 || preset.defaultMonth > 12) {
    problems.push("default month is outside 1 to 12");
  }
  const copy = `${preset.title} ${preset.hint} ${preset.query}`;
  if (copy.includes("\u2014") || copy.includes("\u2013")) {
    problems.push("copy uses a dash that is not a hyphen");
  }
  return problems;
}
