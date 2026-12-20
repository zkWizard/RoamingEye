import { describe, expect, it } from "vitest";
import { hourTone, meetingHint, meetingLabel, meetingTone } from "./meeting";

describe("meeting time friendliness", () => {
  it("scores daytime, stretch, and late night hours", () => {
    expect(hourTone(9)).toBe("great");
    expect(hourTone(17)).toBe("great");
    expect(hourTone(8)).toBe("stretch");
    expect(hourTone(18)).toBe("stretch");
    expect(hourTone(21)).toBe("stretch");
    expect(hourTone(22)).toBe("late");
    expect(hourTone(6)).toBe("late");
  });

  it("is great only when every city is in daytime", () => {
    expect(meetingTone([10, 15, 16])).toBe("great");
    expect(meetingLabel("great")).toBe("Great for everyone");
  });

  it("is a stretch when someone is early or evening", () => {
    expect(meetingTone([10, 8, 16])).toBe("stretch");
    expect(meetingTone([10, 19, 16])).toBe("stretch");
    expect(meetingLabel("stretch")).toBe("Stretch for someone");
    expect(meetingHint("stretch")).toMatch(/early morning or evening/);
  });

  it("is late night when anyone is outside those hours", () => {
    expect(meetingTone([10, 23, 16])).toBe("late");
    expect(meetingTone([2, 11, 12])).toBe("late");
    expect(meetingLabel("late")).toBe("Late night");
  });
});
