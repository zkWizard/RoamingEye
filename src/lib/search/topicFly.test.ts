import { describe, expect, it } from "vitest";
import { subsolarPoint } from "../solar";
import {
  fireShowcase,
  nightSideView,
  snowShowcase,
  snowCoverView,
  smokeDustView,
  snowWaterView,
  stormSearchView,
  lakeMeadWaterView,
  surfaceWaterView,
  wholeEarthView,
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

  it("pulls back for rain and night lights, and looks north for snow water", () => {
    expect(wholeEarthView().distance).toBeGreaterThan(2);
    expect(snowWaterView().lat).toBeGreaterThan(40);
    expect(snowWaterView().distance).toBeGreaterThanOrEqual(1.9);
    expect(snowWaterView().distance).toBeLessThan(2.2);
    expect(snowCoverView().lat).toBeGreaterThan(35);
    expect(snowCoverView().lon).toBeLessThan(-60);
    expect(snowCoverView().distance).toBeLessThan(2.2);
    expect(smokeDustView().lat).toBeGreaterThan(10);
    expect(smokeDustView().lon).toBeLessThan(-15);
    expect(smokeDustView().distance).toBeLessThan(2.2);
    expect(smokeDustView(true).lon).toBeLessThan(-22);
    expect(smokeDustView(true).lon).toBeGreaterThan(-28);
    expect(smokeDustView(true).distance).toBeLessThan(2.2);
  });

  it("opens Lake Michigan close enough that the lake reads", () => {
    const view = surfaceWaterView();
    expect(view.lat).toBeGreaterThan(42.5);
    expect(view.lat).toBeLessThan(45.5);
    expect(view.lon).toBeLessThan(-85.5);
    expect(view.lon).toBeGreaterThan(-88.5);
    expect(view.distance).toBeGreaterThan(1.4);
    expect(view.distance).toBeLessThan(1.7);
  });

  it("opens Lake Mead for a search that names that lake", () => {
    const view = lakeMeadWaterView();
    expect(view.lat).toBeGreaterThan(35.5);
    expect(view.lat).toBeLessThan(36.5);
    expect(view.lon).toBeLessThan(-114.2);
    expect(view.lon).toBeGreaterThan(-114.8);
    expect(view.distance).toBeGreaterThan(1.7);
    expect(view.distance).toBeLessThan(1.95);
  });
});

describe("stormSearchView", () => {
  it("frames the strongest storm wide enough to see land and the swirl", () => {
    const framed = stormSearchView([
      { name: "Ada", lat: 15, lon: -40, intensityKnots: 35 },
      { name: "Bea", lat: 20, lon: -70, intensityKnots: 90 },
    ]);
    expect(framed?.names[0]).toBe("Bea");
    expect(framed?.names).toContain("Ada");
    expect(framed?.view.distance).toBeGreaterThanOrEqual(1.4);
    expect(framed?.view.distance).toBeLessThanOrEqual(2.15);
    expect(framed?.view.lat).toBeGreaterThan(10);
    expect(framed?.view.lat).toBeLessThan(30);
    expect(framed?.view.lon).toBeLessThan(-30);
    expect(framed?.view.lon).toBeGreaterThan(-80);
  });

  it("leaves a storm in another ocean out of the frame", () => {
    const framed = stormSearchView([
      { name: "Bea", lat: 20, lon: -70, intensityKnots: 90 },
      { name: "Cara", lat: 15, lon: 140, intensityKnots: 40 },
    ]);
    expect(framed?.names).toEqual(["Bea"]);
  });

  it("holds the track and the cone, not only the centre", () => {
    const framed = stormSearchView([
      {
        name: "Bea",
        lat: 20,
        lon: -70,
        intensityKnots: 90,
        samples: [
          { lat: 18, lon: -75 },
          { lat: 28, lon: -60 },
        ],
      },
    ]);
    expect(framed?.view.lat).toBeGreaterThan(18);
    expect(framed?.view.lat).toBeLessThan(28);
    expect(framed?.view.distance).toBeGreaterThanOrEqual(1.4);
  });

  it("returns null when nothing is out there", () => {
    expect(stormSearchView([])).toBeNull();
  });
});
