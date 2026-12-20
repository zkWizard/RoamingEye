/**
 * Tonight's viewing chance for each famous spot.
 */

import {
  activityRating,
  activitySummary,
  BEST_TIME_LINE,
  chanceHeadline,
  ratingHeadline,
  solarNote,
  type ViewingChance,
} from "./copy";
import {
  magneticLatitude,
  NORTH_MAGNETIC_POLE,
  ovalBand,
  SOUTH_MAGNETIC_POLE,
  STRONG_STORM_KP,
} from "./oval";
import { VIEWING_SPOTS, type ViewingSpot } from "./spots";

export type ForecastSource = "live" | "fallback";

export interface SpotForecast {
  spot: ViewingSpot;
  chance: ViewingChance;
  line: string;
}

export interface AuroraForecast {
  kp: number;
  displayKp: number;
  source: ForecastSource;
  observedAt: string | null;
  ratingLine: string;
  summary: string;
  solar: string;
  bestTime: string;
  spots: SpotForecast[];
}

export function viewingChance(kp: number, spot: ViewingSpot): ViewingChance {
  const band = ovalBand(kp);
  const pole =
    spot.hemisphere === "north" ? NORTH_MAGNETIC_POLE : SOUTH_MAGNETIC_POLE;
  const magLat = Math.abs(magneticLatitude(spot.lat, spot.lon, pole));
  // People can see the glow a few degrees equatorward of the oval itself.
  const visibleEdge = band.equatorward - 3.5;
  if (magLat >= band.peak) return "Strong chance";
  if (magLat >= band.equatorward) return "Good chance";
  if (magLat >= visibleEdge) return "Fair chance";
  return "Unlikely";
}

export function buildForecast(input: {
  kp: number;
  source: ForecastSource;
  observedAt?: string | null;
  previewStorm?: boolean;
}): AuroraForecast {
  const displayKp = input.previewStorm ? STRONG_STORM_KP : input.kp;
  const spots = VIEWING_SPOTS.map((spot) => {
    const chance = viewingChance(displayKp, spot);
    return {
      spot,
      chance,
      line: chanceHeadline(chance),
    };
  });
  return {
    kp: input.kp,
    displayKp,
    source: input.source,
    observedAt: input.observedAt ?? null,
    ratingLine: ratingHeadline(displayKp),
    summary: activitySummary(displayKp),
    solar: solarNote(displayKp, input.source === "live" && !input.previewStorm),
    bestTime: BEST_TIME_LINE,
    spots,
  };
}

export function ratingForKp(kp: number): string {
  return activityRating(kp);
}
