/**
 * Screen size and motion for the quakes an answer just counted.
 *
 * The month layer keeps its small pins. These marks are only for the
 * events the card is talking about, so a reader can find them.
 */

/** CSS pixels at magnitude 4.5, the floor of the summary feed. */
export const ANSWER_MARKER_MIN_PX = 34;
/** CSS pixels at magnitude 7.5 and above. */
export const ANSWER_MARKER_MAX_PX = 72;

const MAG_FLOOR = 4.5;
const MAG_CEIL = 7.5;

/** An event this fresh gets a slow pulse. Older ones in the answer stay still. */
export const RECENT_QUAKE_MS = 60 * 60 * 1000;

/**
 * Diameter in CSS pixels. Larger magnitude, larger mark, clamped so one
 * great quake does not cover the country it sits on.
 */
export function answerMarkerPx(magnitude: number): number {
  const mag = Number.isFinite(magnitude) ? magnitude : MAG_FLOOR;
  const t = Math.min(
    1,
    Math.max(0, (mag - MAG_FLOOR) / (MAG_CEIL - MAG_FLOOR))
  );
  return Math.round(
    ANSWER_MARKER_MIN_PX + t * (ANSWER_MARKER_MAX_PX - ANSWER_MARKER_MIN_PX)
  );
}

/** The soft ring is wider than the glow so it sits outside the disc. */
export function answerRingPx(magnitude: number): number {
  return Math.round(answerMarkerPx(magnitude) * 1.75);
}

/** True when the event is inside the last hour, and not in the future. */
export function quakePulses(timeMs: number, nowMs: number): boolean {
  if (!Number.isFinite(timeMs) || !Number.isFinite(nowMs)) return false;
  const age = nowMs - timeMs;
  return age >= 0 && age <= RECENT_QUAKE_MS;
}

/**
 * Index of the largest magnitude. A tie keeps the earlier event, so the
 * ring does not hop when the feed repeats a magnitude.
 */
export function biggestQuakeIndex(magnitudes: readonly number[]): number {
  let best = 0;
  for (let i = 1; i < magnitudes.length; i += 1) {
    const mag = magnitudes[i];
    const top = magnitudes[best];
    if (mag !== undefined && top !== undefined && mag > top) best = i;
  }
  return best;
}
