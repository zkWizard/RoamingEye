import { describe, expect, it } from "vitest";
import { phoneHintAction } from "./phoneHint";

const base = {
  phone: true,
  hintHidden: false,
  seenThisVisit: false,
  welcomeOpen: false,
  dockOpen: false,
};

describe("phoneHintAction", () => {
  it("leaves a desktop hint alone", () => {
    expect(phoneHintAction({ ...base, phone: false })).toBe("leave");
  });

  it("leaves a hint that is already gone", () => {
    expect(phoneHintAction({ ...base, hintHidden: true })).toBe("leave");
  });

  it("waits while the welcome card is up", () => {
    expect(phoneHintAction({ ...base, welcomeOpen: true })).toBe("wait");
  });

  it("shows the hint once, then dismisses it", () => {
    expect(phoneHintAction(base)).toBe("show-then-dismiss");
  });

  it("dismisses at once when this visit already saw it", () => {
    expect(phoneHintAction({ ...base, seenThisVisit: true })).toBe(
      "dismiss-now"
    );
  });

  it("dismisses at once while the phone dock is open", () => {
    expect(phoneHintAction({ ...base, dockOpen: true })).toBe("dismiss-now");
  });
});
