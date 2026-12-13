import { describe, expect, it } from "vitest";
import { shareCopyNotice } from "./shareCopyNotice";

describe("shareCopyNotice", () => {
  it("toasts when Share view is in the phone More menu", () => {
    expect(shareCopyNotice({ phoneMenu: true, onScreen: true })).toBe("toast");
  });

  it("toasts when the button has no box", () => {
    expect(shareCopyNotice({ phoneMenu: false, onScreen: false })).toBe(
      "toast"
    );
  });

  it("keeps the desktop pill when the button is on screen", () => {
    expect(shareCopyNotice({ phoneMenu: false, onScreen: true })).toBe(
      "button"
    );
  });
});
