import { describe, expect, it } from "vitest";
import { pulseFeedsAllFailed } from "./aggregate";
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

  it("paints a finished feed before a hung feed times out", async () => {
    const seen: number[] = [];
    const snapshot = await loadPulseSnapshot(
      {
        ...quietLoaders,
        timeoutMs: 40,
        loadQuakes: async () => [
          {
            lat: -21.1,
            lon: -175.2,
            magnitude: 5.4,
            time: NOW - 2 * 60 * 60_000,
            place: "Tonga",
          },
        ],
        loadStorms: () => new Promise(() => undefined),
      },
      {
        onPartial: (partial) => {
          seen.push(partial.items.length);
        },
      }
    );
    expect(seen.some((count) => count > 0)).toBe(true);
    expect(snapshot.items.some((item) => item.category === "quake")).toBe(true);
    expect(
      snapshot.feeds.find((feed) => feed.category === "storm")?.status
    ).toBe("unavailable");
  });

  it("renames a fire and the station when the first place was Earth", async () => {
    const snapshot = await loadPulseSnapshot({
      now: () => NOW,
      nameAt: () => ({ place: "Mali", onLand: true }),
      loadQuakes: async () => [],
      loadStorms: async () => [
        {
          id: "s1",
          name: "",
          kind: "",
          lat: 12.6,
          lon: -8,
          place: { place: "Earth", onLand: false },
        },
      ],
      loadFires: async () => [
        {
          id: "f1",
          name: null,
          lat: 12.6,
          lon: -8,
          place: "Earth",
          count: 80,
        },
      ],
      loadVolcanoes: async () => [],
      loadStation: async () => ({
        lat: 12.6,
        lon: -8,
        place: "Earth",
      }),
    });
    expect(
      snapshot.items.find((item) => item.category === "fire")?.headline
    ).toBe("Fires burning in Mali");
    expect(
      snapshot.items.find((item) => item.category === "storm")?.headline
    ).toBe("Active storm near Mali");
    expect(
      snapshot.items.find((item) => item.category === "station")?.headline
    ).toBe("Space Station passing over Mali right now");
    expect(snapshot.items.some((item) => item.headline.includes("Earth"))).toBe(
      false
    );
  });

  it("marks every hung feed unavailable instead of waiting forever", async () => {
    const hang = () => new Promise<never>(() => undefined);
    const snapshot = await loadPulseSnapshot({
      ...quietLoaders,
      timeoutMs: 30,
      loadQuakes: hang,
      loadStorms: hang,
      loadFires: hang,
      loadVolcanoes: hang,
      loadStation: hang,
    });
    expect(pulseFeedsAllFailed(snapshot)).toBe(true);
    expect(snapshot.items).toEqual([]);
  });
});
