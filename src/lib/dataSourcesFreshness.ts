import { formatWhen } from "../ui/fleetTime";
import type { Verdict } from "../live/feedHealth/types";
import { formatYm, type LayerConfig } from "./timeline";

/** Plain date line for a science map, from the layer record freshness updates. */
export function layerFreshnessLine(layer: LayerConfig): string {
  if (layer.static) return "This picture does not update with the month.";
  const latest = layer.latest;
  if (!latest) return "No published date is on file for this map yet.";
  if (layer.cadence === "annual") return `Newest year: ${latest.year}.`;
  return `Newest month: ${formatYm(latest)}.`;
}

/**
 * Plain date line for a live feed, from the same verdict Data status uses.
 * `null` means the check has not finished.
 */
export function feedFreshnessLine(verdict: Verdict | null): {
  text: string;
  delayed: boolean;
} {
  if (!verdict) {
    return { text: "Checking the newest date...", delayed: false };
  }
  if (verdict.status === "unchecked") {
    return { text: verdict.explanation, delayed: false };
  }
  if (verdict.newestMs === null || verdict.newestKind === "missing") {
    return {
      text: verdict.explanation,
      delayed: verdict.status === "delayed" || verdict.status === "down",
    };
  }
  if (verdict.newestKind === "undated") {
    return {
      text: verdict.explanation,
      delayed: verdict.status === "delayed",
    };
  }
  const when = formatWhen(
    verdict.newestMs,
    verdict.newestKind === "day" ? "day" : "instant"
  );
  if (verdict.status === "delayed") {
    return {
      text: `Running late. Newest we could read: ${when}.`,
      delayed: true,
    };
  }
  if (verdict.status === "down") {
    return {
      text: `Could not read a fresh date. Last clue: ${when}.`,
      delayed: true,
    };
  }
  return { text: `Newest we could read: ${when}.`, delayed: false };
}
