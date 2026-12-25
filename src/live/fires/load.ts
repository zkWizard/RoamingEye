import {
  LAST_GOOD_FEEDS,
  recallLastGood,
  rememberLastGood,
} from "../../lib/lastGood";
import {
  fetchJson,
  fetchWithRetry,
  HttpError,
  isAbortError,
} from "../../lib/net";
import { fallbackTileUrl } from "../../lib/tileFallback";
import { parseViirsTile } from "./mvt";
import {
  dedupeDetections,
  limitDetections,
  parseWfigsPerimeters,
  pickFireDay,
  rowsFromTileBatches,
} from "./parse";
import {
  VIIRS_THERMAL_LAYERS,
  VIIRS_Z0_COLUMNS,
  fireDaysToTry,
  fireDescribeDomainsUrl,
  parseFireDomainEnd,
  viirsTileUrl,
  WFIGS_PERIMETERS_URL,
  WFIGS_YEAR_TO_DATE_URL,
  wfigsPerimetersUrl,
} from "./sources";
import type { FireDetection, FirePerimeter } from "./types";

export interface FiresLoad {
  date: string | null;
  detections: FireDetection[];
  perimeters: FirePerimeter[];
  perimetersFailed: boolean;
}

let inflight: Promise<FiresLoad> | null = null;

/**
 * Latest VIIRS day (the newest published day, or yesterday if that ask
 * fails) plus the current U.S. perimeters. A perimeter failure still
 * returns the satellite points. Both empty after a hard failure throws,
 * so the toggle can be tried again.
 *
 * Explore, Happening now, and the fires overlay often ask together. They
 * share one in-flight load so the same tiles are not requested three times.
 */
export async function loadActiveFires(now?: number): Promise<FiresLoad> {
  if (now !== undefined) return loadActiveFiresNow(now);
  if (!inflight) {
    inflight = loadActiveFiresNow(Date.now()).finally(() => {
      inflight = null;
    });
  }
  return inflight;
}

async function loadActiveFiresNow(now: number): Promise<FiresLoad> {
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
  try {
    const live = await loadDetectionDays(now);
    await rememberLastGood(LAST_GOOD_FEEDS.fires, live);
    return live;
  } catch (err) {
    const cached = await recallLastGood<{
      date: string;
      detections: FireDetection[];
    }>(LAST_GOOD_FEEDS.fires);
    if (cached) return cached.data;
    throw err;
  }
}

async function newestPublishedFireDay(now: number): Promise<string | null> {
  try {
    const response = await fetchWithRetry(
      fireDescribeDomainsUrl(VIIRS_THERMAL_LAYERS[0], now),
      { retries: 0, timeoutMs: 8000 }
    );
    return parseFireDomainEnd(await response.text());
  } catch {
    return null;
  }
}

async function loadDetectionDays(
  now: number
): Promise<{ date: string; detections: FireDetection[] }> {
  let lastError: unknown = null;
  const attempts: {
    date: string;
    anyLoaded: boolean;
    count: number;
    detections: FireDetection[];
  }[] = [];
  const days = fireDaysToTry(await newestPublishedFireDay(now), now);
  for (const date of days) {
    const batches = await Promise.all(
      VIIRS_THERMAL_LAYERS.flatMap((layer) =>
        VIIRS_Z0_COLUMNS.map(async (column) => {
          try {
            return await fetchDetections(viirsTileUrl(layer, date, column));
          } catch (err) {
            // A missing day is a 404 without CORS headers. The browser
            // reports that as a network error. Keep going so an older
            // published day is not thrown away with a missed one.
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
    // A published day with hot spots is the day to draw. Older days stay
    // unrequested so a miss does not spray 404s across the console.
    if (anyLoaded && detections.length > 0) {
      return { date, detections };
    }
  }
  const picked = pickFireDay(attempts);
  if (picked) return { date: picked.date, detections: picked.detections };
  if (lastError instanceof Error) throw lastError;
  throw new Error("Active fires did not load");
}

async function fetchDetections(url: string): Promise<FireDetection[]> {
  try {
    return await fetchDetectionTile(url);
  } catch (err) {
    if (isAbortError(err) || isMissingTile(err)) {
      if (isMissingTile(err)) return [];
      throw err;
    }
    // Missing GIBS days answer 404 without CORS, which looks like a
    // network error. Asking the second host repeats that failure.
    if (!(err instanceof HttpError)) throw err;
    const alt = fallbackTileUrl(url);
    if (!alt) throw err;
    try {
      return await fetchDetectionTile(alt);
    } catch (altErr) {
      if (isMissingTile(altErr)) return [];
      throw err;
    }
  }
}

function isMissingTile(err: unknown): boolean {
  return err instanceof HttpError && err.status === 404;
}

async function fetchDetectionTile(url: string): Promise<FireDetection[]> {
  const response = await fetchWithRetry(url, {
    retries: 0,
    timeoutMs: 20000,
  });
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.length === 0) return [];
  return parseViirsTile(bytes);
}

async function loadPerimeters(): Promise<FirePerimeter[]> {
  try {
    const live = await loadPerimeterPages(WFIGS_PERIMETERS_URL);
    await rememberLastGood(LAST_GOOD_FEEDS.perimeters, live);
    return live;
  } catch (primaryError) {
    try {
      const yearToDate = await loadPerimeterPages(WFIGS_YEAR_TO_DATE_URL);
      await rememberLastGood(LAST_GOOD_FEEDS.perimeters, yearToDate);
      return yearToDate;
    } catch {
      const cached = await recallLastGood<FirePerimeter[]>(
        LAST_GOOD_FEEDS.perimeters
      );
      if (cached) return cached.data;
      throw primaryError;
    }
  }
}

async function loadPerimeterPages(endpoint: string): Promise<FirePerimeter[]> {
  const all: FirePerimeter[] = [];
  for (let page = 0; page < 4; page += 1) {
    const json = await fetchJson<unknown>(
      wfigsPerimetersUrl(page * 2000, endpoint)
    );
    const batch = parseWfigsPerimeters(json);
    all.push(...batch);
    if (batch.length < 2000) break;
  }
  return all;
}
