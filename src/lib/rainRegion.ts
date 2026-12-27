import type { Bounds } from "./imagery";
import { gibsRegionUrl } from "./imagery";
import { fetchWithRetry } from "./net";
import {
  compareDays,
  lastPublishedRainDay,
  rainRecordEnd,
} from "./rainTimeline";
import { LAYERS, MONTH_NAMES, gibsDay, type YearMonth } from "./timeline";

/**
 * A rain wonder has to open on a day that actually paints rain or snow
 * over that place. The newest published day can be blank, or dry over
 * one region while rain falls somewhere else on Earth.
 */

/** How many published days a rain wonder may walk back. */
export const RAIN_WONDER_WALK_DAYS = 8;

/** Share of the regional picture that must carry rain or snow. */
export const RAIN_REGION_MIN_FRACTION = 0.04;

export type RainRegionPictureCheck = (
  day: YearMonth,
  bounds: Bounds
) => Promise<boolean>;

function shiftDay(day: YearMonth, delta: number): YearMonth {
  const date = new Date(Date.UTC(day.year, day.month - 1, day.day ?? 1));
  date.setUTCDate(date.getUTCDate() + delta);
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  };
}

function sameDay(a: YearMonth, b: YearMonth): boolean {
  return compareDays(a, b) === 0;
}

/** A box around the wonder camera, wide enough to catch a rain band. */
export function rainWonderBounds(lat: number, lon: number): Bounds {
  return {
    south: Math.max(-90, lat - 5),
    north: Math.min(90, lat + 5),
    west: lon - 8,
    east: lon + 8,
  };
}

/** True when enough of a decoded rain map is painted. */
export function rainPixelsCoverRegion(
  rgba: ArrayLike<number>,
  minFraction = RAIN_REGION_MIN_FRACTION
): boolean {
  let painted = 0;
  let total = 0;
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    total += 1;
    const alpha = rgba[i + 3] ?? 0;
    const sum = (rgba[i] ?? 0) + (rgba[i + 1] ?? 0) + (rgba[i + 2] ?? 0);
    if (alpha > 8 && sum > 20) painted += 1;
  }
  return total > 0 && painted / total >= minFraction;
}

function rainRegionUrl(day: YearMonth, bounds: Bounds): string {
  const url = gibsRegionUrl(LAYERS.precip.wmsLayer, bounds, gibsDay(day), {
    width: 96,
    height: 64,
    format: "image/png",
  });
  return `${url}&TRANSPARENT=TRUE`;
}

/**
 * True when this day's rain map paints the region. A failed read counts as
 * pictured so a network miss does not walk the wonder onto an older day.
 */
export async function rainDayShowsRegion(
  day: YearMonth,
  bounds: Bounds
): Promise<boolean> {
  if (
    typeof createImageBitmap !== "function" ||
    typeof OffscreenCanvas === "undefined"
  ) {
    return true;
  }
  try {
    const res = await fetchWithRetry(rainRegionUrl(day, bounds), {
      retries: 1,
      timeoutMs: 8_000,
    });
    const bitmap = await createImageBitmap(await res.blob());
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      bitmap.close();
      return true;
    }
    ctx.drawImage(bitmap, 0, 0);
    const snap = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
    bitmap.close();
    return rainPixelsCoverRegion(snap.data);
  } catch {
    return true;
  }
}

/**
 * Newest published rain day that paints this region. Walks back across a
 * dry or blank day, and stays on the newest day if every read fails.
 */
export async function newestRainDayForRegion(
  bounds: Bounds,
  end: YearMonth = rainRecordEnd(),
  hasPicture: RainRegionPictureCheck = rainDayShowsRegion
): Promise<YearMonth> {
  const newest = lastPublishedRainDay(end);
  let cursor = newest;
  for (let step = 0; step < RAIN_WONDER_WALK_DAYS; step++) {
    if (await hasPicture(cursor, bounds)) return cursor;
    const previous = lastPublishedRainDay(shiftDay(cursor, -1));
    if (sameDay(previous, cursor)) break;
    cursor = previous;
  }
  return newest;
}

let rainVisitDirty = false;
let rainVisitWatching = false;

function rainVisitTarget(event: Event): boolean {
  const target = event.target;
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest("#timeline") || target.closest(".layer-selector")
  );
}

/** Watch for a visitor changing the timeline or the layer. */
export function watchRainVisit(): void {
  if (rainVisitWatching || typeof document === "undefined") return;
  rainVisitWatching = true;
  document.addEventListener(
    "pointerdown",
    (event) => {
      if (rainVisitTarget(event)) rainVisitDirty = true;
    },
    true
  );
  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      const active = document.activeElement;
      if (
        active instanceof Element &&
        (active.closest("#timeline") || active.closest(".layer-selector"))
      ) {
        rainVisitDirty = true;
      }
    },
    true
  );
}

/** Start a rain visit. Later visitor timeline or layer input cancels the day update. */
export function beginRainVisit(): void {
  rainVisitDirty = false;
  watchRainVisit();
}

/**
 * A delayed rain-day update may land only when the visitor has not changed
 * the layer or the date, Rain & snow is still up, and the lookup found a
 * different day.
 */
export function rainDateStillWanted(
  setDate: YearMonth,
  found: YearMonth,
  view: { dirty: boolean; layerName: string }
): boolean {
  if (view.dirty) return false;
  if (sameDay(found, setDate)) return false;
  return view.layerName === "Rain & snow";
}

/** Read the live visit, then apply rainDateStillWanted. */
export function rainViewStillSet(
  setDate: YearMonth,
  found: YearMonth
): boolean {
  const layerName =
    document.querySelector(".layer-selector__current")?.textContent?.trim() ??
    "";
  return rainDateStillWanted(setDate, found, {
    dirty: rainVisitDirty,
    layerName,
  });
}

/** Plain day words, matching the rain dock: "26 Dec". */
export function rainDayWords(day: YearMonth): string {
  const month = MONTH_NAMES[day.month - 1] ?? "";
  return `${day.day ?? 1} ${month}`;
}

/**
 * Wonder sentence for the day on screen. The newest day keeps the usual
 * line. An older day names that date so the card matches the map.
 */
export function rainWonderBlurb(
  id: string,
  day: YearMonth,
  newest: YearMonth,
  fallback: string
): string {
  if (sameDay(day, newest)) return fallback;
  const when = rainDayWords(day);
  if (id === "pacific-northwest-rain") {
    return `Rain and snow paint the Pacific Northwest on ${when}.`;
  }
  if (id === "amazon-rain-band") {
    return `A wide rain band sits over the green Amazon forest on ${when}.`;
  }
  return fallback;
}
