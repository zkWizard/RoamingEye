import { describe, expect, it } from "vitest";
import {
  DISCOVER_COPY,
  DISCOVER_FEATURED,
  DISCOVER_ITEMS,
  discoverItemsFor,
  discoverSelector,
  hasDiscoverDash,
  hasDiscoverJargon,
  isDiscoverSentence,
  isDiscoverView,
} from "./discoverCopy";

const FEATURED_TITLES = [
  "See Earth in one minute",
  "Night lights",
  "Lakes and rivers up close",
  "Rain & snow today",
  "Mountain snowpack",
  "20 years of change",
  "Happening now",
];

describe("Discover menu copy", () => {
  it("keeps everyday labels and a selector for every chrome experience", () => {
    expect(DISCOVER_COPY.button).toBe("Discover");
    expect(DISCOVER_COPY.lead).toBe("The best of Earth, one tap away.");
    expect(DISCOVER_ITEMS).toHaveLength(11);
    for (const text of Object.values(DISCOVER_COPY)) {
      expect(hasDiscoverDash(text)).toBe(false);
      expect(hasDiscoverJargon(text)).toBe(false);
    }
    for (const item of [...DISCOVER_FEATURED, ...DISCOVER_ITEMS]) {
      expect(item.label.length).toBeGreaterThan(2);
      expect(hasDiscoverDash(item.label)).toBe(false);
      expect(hasDiscoverDash(item.hint)).toBe(false);
      expect(hasDiscoverJargon(item.label)).toBe(false);
      expect(hasDiscoverJargon(item.hint)).toBe(false);
    }
    for (const item of DISCOVER_ITEMS) {
      expect(item.selector?.startsWith("#")).toBe(true);
    }
  });

  it("puts the newest visual experiences first in plain language", () => {
    expect(DISCOVER_FEATURED.map((item) => item.label)).toEqual(
      FEATURED_TITLES
    );
    expect(DISCOVER_FEATURED).toHaveLength(7);
    for (const item of DISCOVER_FEATURED) {
      expect(item.featured).toBe(true);
      expect(isDiscoverSentence(item.hint), item.control).toBe(true);
      expect(item.hint.length).toBeGreaterThan(20);
      expect(item.hint.length).toBeLessThan(90);
    }
    expect(isDiscoverSentence("Two sentences. Still going.")).toBe(false);
    expect(hasDiscoverJargon("Open the SWE map")).toBe(true);
    expect(hasDiscoverJargon("Mountain snowpack")).toBe(false);
    expect(hasDiscoverDash("Night lights \u2014 Europe")).toBe(true);
  });

  it("shows featured cards on a laptop and a phone, and keeps bar pills on the phone list", () => {
    expect(discoverItemsFor(false).map((item) => item.control)).toEqual([
      "minute",
      "nightlights",
      "lakes",
      "rain",
      "snowpack",
      "change",
      "happening",
      "wonders",
      "lights",
      "guess",
      "daynight",
      "countries",
      "station",
      "extremes",
      "wheretogo",
      "clocks",
    ]);
    expect(discoverItemsFor(true).map((item) => item.control)).toEqual([
      "minute",
      "nightlights",
      "lakes",
      "rain",
      "snowpack",
      "change",
      "happening",
      "surprise",
      "tours",
      "wonders",
      "lights",
      "guess",
      "daynight",
      "countries",
      "station",
      "extremes",
      "wheretogo",
      "clocks",
    ]);
    expect(discoverSelector("wonders")).toBe("#wonders-toggle");
    expect(discoverSelector("station")).toBe("#iss-live-more");
    expect(discoverSelector("happening")).toBe("#happening-now");
    expect(discoverSelector("nightlights")).toBe("");
    expect(isDiscoverView("minute")).toBe(true);
    expect(isDiscoverView("happening")).toBe(false);
  });
});
