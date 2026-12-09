import { describe, expect, it } from "vitest";
import {
  ANSWER_MARKER_MAX_PX,
  ANSWER_MARKER_MIN_PX,
  RECENT_QUAKE_MS,
  answerMarkerPx,
  answerRingPx,
  biggestQuakeIndex,
  quakePulses,
} from "./quakeMarkers";

const HOUR = 60 * 60 * 1000;

describe("answer quake marker size", () => {
  it("grows with magnitude and stays inside the cinematic range", () => {
    expect(answerMarkerPx(4.5)).toBe(ANSWER_MARKER_MIN_PX);
    expect(answerMarkerPx(7.5)).toBe(ANSWER_MARKER_MAX_PX);
    expect(answerMarkerPx(8.4)).toBe(ANSWER_MARKER_MAX_PX);
    expect(answerMarkerPx(4.5)).toBeGreaterThanOrEqual(30);
    const low = answerMarkerPx(5);
    const mid = answerMarkerPx(6);
    const high = answerMarkerPx(6.5);
    expect(mid).toBeGreaterThan(low);
    expect(high).toBeGreaterThan(mid);
    expect(high - low).toBeGreaterThanOrEqual(12);
  });

  it("puts the ring outside the glow", () => {
    expect(answerRingPx(6.2)).toBeGreaterThan(answerMarkerPx(6.2));
  });

  it("treats a missing magnitude as the small mark", () => {
    expect(answerMarkerPx(Number.NaN)).toBe(ANSWER_MARKER_MIN_PX);
  });
});

describe("answer quake pulse and ring", () => {
  const now = Date.UTC(2026, 11, 9, 18, 0, 0);

  it("pulses only an event from the last hour", () => {
    expect(quakePulses(now - 10 * 60 * 1000, now)).toBe(true);
    expect(quakePulses(now - RECENT_QUAKE_MS, now)).toBe(true);
    expect(quakePulses(now - RECENT_QUAKE_MS - 1, now)).toBe(false);
    expect(quakePulses(now - 3 * HOUR, now)).toBe(false);
    expect(quakePulses(now + 60_000, now)).toBe(false);
    expect(quakePulses(Number.NaN, now)).toBe(false);
  });

  it("rings the largest magnitude and keeps the first of a tie", () => {
    expect(biggestQuakeIndex([4.8, 6.4, 5.5])).toBe(1);
    expect(biggestQuakeIndex([6.1, 6.1, 5])).toBe(0);
    expect(biggestQuakeIndex([5.2])).toBe(0);
  });
});
