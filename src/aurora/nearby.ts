/**
 * A nearby chance is only useful when the visitor was looking at a
 * named place, not at the whole Earth.
 */

import type { NearbyPlace } from "./forecast";
import { VIEWING_SPOTS } from "./spots";

/** Farther out than this, a share title stays "Earth". */
export const PLACE_VIEW_DISTANCE = 2.2;

function lonDelta(a: number, b: number): number {
  return Math.abs(((a - b + 540) % 360) - 180);
}

export function nearbySpotName(lat: number, lon: number): string | null {
  let best: { name: string; dist: number } | null = null;
  for (const spot of VIEWING_SPOTS) {
    const dist = Math.hypot(spot.lat - lat, lonDelta(spot.lon, lon));
    if (dist > 1.4) continue;
    if (!best || dist < best.dist) best = { name: spot.name, dist };
  }
  return best?.name ?? null;
}

export function nearbyPlaceFromView(view: {
  lat: number;
  lon: number;
  distance: number;
  placeName?: string | null;
  placeLat?: number;
  placeLon?: number;
}): NearbyPlace | null {
  if (!(view.distance < PLACE_VIEW_DISTANCE)) return null;
  const lat = view.placeLat ?? view.lat;
  const lon = view.placeLon ?? view.lon;
  const named = view.placeName?.trim() ?? "";
  const name =
    named && named !== "Earth" && named !== "Open ocean"
      ? named
      : (nearbySpotName(lat, lon) ?? "");
  if (!name) return null;
  return { lat, lon, name };
}
