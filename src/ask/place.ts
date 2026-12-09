import { countryWords, issSentence, sourceAge } from "./facts";
import { oceanAt, seaAt } from "./ocean";

/**
 * Where the space station is, from one ground position.
 * Land uses the country index. A miss inside a narrow sea is that sea,
 * not the ocean the coarse boxes would name. A miss within a short
 * distance of land is that coast. Open water is one of the five oceans.
 */

const COAST_STEPS_KM = [15, 30, 40] as const;

export interface StationFix {
  lat: number;
  lon: number;
  /** Epoch milliseconds of this ground position. The marker uses the same one. */
  at: number;
}

export function placeOver(
  lat: number,
  lon: number,
  countryAt: (lat: number, lon: number) => string | null
): string {
  const here = countryAt(lat, lon);
  if (here) return countryWords(here);
  const sea = seaAt(lat, lon);
  if (sea) return sea;
  const coast = nearestCountry(lat, lon, countryAt);
  if (coast) return `the coast of ${countryWords(coast)}`;
  return oceanAt(lat, lon);
}

/** The sentence and the source line for one fix. Both read that fix alone. */
export function issPlaceAnswer(
  fix: StationFix,
  now: number,
  countryAt: (lat: number, lon: number) => string | null
): { text: string; source: string } {
  return {
    text: issSentence(placeOver(fix.lat, fix.lon, countryAt)),
    source: sourceAge("CelesTrak", now, fix.at),
  };
}

/**
 * The next card for a station that is still being followed.
 * Null when this fix is the place already on the card, so a move
 * inside one ocean does not rewrite the sentence.
 */
export function issFollowUpdate(
  spoken: string | null,
  fix: StationFix,
  now: number,
  countryAt: (lat: number, lon: number) => string | null
): { text: string; source: string; place: string } | null {
  const place = placeOver(fix.lat, fix.lon, countryAt);
  if (place === spoken) return null;
  const answer = issPlaceAnswer(fix, now, countryAt);
  return { text: answer.text, source: answer.source, place };
}

function nearestCountry(
  lat: number,
  lon: number,
  countryAt: (lat: number, lon: number) => string | null
): string | null {
  for (const km of COAST_STEPS_KM) {
    for (let step = 0; step < 8; step += 1) {
      const angle = (step / 8) * Math.PI * 2;
      const north = Math.cos(angle) * km;
      const east = Math.sin(angle) * km;
      const lat2 = lat + north / 110.574;
      if (lat2 > 90 || lat2 < -90) continue;
      const cos = Math.cos((lat * Math.PI) / 180);
      const lon2 = wrapLon(
        lon + east / (111.32 * Math.max(0.2, Math.abs(cos)))
      );
      const hit = countryAt(lat2, lon2);
      if (hit) return hit;
    }
  }
  return null;
}

function wrapLon(lon: number): number {
  const wrapped = ((((lon + 180) % 360) + 360) % 360) - 180;
  return Object.is(wrapped, -0) ? 0 : wrapped;
}
