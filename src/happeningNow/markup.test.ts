import { describe, expect, it } from "vitest";
import {
  buildPulseSnapshot,
  fireFeed,
  quakeFeed,
  stationFeed,
  stormFeed,
  volcanoFeed,
} from "./aggregate";
import { renderPulseDetail, renderPulseDrawer } from "./markup";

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
    volcanoFeed(
      [
        {
          id: "EONET_1",
          name: "Karangtang",
          place: "Indonesia",
          lat: 2.78,
          lon: 125.4,
          time: NOW - 2 * 24 * 60 * 60_000,
        },
      ],
      NOW
    ),
  ],
  NOW - 4 * 60_000
);

describe("happening now drawer rendering", () => {
  it("shows filter tabs with counts, live headlines, and the stamp", () => {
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
    expect(html).toContain("All 3");
    expect(html).toContain("Quakes 1");
    expect(html).toContain("Fires 0");
    expect(html).toContain("Storms 1");
    expect(html).toContain("Volcanoes 1");
    expect(html).toContain("Station 0");
    expect(html).toContain("Moderate 5.4 earthquake near Tonga, 2 hours ago");
    expect(html).toContain("Active storm near Madagascar");
    expect(html).toContain(
      "Karangtang volcano in Indonesia is active, 2 days ago"
    );
    expect(html).toContain("See it");
    expect(html).toContain("Moderate earthquake");
    expect(html).not.toContain("Fly there");
  });

  it("filters rendered rows to the chosen tab", () => {
    const html = renderPulseDrawer({
      snapshot,
      filter: "quakes",
      loading: false,
      now: NOW,
    });
    expect(html).toContain("Moderate 5.4 earthquake near Tonga, 2 hours ago");
    expect(html).not.toContain("Active storm near Madagascar");
    expect(html).toContain('data-filter="quakes" aria-pressed="true"');
  });

  it("does not call a feed empty while that feed is still loading", () => {
    const partial = buildPulseSnapshot(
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
      ],
      NOW
    );
    const html = renderPulseDrawer({
      snapshot: partial,
      filter: "all",
      loading: true,
      now: NOW,
    });
    expect(html).toContain("Quakes 1");
    expect(html).toContain(">Volcanoes<");
    expect(html).toContain(">Station<");
    expect(html).not.toContain("Volcanoes 0");
    expect(html).not.toContain("Station 0");
  });

  it("does not call a failed volcano or station list zero", () => {
    const html = renderPulseDrawer({
      snapshot: buildPulseSnapshot(
        [
          quakeFeed([], NOW, () => "Tonga"),
          volcanoFeed(null, NOW),
          stationFeed(undefined),
        ],
        NOW
      ),
      filter: "all",
      loading: false,
      now: NOW,
    });
    expect(html).toContain(">Volcanoes<");
    expect(html).toContain(">Station<");
    expect(html).not.toContain("Volcanoes 0");
    expect(html).not.toContain("Station 0");
  });

  it("shows a loading line before the first snapshot", () => {
    const html = renderPulseDrawer({
      snapshot: null,
      filter: "all",
      loading: true,
      now: NOW,
    });
    expect(html).toContain("Checking live events...");
    expect(html).toContain("Updating...");
    expect(html).not.toContain("See it");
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
    expect(quietHtml).toContain("Try All to see what else is live");
    expect(quietHtml).not.toContain("See it");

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

    const allFailed = renderPulseDrawer({
      snapshot: buildPulseSnapshot(
        [
          quakeFeed(null, NOW, () => "Tonga"),
          stormFeed(null),
          fireFeed(null),
          volcanoFeed(null, NOW),
          stationFeed(undefined),
        ],
        NOW
      ),
      filter: "all",
      loading: false,
      now: NOW,
    });
    expect(allFailed).toContain("The live events did not load. Try Refresh.");
    expect(allFailed).not.toContain("Checking live events...");

    const quietVolcano = renderPulseDrawer({
      snapshot: buildPulseSnapshot([volcanoFeed([], NOW)], NOW),
      filter: "volcanoes",
      loading: false,
      now: NOW,
    });
    expect(quietVolcano).toContain("No volcanoes showing activity right now.");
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

  it("renders a detail card with share and over-time actions", () => {
    const quake = snapshot.items.find((item) => item.category === "quake");
    expect(quake).toBeTruthy();
    const html = renderPulseDetail(quake!, NOW);
    expect(html).toContain("Moderate 5.4 earthquake near Tonga, 2 hours ago");
    expect(html).toContain("Share this spot");
    expect(html).toContain("See the land over time");
    expect(html).toContain("data-over-time>");
    expect(html).not.toContain('data-over-time"');
    expect(html).toContain("2 hours ago");
    expect(html).not.toContain("happening-now__detail-meta");
    const station = renderPulseDetail(
      {
        ...quake!,
        category: "station",
        pill: "Live",
        headline: "Space Station passing over the Atlantic Ocean right now",
        overTimeLayer: null,
        at: null,
      },
      NOW
    );
    expect(station).toContain("Share this spot");
    expect(station).not.toContain("See the land over time");
    expect(station).toContain("right now");
  });
});
