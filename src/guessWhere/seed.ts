import { ROUND_COUNT } from "./scoring";

export type RandomFn = () => number;

/** Local calendar day as YYYY-MM-DD, using the player's own clock. */
export function localDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** FNV-1a 32-bit hash so the same date always yields the same seed. */
export function hashSeed(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Small seeded generator. Same seed, same sequence. */
export function mulberry32(seed: number): RandomFn {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function dailyRandom(date: Date = new Date()): RandomFn {
  return mulberry32(hashSeed(`guess-where:${localDateKey(date)}`));
}

/**
 * Pick `count` unique items. The same random source always returns the
 * same order, which is what Today's Challenge needs.
 */
export function pickUnique<T>(
  items: readonly T[],
  count: number,
  random: RandomFn
): T[] {
  if (items.length < count) {
    throw new Error("Guess Where needs more places than rounds");
  }
  const order = items.map((_, index) => index);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(random() * (i + 1)));
    const swap = order[i];
    order[i] = order[j];
    order[j] = swap;
  }
  return order.slice(0, count).map((index) => items[index]);
}

export function pickDailyPlaces<T>(
  items: readonly T[],
  date: Date = new Date()
): T[] {
  return pickUnique(items, ROUND_COUNT, dailyRandom(date));
}

export function pickEndlessPlaces<T>(
  items: readonly T[],
  random: RandomFn = Math.random
): T[] {
  return pickUnique(items, ROUND_COUNT, random);
}
