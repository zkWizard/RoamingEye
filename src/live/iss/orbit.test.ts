import { describe, expect, it } from "vitest";
import {
  ISS_INCLINATION_DEG,
  TRACK_AHEAD_MIN,
  alignPhase,
  fallbackFix,
  fallbackTrack,
  nearbyGround,
  upcomingTrack,
} from "./orbit";

const WHEN = Date.UTC(2026, 5, 15, 12, 0, 0);

describe("spare station path", () => {
  it("returns the same ground point for the same clock", () => {
    const a = fallbackFix(WHEN, true);
    const b = fallbackFix(WHEN, true);
    expect(a.lat).toBe(b.lat);
    expect(a.lon).toBe(b.lon);
    expect(a.altKm).toBe(408);
    expect(a.speedKmh).toBe(27600);
    expect(a.live).toBe(false);
  });

  it("stays inside the station latitude band", () => {
    for (let step = 0; step < 24; step += 1) {
      const fix = fallbackFix(WHEN + step * 8 * 60_000, true);
      expect(Math.abs(fix.lat)).toBeLessThanOrEqual(ISS_INCLINATION_DEG + 0.01);
      expect(fix.lon).toBeGreaterThanOrEqual(-180);
      expect(fix.lon).toBeLessThanOrEqual(180);
    }
  });

  it("moves over a few minutes", () => {
    const start = fallbackFix(WHEN, true);
    const later = fallbackFix(WHEN + 6 * 60_000, true);
    expect(nearbyGround(start, later, 0.2)).toBe(false);
  });
});

describe("upcoming orbital track", () => {
  it("draws one point a minute for the next 90 minutes", () => {
    const track = fallbackTrack(WHEN);
    expect(track).toHaveLength(TRACK_AHEAD_MIN + 1);
    expect(track[0]?.minutes).toBe(0);
    expect(track[track.length - 1]?.minutes).toBe(TRACK_AHEAD_MIN);
  });

  it("starts on the current spare position", () => {
    const now = fallbackFix(WHEN, true);
    const track = fallbackTrack(WHEN);
    expect(track[0]?.lat).toBeCloseTo(now.lat, 5);
    expect(track[0]?.lon).toBeCloseTo(now.lon, 5);
  });

  it("keeps neighbouring samples close, aside from the date line", () => {
    const track = fallbackTrack(WHEN);
    for (let i = 1; i < track.length; i += 1) {
      const prev = track[i - 1];
      const next = track[i];
      if (!prev || !next) continue;
      let dLon = next.lon - prev.lon;
      if (dLon > 180) dLon -= 360;
      if (dLon < -180) dLon += 360;
      expect(Math.hypot(next.lat - prev.lat, dLon)).toBeLessThan(8);
    }
  });

  it("rebuilds a live point and then walks 90 minutes ahead", () => {
    const live = { lat: 12.4, lon: -140.2 };
    const phase = alignPhase(
      live.lat,
      live.lon,
      live.lat + 0.4,
      WHEN,
      421,
      27590
    );
    const track = upcomingTrack(phase, WHEN);
    expect(track[0]?.lat).toBeCloseTo(live.lat, 1);
    expect(Math.abs((track[0]?.lon ?? 0) - live.lon)).toBeLessThan(0.2);
    expect(track).toHaveLength(91);
    const end = track[90];
    expect(end).toBeDefined();
    expect(nearbyGround(live, end ?? live, 5)).toBe(false);
  });
});
