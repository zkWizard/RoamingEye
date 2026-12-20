import { phenomenonIn } from "./thenNow";

/**
 * Everyday "Paris vs Tokyo" queries. Pattern matching only.
 * A climate word, a year, or a month stays on the older place comparison.
 */

export interface EverydayPlacePair {
  placeA: string;
  placeB: string;
}

const YEAR = String.raw`(?:19|20)\d{2}`;
const MONTH = String.raw`\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b`;
const PLACE_SPLIT_LEAD = /^\s*compare\s+/i;
const PLACE_SPLIT = /\s+(?:vs\.?|versus)\s+/i;
const PLACE_SPLIT_COMPARE = /\s+(?:vs\.?|versus|and|with)\s+/i;
const TRIGGER =
  /^(?:compare(?:\s+(?:places|two places|cities|two cities))?|compare places)$/i;

function collapse(value: string): string {
  return value
    .replace(/[,.;:!?()[\]"]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanName(value: string): string {
  return collapse(value.replace(/^\s*compare\s+/i, ""));
}

/** True when the query is only the Compare places command. */
export function isComparePlacesTrigger(input: string): boolean {
  return TRIGGER.test(collapse(input));
}

/**
 * True when a two-place query is asking about rain, heat, a year, or a month.
 * Those still open the climate card.
 */
export function isClimatePlaceQuery(input: string): boolean {
  const raw = collapse(input);
  if (phenomenonIn(raw)) return true;
  if (new RegExp(String.raw`\b${YEAR}\b`).test(raw)) return true;
  if (new RegExp(MONTH, "i").test(raw)) return true;
  return false;
}

/**
 * Two place names from "Paris vs Tokyo", "compare New York and London",
 * or "Austin versus Miami". Null when the query is a climate comparison,
 * a month swipe, a single place, or the bare Compare places command.
 */
export function parseEverydayPlaces(input: string): EverydayPlacePair | null {
  const raw = collapse(input);
  if (raw.length < 5) return null;
  if (isComparePlacesTrigger(raw)) return null;
  if (isClimatePlaceQuery(raw)) return null;
  const lead = PLACE_SPLIT_LEAD.test(raw);
  const body = raw.replace(PLACE_SPLIT_LEAD, "");
  const parts = body.split(lead ? PLACE_SPLIT_COMPARE : PLACE_SPLIT);
  if (parts.length !== 2) return null;
  const placeA = cleanName(parts[0]);
  const placeB = cleanName(parts[1]);
  if (placeA.length < 2 || placeB.length < 2) return null;
  if (placeA.toLowerCase() === placeB.toLowerCase()) return null;
  if (/^\d+$/.test(placeA) || /^\d+$/.test(placeB)) return null;
  return { placeA, placeB };
}
