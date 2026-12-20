/**
 * Plain questions that mean "measure these two places".
 * Pattern matching only. Geocoding happens when the row is chosen.
 */

export interface MeasureQuery {
  from: string;
  to: string;
}

const PATTERNS: readonly RegExp[] = [
  /^(?:what(?:'s| is) the )?distance (?:from|between) (.+?) (?:to|and) (.+)$/i,
  /^how far(?: is it)? from (.+?) to (.+)$/i,
  /^how far(?: away)? is (.+?) from (.+)$/i,
  /^(?:flight time|flying time) from (.+?) to (.+)$/i,
  /^how long(?: does it take)? to fly from (.+?) to (.+)$/i,
  /^how long is the flight from (.+?) to (.+)$/i,
];

function cleanPlace(value: string): string {
  return value
    .replace(/[?!.]+$/g, "")
    .replace(/^(?:the|a|an)\s+/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Two place names from a distance or flight-time question, or null. */
export function parseMeasureQuery(input: string): MeasureQuery | null {
  const raw = input.replace(/\s+/g, " ").trim();
  if (raw.length < 8) return null;
  for (const pattern of PATTERNS) {
    const match = pattern.exec(raw);
    if (!match) continue;
    const from = cleanPlace(match[1] ?? "");
    const to = cleanPlace(match[2] ?? "");
    if (from.length < 2 || to.length < 2) return null;
    if (from.toLowerCase() === to.toLowerCase()) return null;
    return { from, to };
  }
  return null;
}

/** Search row copy for a parsed measure question. */
export function describeMeasureQuery(query: MeasureQuery): {
  title: string;
  subtitle: string;
} {
  return {
    title: `${query.from} to ${query.to}`,
    subtitle: "Measure distance and flight time",
  };
}
