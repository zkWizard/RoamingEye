import { describe, expect, it } from "vitest";
import { loadPulseSnapshot } from "./load";

const NOW = Date.parse("2026-12-20T12:00:00Z");

const quietLoaders = {
  now: () => NOW,
  nameAt: () => ({ place: "Earth", onLand: false }),
  loadQuakes: async () => [],
  loadStorms: async () => [],
  loadFires: async () => [],
  loadVolcanoes: async () => [],
  loadStation: async () => null,
};

describe("happening now feed loading", () => {
  it("aggregates successful live loaders into one snapshot", async () => {
    const snapshot = await loadPulseSnapshot({
      now: () => NOW,
      nameAt: () => ({ place: "Tonga", onLand: true }),
      loadQuakes: async () => [
        {
          lat: -21.1,
          lon: -175.2,
          magnitude: 5.4,
          time: NOW - 2 * 60 * 60_000,
          place: "Tonga",
        },
      ],
      loadStorms: async () => [
        {
          id: "s1",
          name: "",
          kind: "",
          lat: -18.8,
          lon: 47.5,
          place: { place: "Madagascar", onLand: true },
        },
      ],
      loadFires: async () => [
        {
          id: "f1",
          name: null,
          lat: -25,
          lon: 133,
          place: "Australia",
          count: 80,
        },
      ],
      loadVolcanoes: async () => [
        {
          id: "EONET_1",
          name: "Karangtang",
          place: "Indonesia",
          lat: 2.78,
          lon: 125.4,
          time: NOW - 2 * 24 * 60 * 60_000,
        },
      ],
      loadStation: async () => ({
        lat: -12,
        lon: -15,
        place: "Atlantic Ocean",
      }),
    });
    expect(snapshot.updatedAt).toBe(NOW);
    expect(snapshot.items).toHaveLength(5);
    expect(snapshot.feeds.every((feed) => feed.status === "ok")).toBe(true);
  });

  it("marks a thrown loader unavailable and keeps the other feeds", async () => {
    const snapshot = await loadPulseSnapshot({
      ...quietLoaders,
      loadQuakes: async () => {
        throw new Error("usgs down");
      },
      loadFires: async () => {
        throw new Error("viirs down");
      },
      loadVolcanoes: async () => {
        throw new Error("eonet down");
      },
    });
    const byCategory = Object.fromEntries(
      snapshot.feeds.map((feed) => [feed.category, feed])
    );
    expect(byCategory.quake?.status).toBe("unavailable");
    expect(byCategory.quake?.message).toBe(
      "The earthquake list is unavailable right now."
    );
    expect(byCategory.storm?.status).toBe("quiet");
    expect(byCategory.storm?.message).toBe("No active storms right now.");
    expect(byCategory.fire?.status).toBe("unavailable");
    expect(byCategory.volcano?.status).toBe("unavailable");
    expect(byCategory.volcano?.message).toBe(
      "The volcano list is unavailable right now."
    );
    expect(byCategory.station?.status).toBe("quiet");
    expect(snapshot.items).toEqual([]);
  });

  it("does not invent rows when every feed is quiet", async () => {
    const snapshot = await loadPulseSnapshot(quietLoaders);
    expect(snapshot.items).toEqual([]);
    expect(snapshot.feeds.map((feed) => feed.status)).toEqual([
      "quiet",
      "quiet",
      "quiet",
      "quiet",
      "quiet",
    ]);
  });
});
