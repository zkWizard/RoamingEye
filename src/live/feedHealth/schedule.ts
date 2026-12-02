import type { FeedDefinition } from "./config";
import type { ProbeResult } from "./types";

/** Successes are reused for this long. Failures retry on the next open sooner. */
export const REFRESH_MS = 5 * 60 * 1000;

export interface Reading {
  at: number;
  result: ProbeResult;
}

/**
 * A rate-limit answer is a real response, so it should sit for the normal
 * reuse window instead of being hammered on every reopen.
 */
export function isSettled(result: ProbeResult): boolean {
  return result.ok || result.failure === "rate-limit";
}

/**
 * Whether this open or this timed check should hit the network.
 *
 * `minAttemptMs` is a hard floor (CelesTrak asks for two hours). Other
 * feeds reuse a success for {@link REFRESH_MS}, and retry a failure on the
 * next open so one dropped request does not stick for the session.
 */
export function due(
  feed: FeedDefinition,
  reading: Reading | undefined,
  now: number,
  reason: "open" | "interval"
): boolean {
  if (!reading) return true;
  const floor = feed.minAttemptMs ?? 0;
  if (now - reading.at < floor) return false;
  if (!isSettled(reading.result)) {
    return reason === "open" || now - reading.at >= REFRESH_MS;
  }
  const reuse = Math.max(REFRESH_MS, feed.minAttemptMs ?? 0);
  return now - reading.at >= reuse;
}

/**
 * When the next open can actually try a failed feed again.
 *
 * `null` means at least one of them is retried on the very next open. A time
 * means every one is held back by its own floor (CelesTrak's two hours), so
 * "reopen to try again" would not be true and the panel should say when.
 */
export function nextRetryAt(
  failed: readonly { feed: FeedDefinition; reading: Reading }[],
  now: number
): number | null {
  let earliest: number | null = null;
  for (const { feed, reading } of failed) {
    if (due(feed, reading, now, "open")) return null;
    const at = reading.at + (feed.minAttemptMs ?? 0);
    if (earliest === null || at < earliest) earliest = at;
  }
  return earliest;
}
