import { describe, expect, it } from "vitest";
import {
  activityRating,
  activitySummary,
  chanceHeadline,
  ratingHeadline,
  solarNote,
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
    expect(ratingHeadline(1)).toBe("Calm tonight");
    expect(ratingHeadline(8)).toBe("Strong tonight");
    expect(chanceHeadline("Strong chance")).toBe("Strong chance tonight");
  });

  it("explains who can see the lights without codes", () => {
    expect(activitySummary(1)).toContain("Far north");
    expect(activitySummary(5.5)).toContain("farther south");
    expect(activitySummary(8)).toContain("strong storm");
    expect(solarNote(2, true)).toContain("Live space weather is in");
    expect(solarNote(2, false)).toContain("typical night");
    for (const text of [
      activitySummary(1),
      activitySummary(4),
      activitySummary(6),
      activitySummary(8),
      solarNote(3, true),
    ]) {
      expect(text).not.toContain("\u2014");
      expect(text.toLowerCase()).not.toContain("kp");
    }
  });
});
