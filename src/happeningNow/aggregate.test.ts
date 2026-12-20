import { describe, expect, it } from "vitest";
import {
  buildPulseSnapshot,
  filterPulseItems,
  fireFeed,
  fireSeedsFromLoad,
  notesForFilter,
  quakeFeed,
  quakeItems,
  stationFeed,
  stormFeed,
  topFireClusters,
} from "./aggregate";

const NOW = Date.parse("2026-12-20T12:00:00Z");

const quake = {
  lat: -21.1,
  lon: -175.2,
  magnitude: 5.4,
  time: NOW - 2 * 60 * 60_000,
  place: "Tonga",
};

const storm = {
  id: "s1",
  name: "",
  kind: "",
  lat: -18.8,
  lon: 47.5,
  place: { place: "Madagascar", onLand: true },
};

describe("happening now aggregation", () => {
  it("builds quake, storm, fire, and station rows from live seeds", () => {
    const snapshot = buildPulseSnapshot(
      [
        quakeFeed([quake], NOW, () => "Tonga"),
        stormFeed([storm]),
        fireFeed([
          {
            id: "f1",
            name: null,
            lat: -25,
            lon: 133,
            place: "Australia",
            count: 80,
          },
        ]),
        stationFeed({
          lat: -20,
          lon: -20,
          place: "Atlantic Ocean",
        }),
      ],
      NOW
    );
    expect(snapshot.items.map((item) => item.category)).toEqual([
      "station",
      "storm",
      "quake",
      "fire",
    ]);
    expect(snapshot.items[0]?.headline).toBe(
      "Space Station passing over the Atlantic Ocean right now"
    );
    expect(snapshot.items[1]?.headline).toBe("Active storm near Madagascar");
    expect(snapshot.items[2]?.headline).toBe(
      "Magnitude 5.4 quake near Tonga, 2 hours ago"
    );
    expect(snapshot.items[2]?.overlayId).toBe("quakes");
    expect(snapshot.items[3]?.overlayId).toBe("fires");
  });

  it("filters the list by category tab", () => {
    const snapshot = buildPulseSnapshot(
      [
        quakeFeed([quake], NOW, () => "Tonga"),
        stormFeed([storm]),
        fireFeed([]),
        stationFeed({ lat: 10, lon: 20, place: "Pacific Ocean" }),
      ],
      NOW
    );
    expect(filterPulseItems(snapshot.items, "quakes")).toHaveLength(1);
    expect(filterPulseItems(snapshot.items, "quakes")[0]?.category).toBe(
      "quake"
    );
    expect(filterPulseItems(snapshot.items, "storms")[0]?.category).toBe(
      "storm"
    );
    expect(filterPulseItems(snapshot.items, "fires")).toHaveLength(0);
    expect(filterPulseItems(snapshot.items, "station")[0]?.category).toBe(
      "station"
    );
    expect(filterPulseItems(snapshot.items, "all")).toHaveLength(3);
  });

  it("keeps last-day quakes ahead of older week events", () => {
    const older = {
      ...quake,
      time: NOW - 3 * 24 * 60 * 60_000,
      magnitude: 6.1,
    };
    const recent = quakeItems([older, quake], NOW, () => "Tonga");
    expect(recent).toHaveLength(1);
    expect(recent[0]?.headline).toContain("2 hours ago");
    const weekOnly = quakeItems([older], NOW, () => "Tonga");
    expect(weekOnly).toHaveLength(1);
    expect(weekOnly[0]?.headline).toContain("3 days ago");
  });

  it("marks a failed feed unavailable and a quiet feed quiet", () => {
    const failed = quakeFeed(null, NOW, () => "Tonga");
    expect(failed.status).toBe("unavailable");
    expect(failed.items).toEqual([]);
    expect(failed.message).toBe(
      "The earthquake list is unavailable right now."
    );

    const quiet = stormFeed([]);
    expect(quiet.status).toBe("quiet");
    expect(quiet.message).toBe("No active storms right now.");

    const missingStation = stationFeed(undefined);
    expect(missingStation.status).toBe("unavailable");
    expect(missingStation.items).toEqual([]);

    const snapshot = buildPulseSnapshot(
      [failed, quiet, fireFeed(null), missingStation],
      NOW
    );
    expect(snapshot.items).toEqual([]);
    expect(notesForFilter(snapshot.feeds, "all")).toEqual([
      "The earthquake list is unavailable right now.",
      "No active storms right now.",
      "The fire map is unavailable right now.",
      "The space station location is unavailable right now.",
    ]);
    expect(notesForFilter(snapshot.feeds, "storms")).toEqual([
      "No active storms right now.",
    ]);
    const mixed = buildPulseSnapshot(
      [
        quakeFeed([quake], NOW, () => "Tonga"),
        stormFeed([]),
        fireFeed([]),
        stationFeed(null),
      ],
      NOW
    );
    expect(notesForFilter(mixed.feeds, "all", mixed.items.length > 0)).toEqual(
      []
    );
  });

  it("clusters fire hot spots and keeps named fires", () => {
    const points = Array.from({ length: 50 }, (_, index) => ({
      lat: -25 + (index % 5) * 0.1,
      lon: 133 + (index % 5) * 0.1,
    }));
    const clusters = topFireClusters(points);
    expect(clusters).toHaveLength(1);
    expect(clusters[0]?.count).toBe(50);

    const seeds = fireSeedsFromLoad({
      detections: points,
      perimeters: [
        {
          id: "park",
          name: "Park Fire",
          lat: 40.1,
          lon: -121.5,
          acres: 40_000,
        },
      ],
      nameAt: (lat) => (lat > 0 ? "California" : "Australia"),
    });
    expect(seeds.some((seed) => seed.name === "Park Fire")).toBe(true);
    expect(seeds.some((seed) => seed.place === "Australia")).toBe(true);
  });
});
