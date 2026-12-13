import { describe, expect, it } from "vitest";
import {
  shareCopiedView,
  visibleCopiedPills,
  type ShareCopyInput,
} from "./shareCopyNotice";

function expectOnePill(
  input: ShareCopyInput
): ReturnType<typeof shareCopiedView> {
  const view = shareCopiedView(input);
  expect(visibleCopiedPills(view)).toBe(1);
  const surfaces = [
    view.toastText === "Link copied!" ? "toast" : null,
    view.buttonCopied ? "button" : null,
  ].filter((surface) => surface !== null);
  expect(surfaces).toHaveLength(1);
  return view;
}

describe("shareCopiedView", () => {
  it("closes the phone More menu and draws one toast", () => {
    const view = expectOnePill({
      inPhoneMenu: true,
      menuOpen: true,
      onScreen: true,
    });
    expect(view.menuOpen).toBe(false);
    expect(view.toastText).toBe("Link copied!");
    expect(view.buttonLabel).toBe("Share view");
    expect(view.buttonCopied).toBe(false);
  });

  it("toasts once when the button has no box", () => {
    const view = expectOnePill({
      inPhoneMenu: true,
      menuOpen: false,
      onScreen: false,
    });
    expect(view.menuOpen).toBe(false);
    expect(view.toastText).toBe("Link copied!");
    expect(view.buttonCopied).toBe(false);
  });

  it("keeps one desktop button pill and no toast", () => {
    const view = expectOnePill({
      inPhoneMenu: false,
      menuOpen: false,
      onScreen: true,
    });
    expect(view.menuOpen).toBe(false);
    expect(view.toastText).toBeNull();
    expect(view.buttonLabel).toBe("Link copied!");
    expect(view.buttonCopied).toBe(true);
  });
});
