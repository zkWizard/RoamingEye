import { afterEach, describe, expect, it, vi } from "vitest";
import { decodeWindBinary, sampleWind } from "../src/live/wind/field.ts";
import {
  CONNECT_TIMEOUT_MS,
  OPEN_METEO_RETRY_AFTER_CAP_MS,
  buildWindField,
  formatOpenMeteoRetryLog,
  isRetryableOpenMeteoFailure,
  openMeteoRetryDelayMs,
} from "./build-wind-field.mjs";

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
    expect(sleeps).toEqual([10_000, 30_000]);
    const field = decodeWindBinary(encoded.buffer, encoded.header);
    expect(field.header.nLat).toBe(2);
    expect(field.header.nLon).toBe(2);
    expect(field.header.dLon).toBe(4);
  });
});

const SMALL_GRID = {
  lat0: 0,
  lon0: 0,
  dLat: 4,
  dLon: 4,
  nLat: 2,
  nLon: 2,
};

function windResponse(url, status = 200, headers = {}) {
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
  return new globalThis.Response(status === 200 ? JSON.stringify(body) : "no", {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

describe("open-meteo retry", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("classifies only timeouts, network errors, 429, and 5xx as retryable", () => {
    expect(
      isRetryableOpenMeteoFailure(
        Object.assign(new Error("Connect Timeout Error"), {
          name: "ConnectTimeoutError",
          code: "UND_ERR_CONNECT_TIMEOUT",
        })
      )
    ).toBe(true);
    expect(
      isRetryableOpenMeteoFailure(
        Object.assign(new TypeError("fetch failed"), {
          cause: Object.assign(new Error("Connect Timeout Error"), {
            code: "UND_ERR_CONNECT_TIMEOUT",
          }),
        })
      )
    ).toBe(true);
    expect(
      isRetryableOpenMeteoFailure(
        Object.assign(new Error("socket hang up"), { code: "ECONNRESET" })
      )
    ).toBe(true);
    expect(
      isRetryableOpenMeteoFailure(
        Object.assign(new Error("Open-Meteo response timeout after 60000ms"), {
          code: "UND_ERR_BODY_TIMEOUT",
        })
      )
    ).toBe(true);
    expect(
      isRetryableOpenMeteoFailure(
        Object.assign(new Error("Open-Meteo HTTP 429"), { status: 429 })
      )
    ).toBe(true);
    expect(
      isRetryableOpenMeteoFailure(
        Object.assign(new Error("Open-Meteo HTTP 503"), { status: 503 })
      )
    ).toBe(true);
    expect(
      isRetryableOpenMeteoFailure(
        Object.assign(new Error("Open-Meteo HTTP 408"), { status: 408 })
      )
    ).toBe(true);
    expect(
      isRetryableOpenMeteoFailure(
        Object.assign(new Error("Open-Meteo HTTP 400"), { status: 400 })
      )
    ).toBe(false);
    expect(
      isRetryableOpenMeteoFailure(
        Object.assign(new Error("Open-Meteo HTTP 404"), { status: 404 })
      )
    ).toBe(false);
    expect(
      isRetryableOpenMeteoFailure(new Error("Open-Meteo returned 1 of 2 rows"))
    ).toBe(false);
    expect(
      isRetryableOpenMeteoFailure(new SyntaxError("Unexpected token"))
    ).toBe(false);
  });

  it("waits 10s then 30s, or Retry-After when the header is usable", () => {
    expect(openMeteoRetryDelayMs(1, null)).toEqual({
      ms: 10_000,
      source: "backoff",
    });
    expect(openMeteoRetryDelayMs(2, undefined)).toEqual({
      ms: 30_000,
      source: "backoff",
    });
    expect(openMeteoRetryDelayMs(1, "45")).toEqual({
      ms: 45_000,
      source: "retry-after",
    });
    expect(openMeteoRetryDelayMs(1, "0")).toEqual({
      ms: 0,
      source: "retry-after",
    });
    const now = Date.parse("2026-12-02T03:10:00Z");
    expect(
      openMeteoRetryDelayMs(1, "Wed, 02 Dec 2026 03:10:25 GMT", now)
    ).toEqual({ ms: 25_000, source: "retry-after" });
    expect(openMeteoRetryDelayMs(1, "not-a-date")).toEqual({
      ms: 10_000,
      source: "backoff",
    });
    expect(openMeteoRetryDelayMs(1, "600")).toEqual({
      ms: OPEN_METEO_RETRY_AFTER_CAP_MS,
      source: "retry-after",
      cappedFromMs: 600_000,
    });
    const logged = formatOpenMeteoRetryLog(
      1,
      3,
      new Error("connect timeout after 30000ms"),
      { ms: 10_000, source: "backoff" }
    );
    expect(logged).toBe(
      "Open-Meteo attempt 1 of 3 failed (connect timeout after 30000ms). Retrying in 10s."
    );
  });

  it("does not send a second request when the first response succeeds", async () => {
    let calls = 0;
    const sleeps = [];
    const fetchImpl = async (url) => {
      calls += 1;
      return windResponse(url);
    };
    await buildWindField(fetchImpl, SMALL_GRID, {
      sleep: async (ms) => {
        sleeps.push(ms);
      },
    });
    expect(calls).toBe(1);
    expect(sleeps).toEqual([]);
  });

  it("retries a network error once, then keeps the successful body", async () => {
    let calls = 0;
    const sleeps = [];
    const fetchImpl = async (url) => {
      calls += 1;
      if (calls === 1) {
        throw Object.assign(new Error("socket hang up"), {
          code: "ECONNRESET",
        });
      }
      return windResponse(url);
    };
    await buildWindField(fetchImpl, SMALL_GRID, {
      sleep: async (ms) => {
        sleeps.push(ms);
      },
    });
    expect(calls).toBe(2);
    expect(sleeps).toEqual([10_000]);
  });

  it("waits for Retry-After on HTTP 429, then does not request again", async () => {
    let calls = 0;
    const sleeps = [];
    const logs = [];
    vi.spyOn(console, "log").mockImplementation((message) => {
      logs.push(String(message));
    });
    const fetchImpl = async (url) => {
      calls += 1;
      if (calls === 1) return windResponse(url, 429, { "retry-after": "45" });
      return windResponse(url);
    };
    await buildWindField(fetchImpl, SMALL_GRID, {
      sleep: async (ms) => {
        sleeps.push(ms);
      },
    });
    expect(calls).toBe(2);
    expect(sleeps).toEqual([45_000]);
    expect(logs).toEqual([
      "Open-Meteo attempt 1 of 3 failed (Open-Meteo HTTP 429). Retrying in 45s (Retry-After).",
    ]);
  });

  it("retries HTTP 502 on the 10s schedule", async () => {
    let calls = 0;
    const sleeps = [];
    const fetchImpl = async (url) => {
      calls += 1;
      if (calls === 1) return windResponse(url, 502);
      return windResponse(url);
    };
    await buildWindField(fetchImpl, SMALL_GRID, {
      sleep: async (ms) => {
        sleeps.push(ms);
      },
    });
    expect(calls).toBe(2);
    expect(sleeps).toEqual([10_000]);
  });

  it("caps a long Retry-After and says so in the log", async () => {
    let calls = 0;
    const sleeps = [];
    const logs = [];
    vi.spyOn(console, "log").mockImplementation((message) => {
      logs.push(String(message));
    });
    const fetchImpl = async (url) => {
      calls += 1;
      if (calls === 1) return windResponse(url, 503, { "retry-after": "600" });
      return windResponse(url);
    };
    await buildWindField(fetchImpl, SMALL_GRID, {
      sleep: async (ms) => {
        sleeps.push(ms);
      },
    });
    expect(calls).toBe(2);
    expect(sleeps).toEqual([OPEN_METEO_RETRY_AFTER_CAP_MS]);
    expect(logs).toEqual([
      "Open-Meteo attempt 1 of 3 failed (Open-Meteo HTTP 503). Retrying in 120s (Retry-After 600s, capped).",
    ]);
  });

  it("does not retry HTTP 400 or a body that is not the grid", async () => {
    let calls = 0;
    const sleeps = [];
    const fetchImpl = async (url) => {
      calls += 1;
      return windResponse(url, 400);
    };
    await expect(
      buildWindField(fetchImpl, SMALL_GRID, {
        sleep: async (ms) => {
          sleeps.push(ms);
        },
      })
    ).rejects.toThrow(/^Open-Meteo HTTP 400$/);
    expect(calls).toBe(1);
    expect(sleeps).toEqual([]);

    calls = 0;
    const badBody = async () => {
      calls += 1;
      return new globalThis.Response("not-json", {
        status: 200,
        headers: { "content-type": "text/plain" },
      });
    };
    await expect(
      buildWindField(badBody, SMALL_GRID, {
        sleep: async (ms) => {
          sleeps.push(ms);
        },
      })
    ).rejects.toThrow(/Unexpected token|not valid JSON|JSON/);
    expect(calls).toBe(1);
    expect(sleeps).toEqual([]);
  });

  it("stops after 3 connect timeouts and names the last error", async () => {
    let calls = 0;
    const sleeps = [];
    const logs = [];
    vi.spyOn(console, "log").mockImplementation((message) => {
      logs.push(String(message));
    });
    const fetchImpl = async () => {
      calls += 1;
      throw Object.assign(new Error("connect timeout after 30000ms"), {
        code: "UND_ERR_CONNECT_TIMEOUT",
      });
    };
    await expect(
      buildWindField(fetchImpl, SMALL_GRID, {
        sleep: async (ms) => {
          sleeps.push(ms);
        },
      })
    ).rejects.toThrow(
      "Open-Meteo failed after 3 attempts: connect timeout after 30000ms"
    );
    expect(calls).toBe(3);
    expect(sleeps).toEqual([10_000, 30_000]);
    expect(logs).toEqual([
      "Open-Meteo attempt 1 of 3 failed (connect timeout after 30000ms). Retrying in 10s.",
      "Open-Meteo attempt 2 of 3 failed (connect timeout after 30000ms). Retrying in 30s.",
      "Open-Meteo attempt 3 of 3 failed (connect timeout after 30000ms). No retries left.",
    ]);
  });
});
