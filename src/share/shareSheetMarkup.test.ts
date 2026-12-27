import { describe, expect, it } from "vitest";
import { renderShareSheet } from "./shareSheetMarkup";
import { initialShareSheetState, reduceShareSheet } from "./shareSheetState";

const tokyo = {
  place: "Tokyo",
  layerName: "Night lights",
  dateLabel: "2026-12-20",
  shareUrl: "https://roamingeye.org/#lat=35.6&lon=139.7",
  nativeShare: false,
};

describe("Share this view sheet rendering", () => {
  it("shows the place, Earth view, date, and main actions", () => {
    const html = renderShareSheet(tokyo);
    expect(html).toContain("Share this view");
    expect(html).toContain("Tokyo");
    expect(html).toContain("Night lights, Dec 20, 2026");
    expect(html).toContain("Copy link");
    expect(html).toContain("Save postcard");
    expect(html).toContain("Share on X");
    expect(html).toContain("share-sheet__url");
    expect(html).not.toContain("roamingeye.org view link");
    expect(html).not.toContain("share-sheet__url-short");
    expect(html).toContain("Close Share this view");
    expect(html).not.toContain("Share with your phone");
  });

  it("offers the phone share sheet only when it can open", () => {
    const html = renderShareSheet({ ...tokyo, nativeShare: true });
    expect(html).toContain("Share with your phone");
  });

  it("escapes a place name so markup cannot leak into the sheet", () => {
    const html = renderShareSheet({
      ...tokyo,
      place: `<img src=x onerror=alert(1)>`,
    });
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
    expect(html).not.toContain("<img src=x");
  });

  it("keeps everyday sheet copy free of em dashes", () => {
    const html = renderShareSheet(tokyo);
    expect(html).not.toContain("\u2014");
    expect(html).not.toContain("\u2013");
  });
});

describe("Share this view sheet interactions", () => {
  it("opens on a picture wait, then rests when the postcard is ready", () => {
    const opened = reduceShareSheet(initialShareSheetState(), { type: "open" });
    expect(opened.open).toBe(true);
    expect(opened.message).toBe("Making a picture of this view...");
    const ready = reduceShareSheet(opened, { type: "preview-ready" });
    expect(ready.status).toBe("ready");
    expect(ready.message).toBe("");
  });

  it("flashes Link copied on the copy button", () => {
    const opened = reduceShareSheet(initialShareSheetState(), { type: "open" });
    const copied = reduceShareSheet(opened, { type: "copied" });
    expect(copied.copyLabel).toBe("Link copied!");
    expect(copied.message).toBe("");
    const reset = reduceShareSheet(copied, { type: "copy-reset" });
    expect(reset.copyLabel).toBe("Copy link");
  });

  it("keeps the link on screen when the clipboard is blocked", () => {
    const opened = reduceShareSheet(initialShareSheetState(), { type: "open" });
    const blocked = reduceShareSheet(opened, {
      type: "copy-blocked",
      message: "Couldn't copy the link. Copy it from the box below.",
    });
    expect(blocked.status).toBe("copy-blocked");
    expect(blocked.message).toContain("Copy it from the box below");
  });

  it("says so when the postcard cannot be saved, then closes cleanly", () => {
    const opened = reduceShareSheet(initialShareSheetState(), { type: "open" });
    const failed = reduceShareSheet(opened, {
      type: "save-failed",
      message: "Couldn't save the postcard. Try again.",
    });
    expect(failed.message).toBe("Couldn't save the postcard. Try again.");
    const closed = reduceShareSheet(failed, { type: "close" });
    expect(closed.open).toBe(false);
    expect(closed.copyLabel).toBe("Copy link");
  });

  it("still lets a visitor copy the link when the picture fails", () => {
    const opened = reduceShareSheet(initialShareSheetState(), { type: "open" });
    const failed = reduceShareSheet(opened, {
      type: "preview-failed",
      message: "The picture is still loading. You can still copy the link.",
    });
    expect(failed.open).toBe(true);
    expect(failed.message).toContain("You can still copy the link");
  });
});
