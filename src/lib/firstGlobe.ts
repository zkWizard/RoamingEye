/**
 * The first image painted on the globe.
 *
 * The settled month is still the 2048 by 1024 composite. This smaller request is
 * what the boot curtain waits on, and what the head script preloads before
 * three.js has parsed (see boot/globePreloadScript.ts). Both callers must use
 * {@link primeGlobeUrl} so the preload and the fetch are the same URL (a
 * mismatch wastes the preload).
 */

import {
  LAYERS,
  clampIndexToLayer,
  gibsWmsUrl,
  monthRangeForLayer,
  nearestMonthIndex,
  type LayerConfig,
  type YearMonth,
} from "./timeline";
import { parseSession, SESSION_STORAGE_KEY } from "./sessionState";
import { snowWaterShowcaseMonth } from "./snowWaterTimeline";
import { snowCoverShowcaseMonth } from "./snowCoverTimeline";
import { smokeDustShowcaseMonth } from "./smokeDustTimeline";
import { decodeViewState } from "./viewState";

export const FIRST_GLOBE_WIDTH = 512;
export const FIRST_GLOBE_HEIGHT = 256;

/** Session key the preload reads. Re-exported so the boot script does not import two modules for one fact. */
export const FIRST_GLOBE_SESSION_KEY = SESSION_STORAGE_KEY;

export function primeGlobeUrl(layer: LayerConfig, ym: YearMonth): string {
  return gibsWmsUrl(layer, ym, {
    width: FIRST_GLOBE_WIDTH,
    height: FIRST_GLOBE_HEIGHT,
    format: "image/png",
    transparent: true,
  });
}

/**
 * The layer and month `main.ts` will request on a cold boot: hash, then the
 * stored session, then vegetation at the newest compiled month.
 */
export function firstGlobeUrl(hash: string, sessionRaw: string | null): string {
  const view = decodeViewState(hash);
  let layerId = view.layer;
  let month = view.month;
  if (!layerId || !month) {
    const session = parseSession(sessionRaw);
    layerId = layerId ?? session.layer;
    month = month ?? session.month;
  }
  const layer = LAYERS[layerId ?? "ndvi"];
  const months = monthRangeForLayer(layer);
  let index = months.length - 1;
  // Snow water's newest month is often late summer and nearly empty.
  // Snow cover and smoke have the same problem outside their clear season.
  // A link or session that names a month still opens that month.
  if (!month && layer.id === "swe") month = snowWaterShowcaseMonth();
  if (!month && layer.id === "snow") month = snowCoverShowcaseMonth();
  if (!month && layer.id === "aerosol") month = smokeDustShowcaseMonth();
  if (month) index = nearestMonthIndex(months, month);
  index = clampIndexToLayer(months, index, layer);
  const ym = months[index] ?? months[months.length - 1];
  return primeGlobeUrl(layer, ym);
}
