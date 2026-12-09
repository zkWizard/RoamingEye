import { describe, expect, it } from "vitest";
import { DRAPE_EXIT_DISTANCE } from "../lib/terrainView";
import { countryLabelOpacity, oceanLabelOpacity } from "../lib/atlasBorders";
import {
  answerFitHalfDeg,
  BASE_GLOBE_DEG_PER_PIXEL,
  clusterPhrase,
  coarseDegreesForLayer,
  frameQuakeAnswer,
  LABEL_FRAME_FAR,
  LABEL_FRAME_NEAR,
  namesReadableAt,
  quakeAnswerCluster,
  quakeArc,
  quakeFacing,
  sharpImageryDistance,
  type QuakeFrameView,
} from "./quakeFrame";

const OPEN: QuakeFrameView = {
  fovDeg: 45,
  aspect: 1440 / 900,
  occlude: { top: 0.12, right: 0.28, bottom: 0.18, left: 0.02 },
  padding: 0.04,
  heightPx: 900,
  coarseDegPerPixel: BASE_GLOBE_DEG_PER_PIXEL,
};

const PHONE: QuakeFrameView = {
  fovDeg: 45,
  aspect: 390 / 844,
  occlude: { top: 0.26, right: 0.02, bottom: 0.28, left: 0.06 },
  padding: 0.04,
  heightPx: 844,
  coarseDegPerPixel: BASE_GLOBE_DEG_PER_PIXEL,
};

const WORLD = [
  { lat: 51.57, lon: 176.41 },
  { lat: -5.3, lon: 151.74 },
  { lat: -17.15, lon: -172.64 },
  { lat: -8.34, lon: 116.72 },
  { lat: -7.44, lon: 128.17 },
  { lat: -12.4, lon: 166.98 },
  { lat: -2.71, lon: 68.66 },
  { lat: -16.69, lon: -173.5 },
  { lat: 0.06, lon: 123.64 },
  { lat: 38.26, lon: 21.29 },
  { lat: 49.34, lon: 155.95 },
  { lat: -20.71, lon: -65.29 },
];

describe("sharpImageryDistance", () => {
  it("keeps greenery outside the close-up smear and the terrain drape", () => {
    const distance = sharpImageryDistance(BASE_GLOBE_DEG_PER_PIXEL, 900);
    expect(distance).toBeGreaterThanOrEqual(DRAPE_EXIT_DISTANCE);
    expect(distance).toBeGreaterThan(2.2);
    expect(distance).toBeLessThan(4);
  });

  it("backs off further when the layer's own grid is coarser than the base", () => {
    const greenery = sharpImageryDistance(BASE_GLOBE_DEG_PER_PIXEL, 900);
    const coarse = sharpImageryDistance(0.5, 900);
    expect(coarse).toBeGreaterThan(greenery);
  });

  it("treats greenery as the orbital base, not the 1 km grid", () => {
    expect(coarseDegreesForLayer("ndvi")).toBeCloseTo(BASE_GLOBE_DEG_PER_PIXEL);
    expect(coarseDegreesForLayer("airtemp")).toBeGreaterThan(
      BASE_GLOBE_DEG_PER_PIXEL
    );
  });
});

describe("frameQuakeAnswer", () => {
  it("does not fly when the window is empty", () => {
    expect(frameQuakeAnswer([], OPEN)).toBeNull();
  });

  it("holds a single quake where a country or sea name still reads", () => {
    const floor = sharpImageryDistance(OPEN.coarseDegPerPixel, OPEN.heightPx);
    const pose = frameQuakeAnswer([{ lat: 2, lon: 128 }], OPEN);
    expect(pose).not.toBeNull();
    expect(pose!.distance).toBeGreaterThanOrEqual(floor - 1e-6);
    expect(pose!.distance).toBeGreaterThanOrEqual(LABEL_FRAME_NEAR - 1e-6);
    expect(pose!.distance).toBeLessThanOrEqual(LABEL_FRAME_FAR + 0.05);
    expect(namesReadableAt(pose!.distance)).toBe(true);
    expect(
      Math.max(
        countryLabelOpacity(pose!.distance),
        oceanLabelOpacity(pose!.distance)
      )
    ).toBeGreaterThanOrEqual(0.6);
  });

  it("frames a spread of quakes at least as far as one quake", () => {
    const one = frameQuakeAnswer([{ lat: 0, lon: 120 }], OPEN);
    const many = frameQuakeAnswer(
      [
        { lat: -30, lon: 140 },
        { lat: 35, lon: 140 },
        { lat: 10, lon: 100 },
        { lat: 5, lon: 170 },
      ],
      OPEN
    );
    expect(many!.distance).toBeGreaterThanOrEqual(one!.distance - 1e-6);
  });

  it("faces a date-line cluster, not the empty ocean opposite it", () => {
    const arc = quakeArc([
      { lat: -5, lon: 175 },
      { lat: 8, lon: -175 },
    ]);
    expect(arc!.span).toBeLessThan(30);
    expect(Math.abs(arc!.midLon)).toBeGreaterThan(150);
    const pose = frameQuakeAnswer(
      [
        { lat: -5, lon: 175 },
        { lat: 8, lon: -175 },
      ],
      OPEN
    );
    expect(Math.abs(pose!.lon)).toBeGreaterThan(90);
  });

  it("faces the crowded side when the day's quakes wrap the Earth", () => {
    const today = WORLD;
    const facing = quakeFacing(today);
    expect(facing).not.toBeNull();
    expect(facing!.members.length).toBeGreaterThanOrEqual(8);
    expect(facing!.members.length).toBeLessThan(today.length);
    expect(facing!.lon).toBeGreaterThan(100);
    expect(
      facing!.members.some((point) => point.lat > 30 && point.lon < 40)
    ).toBe(false);
    expect(
      facing!.members.some((point) => point.lon < -60 && point.lon > -90)
    ).toBe(false);
    const pose = frameQuakeAnswer(today, OPEN);
    expect(pose!.lon).toBeGreaterThan(90);
    expect(pose!.distance).toBeGreaterThan(2.2);
  });

  it("frames a phone on the densest group that fits the open band", () => {
    expect(answerFitHalfDeg(PHONE)).toBeGreaterThan(8);
    expect(answerFitHalfDeg(PHONE)).toBeLessThan(24);
    expect(answerFitHalfDeg(OPEN)).toBeGreaterThan(answerFitHalfDeg(PHONE));
    expect(answerFitHalfDeg(OPEN)).toBeLessThan(48);
    const phone = quakeAnswerCluster(WORLD, PHONE);
    const desk = quakeAnswerCluster(WORLD, OPEN);
    expect(phone).not.toBeNull();
    expect(desk).not.toBeNull();
    expect(phone!.radiusDeg).toBeLessThanOrEqual(answerFitHalfDeg(PHONE) + 1);
    expect(desk!.radiusDeg).toBeLessThanOrEqual(answerFitHalfDeg(OPEN) + 1);
    expect(phone!.lon).toBeGreaterThan(100);
    const pose = frameQuakeAnswer(WORLD, PHONE);
    const floor = sharpImageryDistance(PHONE.coarseDegPerPixel, PHONE.heightPx);
    expect(pose!.distance).toBeGreaterThanOrEqual(floor - 1e-6);
    expect(pose!.distance).toBeLessThanOrEqual(LABEL_FRAME_FAR + 0.05);
    expect(namesReadableAt(pose!.distance)).toBe(true);
    expect(pose!.lon).toBeGreaterThan(90);
    expect(Math.abs(pose!.lat)).toBeLessThan(40);
  });

  it("keeps a laptop group inside the same name band", () => {
    const pose = frameQuakeAnswer(WORLD, OPEN);
    expect(pose!.distance).toBeGreaterThanOrEqual(LABEL_FRAME_NEAR - 1e-6);
    expect(pose!.distance).toBeLessThanOrEqual(LABEL_FRAME_FAR + 0.05);
    expect(namesReadableAt(pose!.distance)).toBe(true);
    expect(countryLabelOpacity(pose!.distance)).toBeGreaterThanOrEqual(0.6);
  });
});

describe("clusterPhrase", () => {
  it("names a shared region, then a coarse place", () => {
    expect(
      clusterPhrase([
        { lat: -6, lon: 120, place: "10 km S of Padang, Indonesia" },
        { lat: -5, lon: 122, place: "20 km N of Palu, Indonesia" },
        { lat: -7, lon: 118, place: "offshore" },
      ])
    ).toBe("around Indonesia");
    expect(
      clusterPhrase([
        { lat: 38, lon: 142 },
        { lat: 40, lon: 143 },
      ])
    ).toBe("around Japan");
    expect(
      clusterPhrase([
        { lat: 0, lon: 170 },
        { lat: 2, lon: 168 },
      ])
    ).toBe("in the Pacific");
  });
});
