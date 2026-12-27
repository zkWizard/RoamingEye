import { describe, expect, it } from "vitest";
import {
  newestRainDayForRegion,
  rainDateStillWanted,
  rainPixelsCoverRegion,
  rainWonderBlurb,
  rainWonderBounds,
} from "./rainRegion";
import { pinRainLatestDayForTest, resetRainLatestDay } from "./rainTimeline";
import { LAYERS } from "./timeline";

describe("rain region picture", () => {
  it("treats a mostly clear map as dry and a painted map as rain", () => {
    const clear = new Uint8ClampedArray(16);
    expect(rainPixelsCoverRegion(clear)).toBe(false);
    const painted = new Uint8ClampedArray(16);
    painted.set([40, 120, 220, 255], 0);
    painted.set([40, 120, 220, 255], 4);
    expect(rainPixelsCoverRegion(painted)).toBe(true);
  });

  it("boxes the Pacific Northwest and the Amazon around the wonder camera", () => {
    expect(rainWonderBounds(47.2, -122.4)).toEqual({
      south: 42.2,
      north: 52.2,
      west: -130.4,
      east: -114.4,
    });
    expect(rainWonderBounds(-3.4, -60.2).south).toBeCloseTo(-8.4);
  });
});

describe("newest rain day for a region", () => {
  it("keeps the newest day when that day paints the region", async () => {
    pinRainLatestDayForTest({ year: 2026, month: 12, day: 26 });
    LAYERS.precip.latest = { year: 2026, month: 12 };
    const day = await newestRainDayForRegion(
      rainWonderBounds(47.2, -122.4),
      { year: 2026, month: 12, day: 26 },
      async () => true
    );
    expect(day).toEqual({ year: 2026, month: 12, day: 26 });
    resetRainLatestDay();
    LAYERS.precip.latest = { year: 2026, month: 12 };
  });

  it("walks back when the newest day is dry over that place", async () => {
    pinRainLatestDayForTest({ year: 2026, month: 12, day: 26 });
    LAYERS.precip.latest = { year: 2026, month: 12 };
    const day = await newestRainDayForRegion(
      rainWonderBounds(47.2, -122.4),
      { year: 2026, month: 12, day: 26 },
      async (candidate) => candidate.day === 24
    );
    expect(day).toEqual({ year: 2026, month: 12, day: 24 });
    resetRainLatestDay();
    LAYERS.precip.latest = { year: 2026, month: 12 };
  });

  it("names the older day on the card and keeps the newest line otherwise", () => {
    const newest = { year: 2026, month: 12, day: 26 };
    expect(
      rainWonderBlurb(
        "pacific-northwest-rain",
        newest,
        newest,
        "Rain and snow paint the Pacific Northwest on the newest daily map."
      )
    ).toBe(
      "Rain and snow paint the Pacific Northwest on the newest daily map."
    );
    expect(
      rainWonderBlurb(
        "pacific-northwest-rain",
        { year: 2026, month: 12, day: 24 },
        newest,
        "Rain and snow paint the Pacific Northwest on the newest daily map."
      )
    ).toBe("Rain and snow paint the Pacific Northwest on 24 Dec.");
    expect(
      rainWonderBlurb(
        "amazon-rain-band",
        { year: 2026, month: 12, day: 24 },
        newest,
        "A wide rain band sits over the green Amazon forest."
      )
    ).toBe("A wide rain band sits over the green Amazon forest on 24 Dec.");
    expect(
      rainWonderBlurb(
        "pacific-northwest-rain",
        { year: 2026, month: 12, day: 24 },
        newest,
        "Rain and snow paint the Pacific Northwest on the newest daily map."
      ).includes("\u2014")
    ).toBe(false);
  });
});

describe("delayed rain day update", () => {
  const setDate = { year: 2026, month: 12, day: 26 };
  const found = { year: 2026, month: 12, day: 24 };
  const rainView = {
    dirty: false,
    layerName: "Rain & snow",
  };

  it("lands only when Rain and snow is still up and the visitor has not moved", () => {
    expect(rainDateStillWanted(setDate, found, rainView)).toBe(true);
  });

  it("skips when the lookup found the day already shown", () => {
    expect(rainDateStillWanted(setDate, setDate, rainView)).toBe(false);
  });

  it("skips when the visitor changed the layer or the date", () => {
    expect(
      rainDateStillWanted(setDate, found, {
        dirty: false,
        layerName: "Greenery",
      })
    ).toBe(false);
    expect(
      rainDateStillWanted(setDate, found, {
        dirty: true,
        layerName: "Rain & snow",
      })
    ).toBe(false);
  });
});
