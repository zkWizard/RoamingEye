import { describe, expect, it } from "vitest";
import {
  cameraDistanceForSpan,
  coastAim,
  fireDistance,
  stormDistance,
  sunriseDistance,
} from "./frame";

describe("cameraDistanceForSpan", () => {
  it("backs a small span off the old close zoom", () => {
    const close = cameraDistanceForSpan(8);
    const regional = cameraDistanceForSpan(24);
    expect(close).toBeGreaterThan(1.7);
    expect(regional).toBeGreaterThan(close);
    expect(regional).toBeLessThan(2.2);
  });

  it("caps a huge span under the phone whole-Earth snap", () => {
    expect(cameraDistanceForSpan(70)).toBeGreaterThan(2);
    expect(cameraDistanceForSpan(70)).toBeLessThan(2.2);
  });
});

describe("stormDistance", () => {
  it("reads the track instead of a fixed close zoom", () => {
    const tiny = stormDistance(0, 80, []);
    const wide = stormDistance(0, 80, [
      { lat: 14, lon: 80 },
      { lat: -6, lon: 92 },
    ]);
    expect(tiny).toBeGreaterThan(1.65);
    expect(tiny).toBeLessThan(1.8);
    expect(wide).toBeGreaterThan(tiny);
    expect(wide).toBeLessThan(2.2);
  });
});

describe("fireDistance", () => {
  it("keeps a country around the hot spots", () => {
    const distance = fireDistance(12);
    expect(distance).toBeGreaterThan(1.75);
    expect(distance).toBeLessThan(2.05);
  });
});

describe("sunriseDistance", () => {
  it("holds day and night across land", () => {
    const distance = sunriseDistance();
    expect(distance).toBeGreaterThan(2);
    expect(distance).toBeLessThan(2.2);
  });
});

describe("coastAim", () => {
  it("slides a sea storm toward the coast and keeps it nearby", () => {
    const aim = coastAim(0, 10, (_lat, lon) => lon < 0);
    expect(aim.lon).toBeLessThan(10);
    expect(aim.lon).toBeGreaterThan(0);
    expect(Math.abs(aim.lat)).toBeLessThan(8);
  });

  it("stays on a storm that is already over land", () => {
    expect(coastAim(-18, 47, () => true)).toEqual({ lat: -18, lon: 47 });
  });

  it("stays put when no coast is close", () => {
    expect(coastAim(-20, 80, () => false)).toEqual({ lat: -20, lon: 80 });
  });
});
