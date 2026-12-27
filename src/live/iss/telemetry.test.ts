import { describe, expect, it } from "vitest";
import { fallbackFix } from "./orbit";
import {
  parseLivePayload,
  parsePositionsPayload,
  readIssTelemetry,
} from "./telemetry";

const WHEN = Date.UTC(2026, 5, 15, 12, 0, 0);

describe("live station payload", () => {
  it("reads latitude, height, speed, and shadow", () => {
    const parsed = parseLivePayload(
      {
        latitude: 10.5,
        longitude: -140.2,
        altitude: 421,
        velocity: 27596,
        visibility: "eclipsed",
        timestamp: WHEN / 1000,
      },
      WHEN
    );
    expect(parsed?.fix.lat).toBe(10.5);
    expect(parsed?.fix.lon).toBe(-140.2);
    expect(parsed?.fix.altKm).toBe(421);
    expect(parsed?.fix.daylight).toBe(false);
    expect(parsed?.fix.live).toBe(true);
  });

  it("reads a pair of points so the path knows which way is next", () => {
    const parsed = parsePositionsPayload(
      [
        {
          latitude: 10,
          longitude: 20,
          altitude: 420,
          velocity: 27600,
          visibility: "daylight",
          timestamp: WHEN / 1000,
        },
        {
          latitude: 12,
          longitude: 22,
          altitude: 420,
          velocity: 27600,
          visibility: "daylight",
          timestamp: WHEN / 1000 + 45,
        },
      ],
      WHEN
    );
    expect(parsed?.nextLat).toBe(12);
    expect(parsed?.fix.daylight).toBe(true);
  });
});

describe("station telemetry fallback", () => {
  it("uses the spare path when the live feed is quiet", async () => {
    const result = await readIssTelemetry(WHEN, async () => {
      throw new Error("offline");
    });
    const spare = fallbackFix(WHEN, result.fix.daylight);
    expect(result.fix.live).toBe(false);
    expect(result.fix.lat).toBeCloseTo(spare.lat, 5);
    expect(result.fix.lon).toBeCloseTo(spare.lon, 5);
  });

  it("uses the spare path when the live feed returns a bad row", async () => {
    const result = await readIssTelemetry(WHEN, async () => {
      return new Response(JSON.stringify({ latitude: "nope" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });
    expect(result.fix.live).toBe(false);
    expect(Number.isFinite(result.fix.lat)).toBe(true);
  });

  it("gives up when the live feed hangs", async () => {
    const started = Date.now();
    const result = await readIssTelemetry(
      WHEN,
      (_input, init) =>
        new Promise((_resolve, reject) => {
          const signal = init?.signal;
          if (!signal) return;
          if (signal.aborted) {
            reject(new DOMException("aborted", "AbortError"));
            return;
          }
          signal.addEventListener(
            "abort",
            () => reject(new DOMException("aborted", "AbortError")),
            { once: true }
          );
        }),
      { timeoutMs: 40 }
    );
    expect(result.fix.live).toBe(false);
    expect(Date.now() - started).toBeLessThan(2000);
  });

  it("keeps a live point when the feed answers", async () => {
    const result = await readIssTelemetry(WHEN, async (input) => {
      const url = String(input);
      if (url.includes("/positions")) {
        return new Response(
          JSON.stringify([
            {
              latitude: -18.2,
              longitude: -150.4,
              altitude: 419,
              velocity: 27610,
              visibility: "daylight",
              timestamp: WHEN / 1000,
            },
            {
              latitude: -16.1,
              longitude: -147.8,
              altitude: 419,
              velocity: 27610,
              visibility: "daylight",
              timestamp: WHEN / 1000 + 45,
            },
          ]),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response("{}", { status: 500 });
    });
    expect(result.fix.live).toBe(true);
    expect(result.fix.lat).toBe(-18.2);
    expect(result.fix.lon).toBe(-150.4);
  });
});
