import { describe, expect, it } from "vitest";
import { BORDER_LINE_WORDS } from "../lib/borderStyle";
import { BordersOverlay } from "./BordersOverlay";
import { CitiesOverlay } from "./CitiesOverlay";
import { PlateBoundariesOverlay } from "./PlateBoundariesOverlay";
import { TimeZonesOverlay } from "./TimeZonesOverlay";
import { VolcanoesOverlay } from "./VolcanoesOverlay";
import { lazyBorders } from "./lazyMapOverlay";

describe("map detail draw order", () => {
  it("paints borders, plates, cities, and volcanoes above Today's Earth", () => {
    const layers = [
      new BordersOverlay("data:,{}"),
      new PlateBoundariesOverlay("data:,{}"),
      new TimeZonesOverlay("data:,{}"),
      new CitiesOverlay("data:,[]"),
      new VolcanoesOverlay("data:,{}"),
    ];
    for (const layer of layers) {
      expect(layer.object.renderOrder).toBeGreaterThanOrEqual(2);
    }
  });

  it("says what borders are in plain words", () => {
    expect(new BordersOverlay("data:,{}").detail).toBe(BORDER_LINE_WORDS);
    expect(lazyBorders().detail).toBe(BORDER_LINE_WORDS);
  });
});
