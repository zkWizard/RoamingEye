import { describe, expect, it } from "vitest";
import { formatInviteTimes } from "./invite";

describe("invite time formatting", () => {
  it("writes a plain list someone can paste into a message", () => {
    const text = formatInviteTimes(
      [
        { name: "Your time", clock: "3:00 pm", day: "Today" },
        { name: "London", clock: "8:00 pm", day: "Today" },
        { name: "Tokyo", clock: "5:00 am", day: "Tomorrow" },
      ],
      "3:00 pm your time",
      "Stretch for someone"
    );
    expect(text).toBe(
      [
        "Meeting times",
        "3:00 pm your time",
        "",
        "Your time: 3:00 pm (Today)",
        "London: 8:00 pm (Today)",
        "Tokyo: 5:00 am (Tomorrow)",
        "",
        "Stretch for someone",
      ].join("\n")
    );
    expect(text).not.toContain("\u2014");
  });
});
