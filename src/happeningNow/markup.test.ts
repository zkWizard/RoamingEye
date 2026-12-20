import { describe, expect, it } from "vitest";
import { buildPulseSnapshot, quakeFeed, stormFeed } from "./aggregate";
import { renderPulseDrawer } from "./markup";

const NOW = Date.parse("2026-12-20T12:00:00Z");

const snapshot = buildPulseSnapshot(
  [
    quakeFeed(
      [
        {
          lat: -21.1,
          lon: -175.2,
          magnitude: 5.4,
          time: NOW - 2 * 60 * 60_000,
          place: "Tonga",
        },
      ],
      NOW,
      () => "Tonga"
    ),
    stormFeed([
      {
        id: "s1",
        name: "",
        kind: "",
        lat: -18.8,
        lon: 47.5,
        place: { place: "Madagascar", onLand: true },
      },
    ]),
  ],
  NOW - 4 * 60_000
);

describe("happening now drawer rendering", () => {
  it("shows filter tabs, live headlines, fly buttons, and the stamp", () => {
    const html = renderPulseDrawer({
      snapshot,
      filter: "all",
      loading: false,
      now: NOW,
    });
    expect(html).toContain("Happening now");
    expect(html).toContain("Updated 4 min ago");
    expect(html).toContain("Refresh");
    expect(html).toContain("Close");
    expect(html).toContain('data-filter="all"');
    expect(html).toContain('data-filter="quakes"');
    expect(html).toContain('data-filter="storms"');
    expect(html).toContain('data-filter="fires"');
    expect(html).toContain('data-filter="station"');
    expect(html).toContain("Space Station");
    expect(html).toContain("Magnitude 5.4 quake near Tonga, 2 hours ago");
    expect(html).toContain("Active storm near Madagascar");
    expect(html).toContain("Fly there");
    expect(html).toContain("Moderate quake");
  });

  it("filters rendered rows to the chosen tab", () => {
    const html = renderPulseDrawer({
      snapshot,
      filter: "quakes",
      loading: false,
      now: NOW,
    });
    expect(html).toContain("Magnitude 5.4 quake near Tonga, 2 hours ago");
    expect(html).not.toContain("Active storm near Madagascar");
    expect(html).toContain('data-filter="quakes" aria-pressed="true"');
  });

  it("shows a loading line before the first snapshot", () => {
    const html = renderPulseDrawer({
      snapshot: null,
      filter: "all",
      loading: true,
      now: NOW,
    });
    expect(html).toContain("Checking what's happening now...");
    expect(html).toContain("Updating...");
    expect(html).not.toContain("Fly there");
  });

  it("shows honest empty and unavailable notes", () => {
    const quiet = buildPulseSnapshot(
      [quakeFeed([], NOW, () => "Tonga"), stormFeed([])],
      NOW
    );
    const quietHtml = renderPulseDrawer({
      snapshot: quiet,
      filter: "storms",
      loading: false,
      now: NOW,
    });
    expect(quietHtml).toContain("No active storms right now.");
    expect(quietHtml).not.toContain("Fly there");

    const failed = buildPulseSnapshot(
      [quakeFeed(null, NOW, () => "Tonga")],
      NOW
    );
    const failedHtml = renderPulseDrawer({
      snapshot: failed,
      filter: "quakes",
      loading: false,
      now: NOW,
    });
    expect(failedHtml).toContain(
      "The earthquake list is unavailable right now."
    );
  });

  it("escapes a headline so feed text cannot leak markup", () => {
    const dirty = buildPulseSnapshot(
      [
        stormFeed([
          {
            id: "s1",
            name: `<img src=x onerror=alert(1)>`,
            kind: "Storm",
            lat: 1,
            lon: 2,
            place: { place: "Tonga", onLand: true },
          },
        ]),
      ],
      NOW
    );
    const html = renderPulseDrawer({
      snapshot: dirty,
      filter: "all",
      loading: false,
      now: NOW,
    });
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
    expect(html).not.toContain("<img src=x");
  });
});
