import { describe, expect, it } from "vitest";
import { sunDirection } from "../../lib/solar";
import {
  cityNightAmount,
  cityNightFactor,
  cityViewWeight,
  streetLightAmount,
  sunUpDot,
} from "./cityNight";

const MIDTOWN_LAT = 40.75;
const MIDTOWN_LON = -73.98;

function factorAt(iso: string, mpp = 2, pitch = 62): number {
  const sun = sunDirection(new Date(iso));
  return cityNightFactor(
    MIDTOWN_LAT,
    MIDTOWN_LON,
    sun.x,
    sun.y,
    sun.z,
    mpp,
    pitch
  );
}

describe("city night ground", () => {
  it("stays day for a June afternoon over Midtown", () => {
    expect(factorAt("2026-06-15T19:00:00Z")).toBe(0);
  });

  it("is full night at 10:30 pm in December", () => {
    expect(factorAt("2026-12-15T03:30:00Z")).toBe(1);
  });

  it("sits between day and night just after a December sunset", () => {
    const dusk = factorAt("2026-12-15T21:32:00Z");
    expect(dusk).toBeGreaterThan(0.55);
    expect(dusk).toBeLessThan(0.9);
  });

  it("ramps down smoothly as the sun climbs", () => {
    const dots = [-0.4, -0.1, 0, 0.05, 0.14, 0.5];
    const amounts = dots.map(cityNightAmount);
    for (let i = 1; i < amounts.length; i++) {
      expect(amounts[i]).toBeLessThanOrEqual(amounts[i - 1]);
    }
    expect(amounts[0]).toBe(1);
    expect(amounts[amounts.length - 1]).toBe(0);
  });

  it("ignores a top-down or far view", () => {
    expect(cityViewWeight(2, 0)).toBe(0);
    expect(cityViewWeight(2, 4)).toBe(0);
    expect(cityViewWeight(400, 62)).toBe(0);
    expect(factorAt("2026-12-15T03:30:00Z", 2, 0)).toBe(0);
    expect(factorAt("2026-12-15T03:30:00Z", 800, 62)).toBe(0);
  });

  it("is fully on for the close tilted view", () => {
    expect(cityViewWeight(8, 62)).toBe(1);
  });

  it("holds the lamps off until the ground has darkened", () => {
    expect(streetLightAmount(0)).toBe(0);
    expect(streetLightAmount(0.2)).toBe(0);
    expect(streetLightAmount(1)).toBe(1);
    expect(streetLightAmount(0.5)).toBeGreaterThan(0);
    expect(streetLightAmount(0.5)).toBeLessThan(1);
  });

  it("matches the globe's up vector at the equator and the pole", () => {
    expect(sunUpDot(0, 0, 1, 0, 0)).toBeCloseTo(1, 5);
    expect(sunUpDot(90, 0, 0, 1, 0)).toBeCloseTo(1, 5);
    expect(sunUpDot(0, 0, -1, 0, 0)).toBeCloseTo(-1, 5);
  });
});
