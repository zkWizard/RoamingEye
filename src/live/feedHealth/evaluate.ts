import type { FeedDefinition } from "./config";
import type { ProbeResult, Verdict } from "./types";

/** A clock a few minutes ahead of this device is skew, not future data. */
const SKEW_MS = 10 * 60 * 1000;

const AHEAD =
  "This source answered, but its clock time is ahead of this device, so it was not treated as fresh.";

const SLOW_DOWN =
  "This source asked the page to slow down, so this check stopped. That is not the same as the feed being down.";

export function utcDayNumber(ms: number): number {
  return Math.floor(ms / 86_400_000);
}

function newestKind(
  feed: FeedDefinition,
  result: ProbeResult
): Verdict["newestKind"] {
  if (!result.ok || result.newestMs === null) {
    if (result.ok && feed.freshness.mode === "reachable") return "undated";
    if (result.ok && result.quiet) return "undated";
    return "missing";
  }
  return feed.freshness.mode === "utc-day" ? "day" : "instant";
}

function failed(feed: FeedDefinition, result: ProbeResult): Verdict {
  if (!result.ok && result.failure === "rate-limit") {
    return {
      status: "delayed",
      reachable: "yes",
      newestMs: null,
      newestKind: "missing",
      detail: null,
      explanation: SLOW_DOWN,
    };
  }
  if (
    !result.ok &&
    result.failure === "blocked" &&
    feed.uncheckedOnBrowserBlock
  ) {
    return {
      status: "unchecked",
      reachable: "unknown",
      newestMs: null,
      newestKind: "missing",
      detail: null,
      explanation:
        feed.copy.unchecked ??
        "This feed cannot be checked from the browser. That is a block on the check, not proof it is empty or broken.",
    };
  }
  const reached =
    !result.ok && (result.failure === "http" || result.failure === "payload");
  return {
    status: "down",
    reachable: reached ? "yes" : "no",
    newestMs: null,
    newestKind: "missing",
    detail: null,
    explanation: reached ? feed.copy.replied : feed.copy.missed,
  };
}

/**
 * Turn one probe into the plain status. Down is only for a failed read.
 * Late-but-present data is Delayed. A browser block is not Down.
 */
export function evaluate(
  feed: FeedDefinition,
  result: ProbeResult,
  now: number
): Verdict {
  if (!result.ok) return failed(feed, result);

  const base = {
    newestMs: result.newestMs,
    detail: result.detail,
    reachable: "yes" as const,
  };

  if (result.quiet) {
    return {
      ...base,
      status: "healthy",
      newestKind: newestKind(feed, result),
      explanation: feed.copy.quietHealthy ?? feed.copy.healthy,
    };
  }

  if (
    result.newestMs !== null &&
    result.newestMs > now + SKEW_MS &&
    feed.freshness.mode !== "reachable"
  ) {
    return {
      ...base,
      status: "delayed",
      newestKind: newestKind(feed, result),
      explanation: AHEAD,
    };
  }

  if (feed.freshness.mode === "reachable") {
    return {
      ...base,
      status: "healthy",
      newestKind: newestKind(feed, result),
      explanation: feed.copy.healthy,
    };
  }

  if (result.newestMs === null) {
    return {
      ...base,
      status: "delayed",
      newestKind: "missing",
      explanation: feed.copy.delayed,
    };
  }

  if (feed.freshness.mode === "utc-day") {
    const ageDays = utcDayNumber(now) - utcDayNumber(result.newestMs);
    const healthy = ageDays >= 0 && ageDays <= feed.freshness.healthyMaxAgeDays;
    return {
      ...base,
      status: healthy ? "healthy" : "delayed",
      newestKind: "day",
      explanation: healthy ? feed.copy.healthy : feed.copy.delayed,
    };
  }

  const age = now - result.newestMs;
  const healthy = age <= feed.freshness.healthyWithinMs;
  return {
    ...base,
    status: healthy ? "healthy" : "delayed",
    newestKind: "instant",
    explanation: healthy ? feed.copy.healthy : feed.copy.delayed,
  };
}
