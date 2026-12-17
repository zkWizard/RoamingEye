import { formatMovement } from "../../live/cyclones/parse";

/** The sentence a hurricane search should leave on screen. */
export const STORM_SEARCH_NOTE = "Storms on the ocean right now";

export interface NamedPlace {
  name: string;
  lat: number;
  lon: number;
}

export interface StormFacts {
  name: string;
  lat: number;
  lon: number;
  intensityKnots: number | null;
  classification: string;
  movementDirDeg: number | null;
  movementSpeedMph: number | null;
}

export interface StormSearchCopy {
  title: string;
  note: string;
  lines: string[];
}

const MPH_PER_KNOT = 1.15078;
const MILES_PER_KM = 0.621371;

/** "Hurricane, winds about 90 miles an hour" or "Storm, winds about 40...". */
export function stormStrengthLine(
  knots: number | null,
  classification: string
): string {
  const key = classification.trim().toUpperCase();
  const hurricane =
    key === "HU" || key === "TY" || (knots !== null && knots >= 64);
  const kind = hurricane ? "Hurricane" : "Storm";
  if (knots === null || !Number.isFinite(knots)) return kind;
  const mph = Math.round(knots * MPH_PER_KNOT);
  if (mph < 1) return `${kind}, winds under 1 mile an hour`;
  return `${kind}, winds about ${mph} miles an hour`;
}

/** "Heading toward the west, 12 miles an hour". */
export function stormHeadingLine(
  dirDeg: number | null,
  speedMph: number | null
): string {
  const line = formatMovement(dirDeg, speedMph);
  if (line === "Not reported") return "Heading not reported";
  return `Heading ${line.charAt(0).toLowerCase()}${line.slice(1)}`;
}

/** Closest named city, said as the nearest land a person would recognise. */
export function nearestLandLine(
  lat: number,
  lon: number,
  places: readonly NamedPlace[]
): string {
  let best: NamedPlace | null = null;
  let bestKm = Number.POSITIVE_INFINITY;
  for (const place of places) {
    if (!Number.isFinite(place.lat) || !Number.isFinite(place.lon)) continue;
    if (!place.name) continue;
    const km = haversineKm(lat, lon, place.lat, place.lon);
    if (km < bestKm) {
      best = place;
      bestKm = km;
    }
  }
  if (!best) return "Nearest land is not listed";
  const miles = Math.round(bestKm * MILES_PER_KM);
  if (miles < 30) return `Nearest land is ${best.name}`;
  return `Nearest land is near ${best.name}, about ${miles.toLocaleString("en-US")} miles away`;
}

export function stormSearchCopy(
  lead: StormFacts,
  also: readonly string[],
  places: readonly NamedPlace[]
): StormSearchCopy {
  const lines = [
    stormStrengthLine(lead.intensityKnots, lead.classification),
    stormHeadingLine(lead.movementDirDeg, lead.movementSpeedMph),
    nearestLandLine(lead.lat, lead.lon, places),
  ];
  const extras = also.filter((name) => name && name !== lead.name);
  if (extras.length === 1) lines.push(`Also in view: ${extras[0]}.`);
  else if (extras.length > 1) {
    const last = extras[extras.length - 1];
    lines.push(`Also in view: ${extras.slice(0, -1).join(", ")} and ${last}.`);
  }
  return { title: lead.name, note: STORM_SEARCH_NOTE, lines };
}

function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const radius = 6371;
  const p1 = (lat1 * Math.PI) / 180;
  const p2 = (lat2 * Math.PI) / 180;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(p1) * Math.cos(p2) * Math.sin(dLon / 2) ** 2;
  return 2 * radius * Math.asin(Math.min(1, Math.sqrt(h)));
}
