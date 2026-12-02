/** Result of one browser check. Pure data, so the status rules can be tested without a network. */

export type ProbeFailure =
  "network" | "blocked" | "http" | "payload" | "rate-limit";

export type ProbeResult =
  | {
      ok: true;
      /** Milliseconds since epoch, or null when the feed has no single clock. */
      newestMs: number | null;
      /**
       * An empty active set (no storms) is healthy even when the last edit
       * is old. Quiet seasons must not look late.
       */
      quiet: boolean;
      detail: string | null;
    }
  | {
      ok: false;
      failure: ProbeFailure;
    };

export type FeedStatusName = "healthy" | "delayed" | "down" | "unchecked";

export type Reachable = "yes" | "no" | "unknown";

export interface Verdict {
  status: FeedStatusName;
  reachable: Reachable;
  newestMs: number | null;
  /** How to print `newestMs`. `undated` and `missing` have no clock time. */
  newestKind: "instant" | "day" | "undated" | "missing";
  detail: string | null;
  explanation: string;
}

export const STATUS_LABEL: Record<FeedStatusName, string> = {
  healthy: "Healthy",
  delayed: "Delayed",
  down: "Down",
  unchecked: "Cannot check",
};

export const REACHABLE_LABEL: Record<Reachable, string> = {
  yes: "Yes",
  no: "No",
  unknown: "Cannot check from the browser",
};
