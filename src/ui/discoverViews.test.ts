import { describe, expect, it } from "vitest";
import { HEADLINE_TOUR_ID, guidedTourById } from "../tours/catalog";
import { snowWaterShowcaseMonth } from "../lib/snowWaterTimeline";
import { WATER_SHOWCASE_MONTH } from "../lib/waterTimeline";
import { thenNowPresetById } from "../lib/thenNowPresets";
import { DISCOVER_FEATURED, isDiscoverView } from "./discoverCopy";
import {
  DISCOVER_TOUR_ID,
  DISCOVER_VIEWS,
  type DiscoverView,
} from "./discoverViews";

function layerOf(view: DiscoverView) {
  return view.kind === "layer" ? view : null;
}

describe("Discover featured actions", () => {
  it("opens the one minute tour, headline maps, and Lake Mead change", () => {
    expect(DISCOVER_TOUR_ID).toBe(HEADLINE_TOUR_ID);
    expect(guidedTourById(DISCOVER_TOUR_ID)?.stops).toHaveLength(5);
    expect(DISCOVER_VIEWS.minute).toMatchObject({
      kind: "tour",
      tourId: HEADLINE_TOUR_ID,
    });
    expect(layerOf(DISCOVER_VIEWS.nightlights)).toMatchObject({
      layer: "nightlights",
      date: { year: 2016, month: 1 },
    });
    expect(layerOf(DISCOVER_VIEWS.lakes)).toMatchObject({
      layer: "water",
      date: {
        year: WATER_SHOWCASE_MONTH.year,
        month: WATER_SHOWCASE_MONTH.month,
      },
    });
    expect(layerOf(DISCOVER_VIEWS.rain)).toMatchObject({
      layer: "precip",
      latest: true,
    });
    expect(layerOf(DISCOVER_VIEWS.snowpack)).toMatchObject({
      layer: "swe",
      date: {
        year: snowWaterShowcaseMonth().year,
        month: snowWaterShowcaseMonth().month,
      },
    });
    expect(DISCOVER_VIEWS.change).toMatchObject({
      kind: "then-now",
      presetId: "lake-mead",
    });
    expect(thenNowPresetById("lake-mead")?.place).toBe("Lake Mead");
  });

  it("gives every featured view card a matching action", () => {
    for (const item of DISCOVER_FEATURED) {
      if (item.control === "happening") {
        expect(item.selector).toBe("#happening-now");
        continue;
      }
      expect(isDiscoverView(item.control)).toBe(true);
      if (!isDiscoverView(item.control)) continue;
      expect(DISCOVER_VIEWS[item.control]).toBeDefined();
    }
    const lakes = layerOf(DISCOVER_VIEWS.lakes);
    expect(lakes?.lat).toBeGreaterThan(42.5);
    expect(lakes?.lat).toBeLessThan(45.5);
    expect(lakes?.pitch).toBe(0);
    expect(lakes?.heading).toBe(0);
    expect(lakes?.announce).toBe("Lake Michigan and the nearby lakes.");
    expect(layerOf(DISCOVER_VIEWS.rain)?.distance).toBeGreaterThan(2);
    expect(layerOf(DISCOVER_VIEWS.nightlights)?.lon).toBeGreaterThan(0);
  });
});
