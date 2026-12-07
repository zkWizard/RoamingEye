import { fetchJson, fetchWithRetry, HttpError } from "../../lib/net";
import { parseViirsTile } from "./mvt";
import {
  dedupeDetections,
  limitDetections,
  parseWfigsPerimeters,
  pickFireDay,
  rowsFromTileBatches,
} from "./parse";
import {
  FIRE_DAY_OFFSETS,
  VIIRS_THERMAL_LAYERS,
  VIIRS_Z0_COLUMNS,
  utcDateOffset,
  viirsTileUrl,
  wfigsPerimetersUrl,
} from "./sources";
import type { FireDetection, FirePerimeter } from "./types";

export interface FiresLoad {
  date: string | null;
  detections: FireDetection[];
  perimeters: FirePerimeter[];
  perimetersFailed: boolean;
}

/**
 * Latest VIIRS day (today, or yesterday if today has not published yet)
 * plus the current U.S. perimeters. A perimeter failure still returns the
 * satellite points. Both empty after a hard failure throws, so the toggle
 * can be tried again.
 */
export async function loadActiveFires(now = Date.now()): Promise<FiresLoad> {
  const perimetersTask = loadPerimeters()
    .then((perimeters) => ({ perimeters, perimetersFailed: false }))
    .catch(() => ({
      perimeters: [] as FirePerimeter[],
      perimetersFailed: true,
    }));

  let detections: FireDetection[] = [];
  let date: string | null = null;
  let detectionError: unknown = null;
  try {
    const loaded = await loadDetections(now);
    detections = loaded.detections;
    date = loaded.date;
  } catch (err) {
    detectionError = err;
  }
  const perimeters = await perimetersTask;
  if (
    detections.length === 0 &&
    perimeters.perimeters.length === 0 &&
    (detectionError || perimeters.perimetersFailed)
  ) {
    if (detectionError instanceof Error) throw detectionError;
    throw new Error("Active fires did not load");
  }
  return {
    date,
    detections,
    perimeters: perimeters.perimeters,
    perimetersFailed: perimeters.perimetersFailed,
  };
}

async function loadDetections(
  now: number
): Promise<{ date: string; detections: FireDetection[] }> {
  let lastError: unknown = null;
  const attempts: {
    date: string;
    anyLoaded: boolean;
    count: number;
    detections: FireDetection[];
  }[] = [];
  for (const offset of FIRE_DAY_OFFSETS) {
    const date = utcDateOffset(offset, now);
    const batches = await Promise.all(
      VIIRS_THERMAL_LAYERS.flatMap((layer) =>
        VIIRS_Z0_COLUMNS.map(async (column) => {
          try {
            return await fetchDetections(viirsTileUrl(layer, date, column));
          } catch (err) {
            // A missing day is a 404 without CORS headers. The browser
            // reports that as a network error. Keep going so yesterday
            // is not thrown away with today.
            lastError = err;
            return null;
          }
        })
      )
    );
    const { rows, anyLoaded } = rowsFromTileBatches(batches);
    const detections = anyLoaded ? limitDetections(dedupeDetections(rows)) : [];
    attempts.push({
      date,
      anyLoaded,
      count: detections.length,
      detections,
    });
  }
  const picked = pickFireDay(attempts);
  if (picked) return { date: picked.date, detections: picked.detections };
  if (lastError instanceof Error) throw lastError;
  throw new Error("Active fires did not load");
}

async function fetchDetections(url: string): Promise<FireDetection[]> {
  try {
    const response = await fetchWithRetry(url, {
      retries: 1,
      timeoutMs: 20000,
    });
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.length === 0) return [];
    return parseViirsTile(bytes);
  } catch (err) {
    if (err instanceof HttpError && err.status === 404) return [];
    throw err;
  }
}

async function loadPerimeters(): Promise<FirePerimeter[]> {
  const all: FirePerimeter[] = [];
  for (let page = 0; page < 4; page += 1) {
    const json = await fetchJson<unknown>(wfigsPerimetersUrl(page * 2000));
    const batch = parseWfigsPerimeters(json);
    all.push(...batch);
    if (batch.length < 2000) break;
  }
  return all;
}
