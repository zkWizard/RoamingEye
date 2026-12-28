import { greatCircleDistance } from "../lib/geo";

/** Most points a round can give when the player skips the hint. */
export const ROUND_MAX = 1000;
/** Most points a round can give after a hint. */
export const HINT_MAX = 800;
export const ROUND_COUNT = 5;
export const GAME_MAX = ROUND_MAX * ROUND_COUNT;
/** A guess this close still earns the full round score. */
export const PERFECT_KM = 75;
/** Soft falloff so a miss across a country still scores well, and a miss across an ocean still counts. */
export const FALLOFF_KM = 5500;
/** Even a wild miss keeps a few points, so a round never feels empty. */
export const MISS_FLOOR = 40;
export const HINT_MISS_FLOOR = 30;

export function distanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  return greatCircleDistance(lat1, lon1, lat2, lon2) / 1000;
}

export function maxPointsForRound(hinted: boolean): number {
  return hinted ? HINT_MAX : ROUND_MAX;
}

/**
 * Score a guess from 0 to the round max.
 * Closer guesses earn more. A hint lowers the ceiling.
 */
export function scoreGuess(km: number, hinted: boolean): number {
  const max = maxPointsForRound(hinted);
  if (!Number.isFinite(km) || km < 0) return 0;
  if (km <= PERFECT_KM) return max;
  const raw = max * Math.exp(-km / FALLOFF_KM);
  const floor = hinted ? HINT_MISS_FLOOR : MISS_FLOOR;
  return Math.max(floor, Math.min(max, Math.round(raw)));
}

export function starRating(total: number): number {
  if (total <= 0) return 0;
  if (total >= 4500) return 5;
  if (total >= 3500) return 4;
  if (total >= 2500) return 3;
  if (total >= 1500) return 2;
  return 1;
}

export function starGlyphs(stars: number): string {
  const filled = Math.max(0, Math.min(5, Math.round(stars)));
  return `${"★".repeat(filled)}${"☆".repeat(5 - filled)}`;
}

/** One emoji square per round, from the points that round earned. */
export function roundEmoji(points: number, hinted: boolean): string {
  const max = maxPointsForRound(hinted);
  const share = max === 0 ? 0 : points / max;
  if (share >= 0.9) return "🟩";
  if (share >= 0.6) return "🟨";
  if (share >= 0.3) return "🟧";
  return "⬛";
}
