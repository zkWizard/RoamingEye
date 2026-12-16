import { describe, expect, it } from "vitest";
import { subsolarPoint } from "../solar";
import {
  fireShowcase,
  nightSideView,
  snowShowcase,
  strongestStormView,
} from "./topicFly";

describe("nightSideView", () => {
  it("looks at the side opposite the sun", () => {
    const date = new Date("2026-12-16T18:00:00Z");
    const sun = subsolarPoint(date);
    const night = nightSideView(date);
    const lonGap = Math.abs(night.lon - sun.lon);
    const wrapped = Math.min(lonGap, 360 - lonGap);
    expect(wrapped).toBeCloseTo(180, 0);
    expect(night.lat).toBeCloseTo(-sun.lat, 1);
    expect(night.distance).toBeGreaterThan(1.5);
    expect(night.distance).toBeLessThan(2.8);
  });
});

describe("seasonal showcases", () => {
  it("sends December fires to Australia and July fires to the west of North America", () => {
    expect(fireShowcase(11).lat).toBeLessThan(0);
    expect(fireShowcase(11).lon).toBeGreaterThan(100);
    expect(fireShowcase(6).lat).toBeGreaterThan(30);
    expect(fireShowcase(6).lon).toBeLessThan(-100);
    expect(fireShowcase(3).lon).toBeLessThan(0);
  });

  it("sends December snow to the Alps and July snow to the south", () => {
    expect(snowShowcase(11).lat).toBeGreaterThan(40);
    expect(snowShowcase(11).lat).toBeLessThan(50);
    expect(snowShowcase(6).lat).toBeLessThan(0);
  });
});

describe("strongestStormView", () => {
  it("picks the storm with the strongest wind", () => {
    const view = strongestStormView([
      { name: "Ada", lat: 15, lon: -40, intensityKnots: 35 },
      { name: "Bea", lat: 20, lon: -70, intensityKnots: 90 },
    ]);
    expect(view).toEqual({ lat: 20, lon: -70, distance: 0.48 });
  });

  it("returns null when nothing is out there", () => {
    expect(strongestStormView([])).toBeNull();
  });
});
