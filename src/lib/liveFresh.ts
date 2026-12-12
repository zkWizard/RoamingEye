import { parseLayerUpdatedAt } from "./dataDelay";

/**
 * How long a same-origin snapshot may sit in a browser or CDN cache.
 * Short enough that a fresh file shows up, long enough that opening
 * Weather now and Data status in the same minute share one copy.
 */
const FRESH_BUCKET_MS = 5 * 60 * 1000;

/**
 * True when a feed time is inside the window Data status calls healthy.
 * A missing clock is not fresh: the caller should ask the live source.
 */
export function sourceIsFresh(
  updatedAt: number | string | null,
  maxAgeMs: number,
  now: number
): boolean {
  const ms = parseLayerUpdatedAt(updatedAt);
  if (ms === null || !Number.isFinite(now) || !Number.isFinite(maxAgeMs)) {
    return false;
  }
  return now - ms <= maxAgeMs;
}

/** Add a short-lived query so a cached snapshot cannot linger for days. */
export function cacheBust(url: string, now = Date.now()): string {
  const hashAt = url.indexOf("#");
  const hash = hashAt >= 0 ? url.slice(hashAt) : "";
  const bare = hashAt >= 0 ? url.slice(0, hashAt) : url;
  const bucket = Math.floor(now / FRESH_BUCKET_MS);
  const join = bare.includes("?") ? "&" : "?";
  return `${bare}${join}fresh=${bucket}${hash}`;
}
