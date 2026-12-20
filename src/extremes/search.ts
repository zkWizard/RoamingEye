import { fold } from "../lib/search/rank";
import type { SearchHit } from "../lib/search/provider";
import { EARTH_EXTREMES, type EarthExtreme } from "./data";

const GROUP = "Earth's Extremes";
const SHOWCASE_SCORE = 1280;
const EXTREME_SCORE = 1260;

const SHOWCASE_PHRASES = [
  "earth extremes",
  "earths extremes",
  "extremes",
  "world extremes",
  "earth records",
  "world records places",
] as const;

function normalize(query: string): string {
  return fold(query)
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function showcaseHit(): SearchHit {
  return {
    id: "extremes:showcase",
    group: GROUP,
    title: "Earth's Extremes",
    subtitle: "Fly to 16 record-holding places",
    score: SHOWCASE_SCORE,
    data: { type: "extremes" },
  };
}

function extremeHit(extreme: EarthExtreme, score: number): SearchHit {
  return {
    id: `extremes:${extreme.id}`,
    group: GROUP,
    title: extreme.name,
    subtitle: `${extreme.badge}: ${extreme.stat}`,
    score,
    data: { type: "extremes", extremeId: extreme.id },
  };
}

function phraseScore(query: string, phrase: string): number | null {
  if (query === phrase) return EXTREME_SCORE;
  if (phrase.startsWith(query) && query.length >= 3) {
    return EXTREME_SCORE - 80 - (phrase.length - query.length);
  }
  if (query.startsWith(phrase) && phrase.length >= 4) {
    return EXTREME_SCORE - 40;
  }
  if (phrase.includes(query) && query.length >= 4) {
    return EXTREME_SCORE - 160;
  }
  return null;
}

/** True when the query is asking for the showcase itself. */
export function isExtremesShowcaseQuery(query: string): boolean {
  const text = normalize(query);
  if (text.length < 2) return false;
  return SHOWCASE_PHRASES.some(
    (phrase) => text === phrase || phrase.startsWith(text)
  );
}

/**
 * Instant search rows for Earth's Extremes. A showcase query opens the
 * tour. A record phrase such as "hottest place" opens that stop.
 */
export function matchExtremesSearch(query: string): SearchHit[] {
  const text = normalize(query);
  if (text.length < 2) return [];

  const hits: SearchHit[] = [];
  if (isExtremesShowcaseQuery(query) || text === "earth" || text === "earths") {
    if (
      SHOWCASE_PHRASES.some(
        (phrase) =>
          text === phrase ||
          (text.length >= 3 && phrase.startsWith(text)) ||
          text.startsWith(phrase)
      )
    ) {
      hits.push(showcaseHit());
    }
  }

  for (const extreme of EARTH_EXTREMES) {
    let best: number | null = phraseScore(text, normalize(extreme.name));
    for (const alias of extreme.aliases) {
      const score = phraseScore(text, normalize(alias));
      if (score !== null && (best === null || score > best)) best = score;
    }
    const badge = phraseScore(text, normalize(extreme.badge));
    if (badge !== null && (best === null || badge > best)) best = badge;
    if (best === null) continue;
    hits.push(extremeHit(extreme, best));
  }

  return hits.sort((a, b) => b.score - a.score).slice(0, 5);
}

export function extremesSearchProvider() {
  return {
    id: "extremes",
    when: "instant" as const,
    search: (query: string) => matchExtremesSearch(query),
  };
}
