/**
 * Everyday tour copy rules. Node tests can check titles, stories, and
 * the crisp stop counter without opening a globe.
 */

const JARGON =
  /\b(NDVI|EVI|SWE|IMERG|OPERA|GIBS|AOD|VIIRS|MODIS|Black Marble|WGS84|LST)\b/i;

export function hasTourDash(text: string): boolean {
  return text.includes("\u2014") || text.includes("\u2013");
}

export function hasTourJargon(text: string): boolean {
  return JARGON.test(text);
}

/** One sentence: ends with a period and has no earlier sentence break. */
export function isOneSentence(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed.endsWith(".")) return false;
  return !trimmed.slice(0, -1).includes(".");
}

export function stopCountLabel(count: number): string {
  return `${count} stops`;
}
