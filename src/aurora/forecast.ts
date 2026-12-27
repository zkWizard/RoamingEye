/**
 * Tonight's viewing chance for each famous spot, and for the place
 * the visitor was looking at before this view opened.
 */

import {
  activitySummary,
  BEST_TIME_LINE,
  chanceHeadline,
  LIVE_KICKER,
  nearbyHeadline,
  nearbyUnknownLine,
  PREVIEW_KICKER,
  PREVIEW_NOTE,
  ratingHeadline,
  skyNote,
  UNKNOWN_HEADLINE,
  UNKNOWN_KICKER,
  UNKNOWN_SPOT_LINE,
  UNKNOWN_SUMMARY,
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

export interface NearbyPlace {
  lat: number;
  lon: number;
  name: string;
}

export interface SpotForecast {
  spot: ViewingSpot;
  chance: ViewingChance | null;
  line: string;
}

export interface AuroraForecast {
  kp: number;
  displayKp: number;
  source: ForecastSource;
  observedAt: string | null;
  tonightKnown: boolean;
  kicker: string;
  ratingLine: string;
  summary: string;
  solar: string;
  bestTime: string;
  nearbyName: string;
  nearbyLine: string;
  nearbyChance: ViewingChance | null;
  previewNote: string;
  spots: SpotForecast[];
}

const CHANCE_RANK: Record<ViewingChance, number> = {
  "Strong chance": 0,
  "Good chance": 1,
  "Fair chance": 2,
  Unlikely: 3,
};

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

export function chanceAt(kp: number, lat: number, lon: number): ViewingChance {
  return viewingChance(kp, {
    id: "here",
    name: "here",
    region: "",
    lat,
    lon,
    hemisphere: lat >= 0 ? "north" : "south",
  });
}

export function buildForecast(input: {
  kp: number;
  source: ForecastSource;
  observedAt?: string | null;
  previewStorm?: boolean;
  nearby?: NearbyPlace | null;
}): AuroraForecast {
  const preview = Boolean(input.previewStorm);
  const tonightKnown = input.source === "live" || preview;
  const displayKp = preview ? STRONG_STORM_KP : input.kp;
  const nearby = input.nearby ?? null;

  const spots = VIEWING_SPOTS.map((spot) => {
    if (!tonightKnown) {
      return { spot, chance: null, line: UNKNOWN_SPOT_LINE };
    }
    const chance = viewingChance(displayKp, spot);
    return {
      spot,
      chance,
      line: preview ? chance : chanceHeadline(chance),
    };
  }).sort((a, b) => {
    const left = a.chance ? CHANCE_RANK[a.chance] : 4;
    const right = b.chance ? CHANCE_RANK[b.chance] : 4;
    return left - right;
  });

  let nearbyChance: ViewingChance | null = null;
  let nearbyLine = "";
  const nearbyName = nearby?.name.trim() ?? "";
  if (nearby && nearbyName) {
    if (!tonightKnown) {
      nearbyLine = nearbyUnknownLine(nearbyName);
    } else {
      nearbyChance = chanceAt(displayKp, nearby.lat, nearby.lon);
      nearbyLine = nearbyHeadline(nearbyName, nearbyChance, preview);
    }
  }

  if (!tonightKnown) {
    return {
      kp: input.kp,
      displayKp,
      source: input.source,
      observedAt: input.observedAt ?? null,
      tonightKnown: false,
      kicker: UNKNOWN_KICKER,
      ratingLine: UNKNOWN_HEADLINE,
      summary: UNKNOWN_SUMMARY,
      solar: skyNote(false),
      bestTime: BEST_TIME_LINE,
      nearbyName,
      nearbyLine,
      nearbyChance: null,
      previewNote: "",
      spots,
    };
  }

  return {
    kp: input.kp,
    displayKp,
    source: input.source,
    observedAt: input.observedAt ?? null,
    tonightKnown: true,
    kicker: preview ? PREVIEW_KICKER : LIVE_KICKER,
    ratingLine: ratingHeadline(displayKp),
    summary: activitySummary(displayKp),
    solar: preview ? PREVIEW_NOTE : skyNote(true),
    bestTime: BEST_TIME_LINE,
    nearbyName,
    nearbyLine,
    nearbyChance,
    previewNote: preview ? PREVIEW_NOTE : "",
    spots,
  };
}

export function ratingForKp(kp: number): string {
  return ratingHeadline(kp);
}
