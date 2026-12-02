import { describe, expect, it } from "vitest";
import { decodeWindBinary, sampleWind } from "../src/live/wind/field.ts";
import { CONNECT_TIMEOUT_MS, buildWindField } from "./build-wind-field.mjs";

describe("build-wind-field", () => {
  it("encodes batched Open-Meteo rows into the file the client decodes", async () => {
    const grid = {
      lat0: 10,
      lon0: 20,
      dLat: 2.5,
      dLon: 2.5,
      nLat: 2,
      nLon: 2,
    };
    const fetchImpl = async (url) => {
      const lats =
        new URL(String(url)).searchParams.get("latitude")?.split(",") ?? [];
      const body = lats.map((_, index) => ({
        current: {
          time: "2026-11-22T05:45",
          temperature_2m: 16,
          wind_speed_10m: index === 0 ? 12.5 : 4,
          wind_direction_10m: index === 0 ? 225 : 0,
        },
      }));
      return new globalThis.Response(JSON.stringify(body), {
        headers: { "content-type": "application/json" },
      });
    };
    const encoded = await buildWindField(fetchImpl, grid);
    const field = decodeWindBinary(encoded.buffer, encoded.header);
    const sample = sampleWind(field, 10, 20);
    expect(field.header.source).toBe("open-meteo");
    expect(field.header.time).toBe("2026-11-22T05:45:00Z");
    expect(sample?.speed).toBeCloseTo(12.5, 1);
    expect(sample?.directionDeg).toBeCloseTo(225, 0);
  });

  it("retries a connect failure with backoff before encoding", async () => {
    expect(CONNECT_TIMEOUT_MS).toBeGreaterThanOrEqual(30_000);
    const grid = {
      lat0: 0,
      lon0: 0,
      dLat: 4,
      dLon: 4,
      nLat: 2,
      nLon: 2,
    };
    let calls = 0;
    const sleeps = [];
    const fetchImpl = async (url) => {
      calls += 1;
      if (calls < 3) {
        throw Object.assign(new Error("connect timeout after 30000ms"), {
          code: "UND_ERR_CONNECT_TIMEOUT",
        });
      }
      const lats =
        new URL(String(url)).searchParams.get("latitude")?.split(",") ?? [];
      const body = lats.map(() => ({
        current: {
          time: "2026-12-02T00:00",
          temperature_2m: 1,
          wind_speed_10m: 3,
          wind_direction_10m: 180,
        },
      }));
      return new globalThis.Response(JSON.stringify(body), {
        headers: {
          "content-type": "application/json",
          "x-ratelimit-cost": String(lats.length),
          "x-ratelimit-limit": "600",
          "x-ratelimit-remaining": "598",
          "x-ratelimit-window": "60",
        },
      });
    };
    const encoded = await buildWindField(fetchImpl, grid, {
      sleep: async (ms) => {
        sleeps.push(ms);
      },
    });
    expect(calls).toBe(3);
    expect(sleeps).toEqual([1000, 2000]);
    const field = decodeWindBinary(encoded.buffer, encoded.header);
    expect(field.header.nLat).toBe(2);
    expect(field.header.nLon).toBe(2);
    expect(field.header.dLon).toBe(4);
  });
});
