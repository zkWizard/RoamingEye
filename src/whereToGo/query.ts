/**
 * Tiny search matcher for the Where should I go finder.
 * It does not load the destination catalog.
 */

import { MONTH_NAMES, MONTH_SHORT, type MoodId } from "./moods";

export interface WhereToGoQuery {
  month?: number;
  mood?: MoodId;
}

const OPEN_PHRASES = [
  "where should i go",
  "where should we go",
  "where to go",
  "best weather now",
  "best weather",
  "sunny destinations",
  "warm places",
  "mild places",
  "snowy places",
  "snowy destinations",
  "dry places",
  "cool escape",
  "cool places",
  "pleasant places",
] as const;

const MONTH_INDEX = new Map<string, number>();
for (let i = 0; i < 12; i++) {
  MONTH_INDEX.set(MONTH_NAMES[i].toLowerCase(), i + 1);
  MONTH_INDEX.set(MONTH_SHORT[i].toLowerCase(), i + 1);
}

export function normalizeWhereQuery(query: string): string {
  return query
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function monthFromText(text: string): number | undefined {
  const words = text.split(" ");
  for (const word of words) {
    const month = MONTH_INDEX.get(word);
    if (month) return month;
  }
  return undefined;
}

function moodFromText(text: string): MoodId | undefined {
  if (/\b(snowy|snow|cozy)\b/.test(text)) return "snow";
  if (/\b(cool escape|cool places|cooler)\b/.test(text)) return "cool";
  if (/\b(dry|clear)\b/.test(text) && !/\bsunny\b/.test(text)) return "dry";
  if (/\b(mild|pleasant)\b/.test(text)) return "mild";
  if (/\b(warm|sunny|hot)\b/.test(text)) return "warm";
  return undefined;
}

function looksLikeFinder(text: string): boolean {
  if (text.length < 6) return false;
  for (const phrase of OPEN_PHRASES) {
    if (text === phrase || text.startsWith(`${phrase} `)) return true;
    if (phrase.startsWith(text) && text.length >= 8) return true;
  }
  if (
    /^(warm|mild|snowy|dry|cool|sunny|pleasant) (places|destinations|spots)\b/.test(
      text
    )
  ) {
    return true;
  }
  if (/^best weather\b/.test(text)) return true;
  if (/^where (should|to) /.test(text) && /\b(go|travel|visit)\b/.test(text)) {
    return true;
  }
  return false;
}

/** Parse a plain search into finder options, or null when it is something else. */
export function parseWhereToGoQuery(query: string): WhereToGoQuery | null {
  const text = normalizeWhereQuery(query);
  if (!looksLikeFinder(text)) return null;
  const month = monthFromText(text);
  const mood = moodFromText(text);
  return {
    ...(month ? { month } : {}),
    ...(mood ? { mood } : {}),
  };
}

export function whereToGoSubtitle(parsed: WhereToGoQuery): string {
  const monthName = parsed.month ? MONTH_NAMES[parsed.month - 1] : "this month";
  if (parsed.mood === "warm") return `Warm places in ${monthName}`;
  if (parsed.mood === "mild") return `Mild places in ${monthName}`;
  if (parsed.mood === "snow") return `Snowy places in ${monthName}`;
  if (parsed.mood === "dry") return `Dry places in ${monthName}`;
  if (parsed.mood === "cool") return `Cool places in ${monthName}`;
  return `Good places to visit in ${monthName}`;
}
