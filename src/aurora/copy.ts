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
  return `${activityRating(kp)} tonight`;
}

export function chanceHeadline(chance: ViewingChance): string {
  if (chance === "Strong chance") return "Strong chance tonight";
  if (chance === "Good chance") return "Good chance tonight";
  if (chance === "Fair chance") return "Fair chance tonight";
  return "Unlikely tonight";
}

export function activitySummary(kp: number): string {
  const rating = activityRating(kp);
  if (rating === "Calm") {
    return "The sky is quiet. Far north places like Tromso and Fairbanks can still see a faint glow if the night is dark and clear.";
  }
  if (rating === "Moderate") {
    return "A fair night for the far north. Iceland, northern Norway, Alaska, and northern Canada are the best bets after dark.";
  }
  if (rating === "Active") {
    return "A good night. The lights can reach farther south, including parts of Scotland and the northern United States.";
  }
  return "A strong storm. The lights can reach much farther south than usual. Look toward the pole after dark.";
}

export function solarNote(kp: number, live: boolean): string {
  const rating = activityRating(kp);
  const source = live
    ? "Live space weather is in."
    : "Live space weather is slow, so this is a typical night.";
  if (rating === "Calm") {
    return `${source} The Sun is calm, so the glow stays close to the poles.`;
  }
  if (rating === "Moderate") {
    return `${source} The Sun is a bit unsettled, so the glow spreads a little.`;
  }
  if (rating === "Active") {
    return `${source} The Sun is active, so the glow reaches farther from the poles.`;
  }
  return `${source} The Sun is stormy, so the glow can reach well south of the usual places.`;
}

export const BEST_TIME_LINE = "Best after 10 PM local time";

export const PREVIEW_NOTE =
  "This is a preview of a strong storm, not tonight's live sky.";
