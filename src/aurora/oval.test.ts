import { describe, expect, it } from "vitest";
import {
  equatorwardGeographicLat,
  magneticLatitude,
  NORTH_MAGNETIC_POLE,
  ovalBand,
  ovalRing,
  STRONG_STORM_KP,
} from "./oval";

describe("aurora oval", () => {
  it("keeps a quiet oval close to the magnetic pole", () => {
    const quiet = ovalBand(1);
    expect(quiet.equatorward).toBeGreaterThan(63);
    expect(quiet.peak).toBeGreaterThan(quiet.equatorward);
    expect(quiet.poleward).toBeGreaterThan(quiet.peak);
    expect(quiet.brightness).toBeLessThan(0.62);
    expect(quiet.brightness).toBeGreaterThan(0.48);
  });

  it("pushes the oval toward the equator as activity rises", () => {
    const calm = ovalBand(2);
    const active = ovalBand(5);
    const storm = ovalBand(STRONG_STORM_KP);
    expect(active.equatorward).toBeLessThan(calm.equatorward);
    expect(storm.equatorward).toBeLessThan(active.equatorward);
    expect(storm.brightness).toBeGreaterThan(calm.brightness);
  });

  it("reaches farther south in a strong storm than on a calm night", () => {
    const calm = equatorwardGeographicLat(2, "north");
    const storm = equatorwardGeographicLat(STRONG_STORM_KP, "north");
    expect(storm).toBeLessThan(calm);
    const southCalm = equatorwardGeographicLat(2, "south");
    const southStorm = equatorwardGeographicLat(STRONG_STORM_KP, "south");
    expect(southStorm).toBeGreaterThan(southCalm);
  });

  it("puts Tromso nearer the north magnetic pole than Hobart", () => {
    const tromso = magneticLatitude(69.6492, 18.9553, NORTH_MAGNETIC_POLE);
    const hobart = magneticLatitude(-42.8821, 147.3272, NORTH_MAGNETIC_POLE);
    expect(tromso).toBeGreaterThan(60);
    expect(hobart).toBeLessThan(0);
  });

  it("samples a closed ring around the north pole", () => {
    const ring = ovalRing(4, "north", 24);
    expect(ring).toHaveLength(24);
    expect(ring.every((point) => point.lat > 40)).toBe(true);
  });
});
