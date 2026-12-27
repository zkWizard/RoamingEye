import { describe, expect, it } from "vitest";
import {
  activityRating,
  activitySummary,
  chanceHeadline,
  nearbyHeadline,
  ratingHeadline,
  skyNote,
  UNKNOWN_SUMMARY,
} from "./copy";

describe("Kp plain language", () => {
  it("maps Kp to Calm, Moderate, Active, and Strong", () => {
    expect(activityRating(0)).toBe("Calm");
    expect(activityRating(2.7)).toBe("Calm");
    expect(activityRating(3)).toBe("Moderate");
    expect(activityRating(4.9)).toBe("Moderate");
    expect(activityRating(5)).toBe("Active");
    expect(activityRating(6.2)).toBe("Active");
    expect(activityRating(7)).toBe("Strong");
    expect(activityRating(9)).toBe("Strong");
  });

  it("writes tonight headlines in everyday words", () => {
    expect(ratingHeadline(1)).toBe("Quiet night");
    expect(ratingHeadline(8)).toBe("Strong night");
    expect(chanceHeadline("Strong chance")).toBe("Strong chance tonight");
    expect(chanceHeadline("Strong chance", true)).toBe("Strong chance");
    expect(nearbyHeadline("Unlikely")).toBe(
      "Near your last view: Unlikely tonight"
    );
    expect(nearbyHeadline("Good chance")).toBe(
      "Near your last view: Good chance tonight"
    );
    expect(nearbyHeadline("Unlikely", true)).toBe(
      "Near your last view: Unlikely"
    );
  });

  it("explains who can see the lights without codes", () => {
    expect(activitySummary(1)).toContain("Far north");
    expect(activitySummary(5.5)).toContain("farther south");
    expect(activitySummary(8)).toContain("strong night");
    expect(skyNote(true)).toContain("Tonight's sky is in");
    expect(skyNote(false)).toContain("did not load");
    expect(UNKNOWN_SUMMARY).toContain("chances are unknown");
    for (const text of [
      activitySummary(1),
      activitySummary(4),
      activitySummary(6),
      activitySummary(8),
      skyNote(true),
      UNKNOWN_SUMMARY,
    ]) {
      expect(text).not.toContain("\u2014");
      expect(text.toLowerCase()).not.toContain("kp");
    }
  });
});
