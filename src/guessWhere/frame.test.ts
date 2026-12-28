import { describe, expect, it } from "vitest";
import { geodeticLatitude } from "../lib/geo";
import {
  frameReveal,
  guessPullbackDistance,
  midpoint,
  separationDegrees,
} from "./frame";

describe("guess where camera framing", () => {
  it("pulls farther back on a phone so more of Earth stays in view", () => {
    expect(guessPullbackDistance(true)).toBeGreaterThan(
      guessPullbackDistance(false)
    );
    expect(guessPullbackDistance(true)).toBeGreaterThan(5.4);
  });

  it("aims between the guess and the answer", () => {
    const mid = midpoint({ lat: 0, lon: 0 }, { lat: 0, lon: 20 });
    expect(mid.lat).toBeCloseTo(0, 5);
    expect(mid.lon).toBeGreaterThan(8);
    expect(mid.lon).toBeLessThan(12);
  });

  it("pulls back farther for a far miss", () => {
    const near = frameReveal(
      { lat: 48.8, lon: 2.3 },
      { lat: 48.9, lon: 2.4 },
      20,
      false
    );
    const far = frameReveal(
      { lat: 10, lon: 20 },
      { lat: -33, lon: 151 },
      16000,
      false
    );
    expect(far.distance).toBeGreaterThan(near.distance);
  });

  it("looks from the answer on a near opposite miss so Here stays off the limb", () => {
    const guess = { lat: 40, lon: -100 };
    const answer = { lat: -20, lon: 80 };
    const sep = separationDegrees(guess, answer);
    expect(sep).toBeGreaterThan(140);
    const framed = frameReveal(guess, answer, 16000, false);
    const mid = midpoint(guess, answer);
    const toAnswer = separationDegrees(
      { lat: geodeticLatitude(framed.lat), lon: framed.lon },
      answer
    );
    const midToAnswer = separationDegrees(
      { lat: geodeticLatitude(mid.lat), lon: mid.lon },
      answer
    );
    expect(toAnswer).toBeLessThan(midToAnswer);
    expect(toAnswer).toBeLessThan(50);
  });

  it("pulls farther back when the miss covers most of a hemisphere", () => {
    const near = frameReveal(
      { lat: 30, lon: 31 },
      { lat: 31, lon: 35 },
      400,
      true
    );
    const far = frameReveal(
      { lat: 35, lon: 139 },
      { lat: -13, lon: -72 },
      16000,
      true
    );
    expect(far.distance).toBeGreaterThan(near.distance);
    expect(far.distance).toBeGreaterThan(guessPullbackDistance(true));
  });

  it("aims at the midpoint without converting the globe latitude twice", () => {
    const guess = { lat: 40, lon: 10 };
    const answer = { lat: 50, lon: 10 };
    const mid = midpoint(guess, answer);
    const framed = frameReveal(guess, answer, 300, false);
    expect(framed.lat).toBeCloseTo(mid.lat, 5);
    expect(framed.lon).toBeCloseTo(mid.lon, 5);
  });

  it("keeps the phone reveal on the same aim as the desktop reveal", () => {
    const desk = frameReveal(
      { lat: 20, lon: 10 },
      { lat: 22, lon: 12 },
      300,
      false
    );
    const phone = frameReveal(
      { lat: 20, lon: 10 },
      { lat: 22, lon: 12 },
      300,
      true
    );
    expect(phone.lat).toBeCloseTo(desk.lat, 5);
    expect(phone.lon).toBeCloseTo(desk.lon, 5);
  });
});
