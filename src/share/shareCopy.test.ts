import { describe, expect, it } from "vitest";
import {
  publicViewShareUrl,
  sharePreviewUsesCloseCrop,
  sharePreviewUsesWideCrop,
  shareViewCaption,
  shareViewSummary,
  shareViewTitle,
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

describe("sharePreviewUsesWideCrop", () => {
  it("keeps the square globe crop when the whole Earth is in view", () => {
    expect(sharePreviewUsesWideCrop(3.2)).toBe(false);
    expect(sharePreviewUsesWideCrop(2.2)).toBe(false);
  });

  it("uses a wide crop when the visitor is zoomed in on a place", () => {
    expect(sharePreviewUsesWideCrop(1.4)).toBe(true);
    expect(sharePreviewUsesWideCrop(2.19)).toBe(true);
  });

  it("frames a city close-up tightly and leaves a whole globe alone", () => {
    expect(sharePreviewUsesCloseCrop(1.04)).toBe(true);
    expect(sharePreviewUsesCloseCrop(1.4)).toBe(false);
    expect(sharePreviewUsesCloseCrop(3.2)).toBe(false);
  });
});

describe("shareViewTitle", () => {
  it("names a zoomed-out globe Earth, even over an ocean", () => {
    expect(
      shareViewTitle({
        regionName: "Open ocean",
        oceanName: "Pacific Ocean",
        cameraDistance: 3.2,
      })
    ).toBe("Earth");
  });

  it("keeps a searched place on a whole-world view", () => {
    expect(
      shareViewTitle({
        searchedPlace: "Tokyo",
        regionName: "Japan",
        oceanName: "Pacific Ocean",
        cameraDistance: 3.2,
      })
    ).toBe("Tokyo");
  });

  it("names the ocean when the visitor is zoomed in on it", () => {
    expect(
      shareViewTitle({
        regionName: "Open ocean",
        oceanName: "Atlantic Ocean",
        cameraDistance: 1.6,
      })
    ).toBe("Atlantic Ocean");
  });

  it("names the place under a close camera", () => {
    expect(
      shareViewTitle({
        regionName: "Paris, France",
        oceanName: "Atlantic Ocean",
        cameraDistance: 1.4,
      })
    ).toBe("Paris, France");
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

  it("uses the whole-world title in the X caption", () => {
    expect(
      shareViewCaption({
        place: shareViewTitle({
          oceanName: "Pacific Ocean",
          cameraDistance: 3.2,
        }),
        layerName: "Greenery",
        dateLabel: "Nov 2026",
      })
    ).toBe("Look at Earth from space. Greenery, Nov 2026");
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
