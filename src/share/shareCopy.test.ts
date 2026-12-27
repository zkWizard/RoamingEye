import { describe, expect, it } from "vitest";
import {
  displayShareLink,
  publicViewShareUrl,
  shareViewCaption,
  shareViewSummary,
  xShareIntentUrl,
} from "./shareCopy";

describe("shareViewSummary", () => {
  it("names the Earth view and a friendly day", () => {
    expect(shareViewSummary("Satellite photo", "2026-12-20")).toBe(
      "Satellite photo, Dec 20, 2026"
    );
  });

  it("keeps a month label for a monthly map", () => {
    expect(shareViewSummary("Rain & snow", "Nov 2026")).toBe(
      "Rain & snow, Nov 2026"
    );
  });
});

describe("shareViewCaption", () => {
  it("writes a short everyday line for a named place", () => {
    expect(
      shareViewCaption({
        place: "Tokyo",
        layerName: "Night lights",
        dateLabel: "2026-12-20",
      })
    ).toBe("Look at Tokyo from space. Night lights, Dec 20, 2026");
  });

  it("falls back to Earth when the place is blank", () => {
    expect(
      shareViewCaption({
        place: "  ",
        layerName: "Satellite photo",
        dateLabel: "Nov 2026",
      })
    ).toBe("Look at Earth from space. Satellite photo, Nov 2026");
  });

  it("stays free of em dashes", () => {
    const caption = shareViewCaption({
      place: "Lake Mead",
      layerName: "Surface water",
      dateLabel: "2026-08-15",
    });
    expect(caption).not.toMatch(/[\u2014\u2013]/);
  });
});

describe("publicViewShareUrl", () => {
  it("keeps the view hash on roamingeye.org", () => {
    expect(
      publicViewShareUrl("http://localhost:5173/#lat=35.6&lon=139.7&layer=ndvi")
    ).toBe("https://roamingeye.org/#lat=35.6&lon=139.7&layer=ndvi");
  });
});

describe("displayShareLink", () => {
  it("shows a short public view link", () => {
    expect(
      displayShareLink("https://roamingeye.org/#lat=1&lon=2&layer=ndvi")
    ).toBe("roamingeye.org view link");
  });
});

describe("xShareIntentUrl", () => {
  it("opens a prefilled X composer with the caption and view link", () => {
    const href = xShareIntentUrl(
      "Look at Tokyo from space. Night lights, Dec 20, 2026",
      "https://roamingeye.org/#lat=35.6&lon=139.7"
    );
    const url = new URL(href);
    expect(url.origin + url.pathname).toBe("https://x.com/intent/tweet");
    expect(url.searchParams.get("text")).toBe(
      "Look at Tokyo from space. Night lights, Dec 20, 2026"
    );
    expect(url.searchParams.get("url")).toBe(
      "https://roamingeye.org/#lat=35.6&lon=139.7"
    );
    expect(href).not.toMatch(/[\u2014\u2013]/);
  });
});
