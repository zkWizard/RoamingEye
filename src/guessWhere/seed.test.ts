import { describe, expect, it } from "vitest";
import { GUESS_PLACES } from "./bank";
import {
  dailyRandom,
  hashSeed,
  localDateKey,
  mulberry32,
  pickDailyPlaces,
  pickEndlessPlaces,
  pickUnique,
} from "./seed";

describe("guess where daily seed", () => {
  it("uses the local calendar date", () => {
    const date = new Date(2026, 11, 20, 23, 15);
    expect(localDateKey(date)).toBe("2026-12-20");
  });

  it("hashes the same text to the same seed", () => {
    expect(hashSeed("guess-where:2026-12-20")).toBe(
      hashSeed("guess-where:2026-12-20")
    );
    expect(hashSeed("guess-where:2026-12-20")).not.toBe(
      hashSeed("guess-where:2026-12-21")
    );
  });

  it("replays the same sequence from the same seed", () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it("picks the same five places for the same local day", () => {
    const day = new Date(2026, 11, 20, 8, 0);
    const again = new Date(2026, 11, 20, 21, 30);
    const first = pickDailyPlaces(GUESS_PLACES, day).map((place) => place.id);
    const second = pickDailyPlaces(GUESS_PLACES, again).map(
      (place) => place.id
    );
    expect(first).toEqual(second);
    expect(new Set(first).size).toBe(5);
  });

  it("usually changes the five places on the next day", () => {
    const today = pickDailyPlaces(GUESS_PLACES, new Date(2026, 11, 20)).map(
      (place) => place.id
    );
    const tomorrow = pickDailyPlaces(GUESS_PLACES, new Date(2026, 11, 21)).map(
      (place) => place.id
    );
    expect(today).not.toEqual(tomorrow);
  });

  it("keeps endless picks unique", () => {
    const random = dailyRandom(new Date(2026, 0, 1));
    const picked = pickEndlessPlaces(GUESS_PLACES, random);
    expect(picked).toHaveLength(5);
    expect(new Set(picked.map((place) => place.id)).size).toBe(5);
  });

  it("refuses a bank smaller than the round count", () => {
    expect(() => pickUnique(["a", "b"], 5, Math.random)).toThrow();
  });
});
