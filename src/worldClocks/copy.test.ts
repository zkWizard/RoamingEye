import { describe, expect, it } from "vitest";
import {
  ADD_CITY_LABEL,
  CLOCKS_LEAD,
  CLOCKS_TITLE,
  COPY_INVITE,
  MEETING_TITLE,
  RESET_NOW,
} from "./copy";
import { meetingLabel } from "./meeting";

describe("world clocks copy", () => {
  it("stays in everyday words and skips em dashes", () => {
    const lines = [
      CLOCKS_TITLE,
      CLOCKS_LEAD,
      ADD_CITY_LABEL,
      MEETING_TITLE,
      RESET_NOW,
      COPY_INVITE,
      meetingLabel("great"),
      meetingLabel("stretch"),
      meetingLabel("late"),
    ];
    for (const line of lines) {
      expect(line).not.toContain("\u2014");
      expect(line.length).toBeGreaterThan(0);
    }
    expect(CLOCKS_TITLE).toBe("World clocks");
    expect(MEETING_TITLE).toBe("Find a meeting time");
  });
});
