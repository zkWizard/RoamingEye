/**
 * When a live feed is older than its normal cadence, the UI says so in
 * plain words. Callers pass one timestamp per layer. A last-good cache
 * can hand back the same field when a live fetch fails.
 */

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/** How old each feed may be before it counts as delayed. */
export const DATA_FEED_MAX_AGE_MS = {
  earthquakes: 1 * HOUR_MS,
  fires: 12 * HOUR_MS,
  trueColor: 2 * DAY_MS,
  wind: 36 * HOUR_MS,
  // Same window as Data status for the live hurricane map, so the storm
  // card and that row cannot call one age healthy and the other delayed.
  cyclones: 12 * HOUR_MS,
  radar: 30 * MINUTE_MS,
  weather: 3 * HOUR_MS,
} as const;

export type DataFeedId = keyof typeof DATA_FEED_MAX_AGE_MS;

export interface LayerTimestamp {
  feed: DataFeedId;
  /**
   * When this layer's data was produced.
   * A number is epoch milliseconds. A string is an ISO-8601 instant.
   * Null when the feed did not say.
   */
  updatedAt: number | string | null;
}

export interface DataDelayState {
  feed: DataFeedId;
  delayed: boolean;
  /** "Data delayed, last updated 2 days ago", or "" when the feed is on time. */
  text: string;
  /** "last updated 2 days ago", or "last updated time unknown". */
  relative: string;
  /**
   * Line for a readout that always names the age.
   * A delayed feed uses `text`. A fresh one says "Updated 2 hours ago".
   */
  ageLabel: string;
}

/** Epoch milliseconds, or null when the value is missing or not a time. */
export function parseLayerUpdatedAt(
  updatedAt: number | string | null
): number | null {
  if (typeof updatedAt === "number") {
    return Number.isFinite(updatedAt) ? updatedAt : null;
  }
  if (typeof updatedAt !== "string") return null;
  const trimmed = updatedAt.trim();
  if (!trimmed) return null;
  const parsed = Date.parse(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Friendly age. Minutes, then hours, then days.
 * Hours stop at a day so a stale file cannot read "242 h ago".
 */
export function relativeAgePhrase(ageMs: number): string {
  const age = Math.max(0, ageMs);
  if (age < MINUTE_MS) return "just now";
  if (age < HOUR_MS) {
    const minutes = Math.floor(age / MINUTE_MS);
    return minutes === 1 ? "1 minute ago" : `${minutes} minutes ago`;
  }
  if (age < DAY_MS) {
    const hours = Math.floor(age / HOUR_MS);
    return hours === 1 ? "1 hour ago" : `${hours} hours ago`;
  }
  const days = Math.floor(age / DAY_MS);
  return days === 1 ? "1 day ago" : `${days} days ago`;
}

export function assessDataDelay(
  layer: LayerTimestamp,
  now = Date.now()
): DataDelayState {
  const updatedMs = parseLayerUpdatedAt(layer.updatedAt);
  if (updatedMs === null || !Number.isFinite(now)) {
    return {
      feed: layer.feed,
      delayed: false,
      text: "",
      relative: "last updated time unknown",
      ageLabel: "Updated time unknown",
    };
  }
  const ageMs = now - updatedMs;
  const delayed = ageMs > DATA_FEED_MAX_AGE_MS[layer.feed];
  const relative = `last updated ${relativeAgePhrase(ageMs)}`;
  const text = delayed ? `Data delayed, ${relative}` : "";
  return {
    feed: layer.feed,
    delayed,
    text,
    relative,
    ageLabel: delayed ? text : `Updated ${relativeAgePhrase(ageMs)}`,
  };
}

export interface WindCardDelayCopy {
  windText: string;
  windDelayed: boolean;
  radarText: string;
  radarDelayed: boolean;
}

/**
 * Copy for the wind card, on a phone and on a desktop.
 * One sentence when both feeds are late by the same rounded age.
 * Two named sentences when the ages differ, so the lines are not twins.
 * Radar stays quiet when it is on time or not on the card yet.
 */
export function windCardDelayCopy(
  wind: DataDelayState,
  radar: DataDelayState | null
): WindCardDelayCopy {
  const windAlone = wind.delayed ? wind.text : wind.ageLabel;
  if (!radar?.delayed) {
    return {
      windText: windAlone,
      windDelayed: wind.delayed,
      radarText: "",
      radarDelayed: false,
    };
  }
  if (wind.delayed && wind.relative === radar.relative) {
    return {
      windText: `Wind and radar delayed, ${wind.relative}`,
      windDelayed: true,
      radarText: "",
      radarDelayed: false,
    };
  }
  return {
    windText: wind.delayed ? `Wind delayed, ${wind.relative}` : wind.ageLabel,
    windDelayed: wind.delayed,
    radarText: `Radar delayed, ${radar.relative}`,
    radarDelayed: true,
  };
}
