import {
  alignPhase,
  fallbackFix,
  fallbackPhase,
  fixFromPhase,
  type IssFix,
  type OrbitPhase,
} from "./orbit";
import { stationInSunlight } from "./sunlight";

export const ISS_LIVE_URL = "https://api.wheretheiss.at/v1/satellites/25544";
export const ISS_FETCH_TIMEOUT_MS = 8000;

interface LivePayload {
  latitude?: unknown;
  longitude?: unknown;
  altitude?: unknown;
  velocity?: unknown;
  visibility?: unknown;
  timestamp?: unknown;
}

export function parseLivePayload(
  raw: unknown,
  nowMs: number
): { fix: IssFix; nextLat: number | null } | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as LivePayload;
  const lat = Number(row.latitude);
  const lon = Number(row.longitude);
  const altKm = Number(row.altitude);
  const speedKmh = Number(row.velocity);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90) {
    return null;
  }
  const stamp = Number(row.timestamp);
  const at = Number.isFinite(stamp) && stamp > 0 ? stamp * 1000 : nowMs;
  const visibility =
    typeof row.visibility === "string" ? row.visibility.toLowerCase() : "";
  const daylight =
    visibility === "daylight"
      ? true
      : visibility === "eclipsed"
        ? false
        : stationInSunlight(lat, lon, altKm, new Date(at));
  return {
    fix: {
      lat,
      lon,
      altKm: Number.isFinite(altKm) && altKm > 0 ? altKm : 408,
      speedKmh: Number.isFinite(speedKmh) && speedKmh > 0 ? speedKmh : 27600,
      at,
      daylight,
      live: true,
    },
    nextLat: null,
  };
}

export function parsePositionsPayload(
  raw: unknown,
  nowMs: number
): { fix: IssFix; nextLat: number } | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const first = parseLivePayload(raw[0], nowMs);
  if (!first) return null;
  const second = raw.length > 1 ? parseLivePayload(raw[1], nowMs) : null;
  return {
    fix: first.fix,
    nextLat: second ? second.fix.lat : first.fix.lat,
  };
}

export interface TelemetryReadOptions {
  timeoutMs?: number;
  signal?: AbortSignal;
}

async function readJson(
  url: string,
  fetchImpl: typeof fetch,
  timeoutMs: number,
  outer?: AbortSignal
): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.max(1, timeoutMs));
  const onOuterAbort = (): void => controller.abort();
  if (outer) {
    if (outer.aborted) controller.abort();
    else outer.addEventListener("abort", onOuterAbort, { once: true });
  }
  try {
    const response = await fetchImpl(url, { signal: controller.signal });
    if (!response.ok) throw new Error("live station quiet");
    return response.json() as Promise<unknown>;
  } finally {
    clearTimeout(timer);
    outer?.removeEventListener("abort", onOuterAbort);
  }
}

export interface TelemetryResult {
  fix: IssFix;
  phase: OrbitPhase;
}

function spareResult(nowMs: number): TelemetryResult {
  const guess = fallbackFix(nowMs, true);
  const daylight = stationInSunlight(
    guess.lat,
    guess.lon,
    guess.altKm,
    new Date(nowMs)
  );
  return {
    fix: fallbackFix(nowMs, daylight),
    phase: fallbackPhase(nowMs),
  };
}

/**
 * Live station fix, or the spare circular path.
 * Never throws, and never returns an empty state.
 */
export async function readIssTelemetry(
  nowMs: number,
  fetchImpl: typeof fetch = fetch,
  options: TelemetryReadOptions = {}
): Promise<TelemetryResult> {
  const spare = spareResult(nowMs);
  const timeoutMs = options.timeoutMs ?? ISS_FETCH_TIMEOUT_MS;
  const started = Date.now();
  const remaining = (): number =>
    Math.max(250, timeoutMs - (Date.now() - started));
  try {
    const stamp = Math.round(nowMs / 1000);
    const positionsUrl = `${ISS_LIVE_URL}/positions?timestamps=${stamp},${stamp + 45}&units=kilometers`;
    let parsed: { fix: IssFix; nextLat: number | null } | null = null;
    try {
      parsed = parsePositionsPayload(
        await readJson(positionsUrl, fetchImpl, remaining(), options.signal),
        nowMs
      );
    } catch {
      if (options.signal?.aborted) return spare;
      parsed = parseLivePayload(
        await readJson(
          `${ISS_LIVE_URL}?units=kilometers`,
          fetchImpl,
          remaining(),
          options.signal
        ),
        nowMs
      );
    }
    if (!parsed) return spare;
    const nextLat =
      parsed.nextLat ?? fallbackFix(nowMs + 45_000, parsed.fix.daylight).lat;
    const phase = alignPhase(
      parsed.fix.lat,
      parsed.fix.lon,
      nextLat,
      parsed.fix.at,
      parsed.fix.altKm,
      parsed.fix.speedKmh
    );
    return { fix: parsed.fix, phase };
  } catch {
    return spare;
  }
}

/** Position now, from the last phase, so the marker keeps moving between polls. */
export function fixAt(phase: OrbitPhase, atMs: number, live: boolean): IssFix {
  if (!live) {
    const guess = fallbackFix(atMs, true);
    const daylight = stationInSunlight(
      guess.lat,
      guess.lon,
      guess.altKm,
      new Date(atMs)
    );
    return fallbackFix(atMs, daylight);
  }
  const moved = fixFromPhase(phase, atMs, true, true);
  const daylight = stationInSunlight(
    moved.lat,
    moved.lon,
    moved.altKm,
    new Date(atMs)
  );
  return { ...moved, daylight };
}
