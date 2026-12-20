import { describe, expect, it } from "vitest";
import {
  DISCOVER_COPY,
  DISCOVER_ITEMS,
  discoverItemsFor,
  discoverSelector,
} from "./discoverCopy";

describe("Discover menu copy", () => {
  it("keeps everyday labels and a selector for every experience", () => {
    expect(DISCOVER_COPY.button).toBe("Discover");
    expect(DISCOVER_ITEMS).toHaveLength(12);
    for (const item of DISCOVER_ITEMS) {
      expect(item.label.length).toBeGreaterThan(2);
      expect(item.selector.startsWith("#")).toBe(true);
      expect(item.label.includes("\u2014")).toBe(false);
      expect(item.hint.includes("\u2014")).toBe(false);
    }
  });

  it("keeps Surprise me, Happening now, and Tours on the laptop bar", () => {
    expect(discoverItemsFor(false).map((item) => item.control)).toEqual([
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
    expect(discoverItemsFor(true)).toHaveLength(12);
    expect(discoverSelector("wonders")).toBe("#wonders-toggle");
    expect(discoverSelector("station")).toBe("#iss-live-more");
  });
});
