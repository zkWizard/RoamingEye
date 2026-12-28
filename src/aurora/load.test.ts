import { describe, expect, it } from "vitest";
import { fallbackKp } from "./fallback";
import { viewingChance } from "./forecast";
import { loadAuroraForecast, OVATION_URL } from "./load";
import { parseKp, parseOvation } from "./parse";
import { VIEWING_SPOTS } from "./spots";

const KP_FEED = [
  { time_tag: "2026-12-20T00:00:00", Kp: 1.33 },
  { time_tag: "2026-12-20T03:00:00", Kp: 4.67 },
];

const OVATION = {
  "Observation Time": "2026-12-20T09:03:00Z",
  coordinates: [
    [0, 67, 12],
    [10, 60, 9],
    [20, 50, 2],
    [0, -64, 11],
  ],
};

describe("aurora fallback", () => {
  it("keeps a typical night in the calm to moderate range", () => {
    const kp = fallbackKp(new Date("2026-12-20T21:00:00Z"));
    expect(kp).toBeGreaterThanOrEqual(2);
    expect(kp).toBeLessThanOrEqual(3.4);
  });

  it("uses the typical night when the live feeds fail", async () => {
    const forecast = await loadAuroraForecast({
      online: () => true,
      now: () => new Date("2026-06-15T12:00:00Z"),
      fetchJson: async () => {
        throw new Error("timeout");
      },
    });
    expect(forecast.source).toBe("fallback");
    expect(forecast.spots).toHaveLength(8);
    expect(forecast.tonightKnown).toBe(false);
    expect(forecast.ratingLine).toBe("Tonight is unknown");
    expect(forecast.summary.length).toBeGreaterThan(20);
  });

  it("uses the typical night when the browser is offline", async () => {
    const forecast = await loadAuroraForecast({
      online: () => false,
      now: () => new Date("2026-03-20T22:00:00Z"),
      fetchJson: async () => KP_FEED,
    });
    expect(forecast.source).toBe("fallback");
  });

  it("reads a live Kp feed when NOAA answers", async () => {
    const forecast = await loadAuroraForecast({
      online: () => true,
      fetchJson: async (url) => {
        if (url === OVATION_URL) return OVATION;
        return KP_FEED;
      },
    });
    expect(forecast.source).toBe("live");
    expect(forecast.kp).toBeGreaterThanOrEqual(4.67);
    expect(forecast.spots[0]?.spot.name).toBe("Tromso");
  });
});

describe("aurora parsers and spots", () => {
  it("reads the latest Kp row", () => {
    expect(parseKp(KP_FEED)).toEqual({
      kp: 4.67,
      observedAt: "2026-12-20T03:00:00",
    });
    expect(parseKp([])).toBeNull();
  });

  it("reads OVATION glow edges", () => {
    const parsed = parseOvation(OVATION);
    expect(parsed?.northEdge).toBe(60);
    expect(parsed?.southEdge).toBe(-64);
    expect(parsed?.peak).toBe(12);
  });

  it("gives far north spots a better chance than Hobart on a quiet night", () => {
    const tromso = VIEWING_SPOTS.find((spot) => spot.id === "tromso");
    const hobart = VIEWING_SPOTS.find((spot) => spot.id === "hobart");
    expect(tromso && viewingChance(2, tromso)).not.toBe("Unlikely");
    expect(hobart && viewingChance(2, hobart)).toBe("Unlikely");
  });
});
