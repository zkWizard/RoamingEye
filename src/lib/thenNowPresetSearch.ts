import type { SearchHit, SearchProvider } from "./search/provider";
import {
  matchThenNowPresets,
  matchesThenNowPickerQuery,
  THEN_NOW_PRESETS,
} from "./thenNowPresets";

function pickerHit(): SearchHit {
  return {
    id: "then-now-picker",
    group: "Then vs Now",
    title: "Then vs Now",
    subtitle: "See how Earth changed, one place at a time",
    score: 1200,
    data: { type: "then-now-picker" },
  };
}

function presetHit(
  id: string,
  title: string,
  story: string,
  score: number
): SearchHit {
  return {
    id: `then-now-preset:${id}`,
    group: "Then vs Now",
    title,
    subtitle: story,
    score,
    data: { type: "then-now-preset", presetId: id },
  };
}

/**
 * Instant Then vs Now rows. The catalog stays in this lazy search module
 * so the first script does not carry the stories.
 */
export function thenNowPresetSearchProvider(): SearchProvider {
  return {
    id: "then-now-presets",
    when: "instant",
    search(query) {
      const hits: SearchHit[] = [];
      if (matchesThenNowPickerQuery(query)) {
        hits.push(pickerHit());
        for (const preset of THEN_NOW_PRESETS) {
          hits.push(presetHit(preset.id, preset.title, preset.story, 900));
        }
        return hits;
      }
      for (const preset of matchThenNowPresets(query)) {
        hits.push(presetHit(preset.id, preset.title, preset.story, 860));
      }
      return hits;
    },
  };
}
