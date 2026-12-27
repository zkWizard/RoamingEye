import { afterEach, describe, expect, it } from "vitest";
import { readDailyScore, writeDailyScore } from "./dailyScore";

const store = new Map<string, string>();

Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
  },
});

afterEach(() => {
  store.clear();
});

describe("guess where daily score", () => {
  it("remembers the best score for the same local day", () => {
    const day = new Date(2026, 11, 27, 9, 0);
    writeDailyScore(1200, day);
    writeDailyScore(900, day);
    expect(readDailyScore(day)).toBe(1200);
    writeDailyScore(1800, day);
    expect(readDailyScore(new Date(2026, 11, 27, 21, 0))).toBe(1800);
  });

  it("forgets yesterday's score on the next local day", () => {
    writeDailyScore(1500, new Date(2026, 11, 27, 22, 0));
    expect(readDailyScore(new Date(2026, 11, 28, 8, 0))).toBeNull();
  });
});
