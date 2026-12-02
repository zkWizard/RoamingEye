import { describe, expect, it } from "vitest";
import { feedById } from "./config";
import { REFRESH_MS, due, type Reading } from "./schedule";

const usgs = feedById("usgs");
const celestrak = feedById("celestrak");
if (!usgs || !celestrak) throw new Error("feeds missing");

function reading(at: number, settled: boolean): Reading {
  return settled
    ? { at, result: { ok: true, newestMs: at, quiet: false, detail: null } }
    : { at, result: { ok: false, failure: "network" } };
}

describe("feed check schedule", () => {
  it("checks a feed that has never been read", () => {
    expect(due(usgs, undefined, 1_000, "open")).toBe(true);
  });

  it("reuses a success for a few minutes", () => {
    const now = 10 * REFRESH_MS;
    expect(due(usgs, reading(now - 60_000, true), now, "open")).toBe(false);
    expect(due(usgs, reading(now - REFRESH_MS, true), now, "interval")).toBe(
      true
    );
  });

  it("retries a failure on the next open, and on a timer only after the window", () => {
    const now = 10 * REFRESH_MS;
    expect(due(usgs, reading(now - 1_000, false), now, "open")).toBe(true);
    expect(due(usgs, reading(now - 1_000, false), now, "interval")).toBe(false);
    expect(due(usgs, reading(now - REFRESH_MS, false), now, "interval")).toBe(
      true
    );
  });

  it("does not ask CelesTrak again inside two hours, even after a block", () => {
    const now = 10 * 60 * 60 * 1000;
    const blocked: Reading = {
      at: now - 60_000,
      result: { ok: false, failure: "blocked" },
    };
    expect(due(celestrak, blocked, now, "open")).toBe(false);
    expect(due(celestrak, blocked, now + 2 * 60 * 60 * 1000, "open")).toBe(
      true
    );
  });
});
