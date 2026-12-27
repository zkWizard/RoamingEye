/**
 * Everyday words for tonight's lights. No codes, no heavy physics.
 */

import { clampKp } from "./oval";

export type ActivityRating = "Calm" | "Moderate" | "Active" | "Strong";

export type ViewingChance =
  "Strong chance" | "Good chance" | "Fair chance" | "Unlikely";

export function activityRating(kp: number): ActivityRating {
  const k = clampKp(kp);
  if (k < 3) return "Calm";
  if (k < 5) return "Moderate";
  if (k < 7) return "Active";
  return "Strong";
}

export function ratingHeadline(kp: number): string {
  const rating = activityRating(kp);
  if (rating === "Calm") return "Quiet night";
  if (rating === "Moderate") return "A few places can see them";
  if (rating === "Active") return "Good night for the lights";
  return "Strong night";
}

export function chanceHeadline(chance: ViewingChance, preview = false): string {
  if (preview) {
    if (chance === "Strong chance") return "Strong chance";
    if (chance === "Good chance") return "Good chance";
    if (chance === "Fair chance") return "Fair chance";
    return "Unlikely";
  }
  if (chance === "Strong chance") return "Strong chance tonight";
  if (chance === "Good chance") return "Good chance tonight";
  if (chance === "Fair chance") return "Fair chance tonight";
  return "Unlikely tonight";
}

export const NEARBY_LABEL = "Near your last view";

export function nearbyHeadline(chance: ViewingChance, preview = false): string {
  return `${NEARBY_LABEL}: ${chanceHeadline(chance, preview)}`;
}

export function nearbyUnknownLine(): string {
  return `${NEARBY_LABEL}: chance unknown`;
}

export function nearbyChanceLine(
  chance: ViewingChance | null,
  preview = false
): string {
  if (!chance) return "Chance unknown";
  return chanceHeadline(chance, preview);
}

export const UNKNOWN_HEADLINE = "Tonight is unknown";

export const UNKNOWN_SUMMARY =
  "Tonight's sky did not load, so chances are unknown. The glow is a typical quiet picture.";

export const UNKNOWN_SPOT_LINE = "Chance unknown";

export function activitySummary(kp: number): string {
  const rating = activityRating(kp);
  if (rating === "Calm") {
    return "The sky is quiet. Far north places can still see a faint glow if the night is dark and clear.";
  }
  if (rating === "Moderate") {
    return "A fair night. After dark, Iceland, Norway, Alaska, and northern Canada are the best bets.";
  }
  if (rating === "Active") {
    return "A good night. After dark, the lights can reach farther south, including Scotland and the northern United States.";
  }
  return "A strong night. After dark, the lights can reach much farther south than usual.";
}

export function skyNote(live: boolean): string {
  if (live) {
    return "Tonight's sky is in. Dark, clear nights are best.";
  }
  return "Tonight's sky did not load.";
}

export const BEST_TIME_LINE = "Look after dark. Best after 10 PM local time.";

export const PREVIEW_NOTE =
  "This is a pretend strong night, not tonight's live sky.";

export const LIVE_KICKER = "Tonight";

export const UNKNOWN_KICKER = "Sky did not load";

export const PREVIEW_KICKER = "Pretend strong night";
