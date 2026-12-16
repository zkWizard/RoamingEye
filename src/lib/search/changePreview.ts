import { plainLayerName } from "../plainLanguage";
import {
  formatHeadline,
  placeChange,
  placeMetricShown,
  type PlaceChange,
  type PlaceChangeMetric,
} from "../placeChange";

/** What a search row shows once two annual means have been sampled. */
export interface ChangePreview {
  /** "15% greener since 2006". The percent and the year come from the samples. */
  text: string;
  /** Endpoint annual means, oldest first. Two values draw one line. */
  values: readonly number[];
}

/**
 * The row's change line from the same headline the place panel prints.
 * Returns null when the metric would be hidden there (no snow, no sea).
 */
export function describeChangePreview(
  metric: PlaceChangeMetric,
  fromYear: number,
  fromValue: number,
  toValue: number
): ChangePreview | null {
  if (!Number.isFinite(fromValue) || !Number.isFinite(toValue)) return null;
  if (!Number.isInteger(fromYear)) return null;
  const change = placeChange(metric, fromValue, toValue);
  if (!placeMetricShown(metric, change)) return null;
  return {
    text: plainChangeLine(metric, change, fromYear),
    values: [fromValue, toValue],
  };
}

function plainChangeLine(
  metric: PlaceChangeMetric,
  change: PlaceChange,
  fromYear: number
): string {
  const year = `since ${fromYear}`;
  if (metric.layerId === "ndvi" && change.percent !== null) {
    if (change.direction === "flat") return `About as green ${year}`;
    const amount = Math.abs(Math.round(change.percent));
    return change.direction === "up"
      ? `${amount}% greener ${year}`
      : `${amount}% less green ${year}`;
  }
  const spoken = plainLayerName(metric.layerId);
  return `${spoken} ${formatHeadline(metric, change)} ${year}`;
}
