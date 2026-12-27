import { describe, expect, it } from "vitest";
import {
  GAME_MAX,
  HINT_MAX,
  PERFECT_KM,
  ROUND_MAX,
  distanceKm,
  maxPointsForRound,
  roundEmoji,
  scoreGuess,
  starGlyphs,
  starRating,
} from "./scoring";

describe("guess where scoring", () => {
  it("gives full points for a close guess", () => {
    expect(scoreGuess(0, false)).toBe(ROUND_MAX);
    expect(scoreGuess(PERFECT_KM, false)).toBe(ROUND_MAX);
    expect(scoreGuess(0, true)).toBe(HINT_MAX);
  });

  it("awards fewer points as the miss grows", () => {
    const near = scoreGuess(200, false);
    const mid = scoreGuess(1500, false);
    const far = scoreGuess(8000, false);
    expect(near).toBeGreaterThan(mid);
    expect(mid).toBeGreaterThan(far);
    expect(far).toBeGreaterThanOrEqual(0);
    expect(near).toBeLessThanOrEqual(ROUND_MAX);
  });

  it("still gives a country-scale miss a useful score", () => {
    expect(scoreGuess(800, false)).toBeGreaterThan(700);
    expect(scoreGuess(4000, false)).toBeGreaterThan(400);
    expect(scoreGuess(9000, false)).toBeGreaterThan(150);
  });

  it("lowers the ceiling after a hint", () => {
    expect(maxPointsForRound(false)).toBe(ROUND_MAX);
    expect(maxPointsForRound(true)).toBe(HINT_MAX);
    expect(scoreGuess(400, true)).toBeLessThan(scoreGuess(400, false));
  });

  it("never scores below zero or above the round max", () => {
    expect(scoreGuess(-10, false)).toBe(0);
    expect(scoreGuess(Number.NaN, false)).toBe(0);
    expect(scoreGuess(20_000, false)).toBeGreaterThanOrEqual(40);
    expect(scoreGuess(20_000, false)).toBeLessThanOrEqual(ROUND_MAX);
  });

  it("measures Paris to London at a familiar distance", () => {
    const km = distanceKm(48.8566, 2.3522, 51.5074, -0.1278);
    expect(km).toBeGreaterThan(330);
    expect(km).toBeLessThan(360);
  });

  it("maps totals to stars and a five round max of 5000", () => {
    expect(GAME_MAX).toBe(5000);
    expect(starRating(0)).toBe(0);
    expect(starRating(1600)).toBe(2);
    expect(starRating(3600)).toBe(4);
    expect(starRating(4800)).toBe(5);
    expect(starGlyphs(3)).toBe("★★★☆☆");
    expect(roundEmoji(950, false)).toBe("🟩");
    expect(roundEmoji(100, false)).toBe("⬛");
  });
});
