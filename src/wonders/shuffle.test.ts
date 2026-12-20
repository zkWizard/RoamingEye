import { describe, expect, it } from "vitest";
import { WONDERS, type Wonder } from "./deck";
import { WonderDeck } from "./shuffle";

function sequence(values: number[]): () => number {
  let i = 0;
  return () => {
    const value = values[i % values.length];
    i += 1;
    return value;
  };
}

function miniDeck(): Wonder[] {
  return WONDERS.slice(0, 5);
}

describe("WonderDeck", () => {
  it("shows every wonder once before any repeat", () => {
    const deck = new WonderDeck(WONDERS, sequence([0.1, 0.4, 0.7, 0.2, 0.9]));
    const seen = new Set<string>();
    for (let i = 0; i < WONDERS.length; i++) {
      const wonder = deck.next();
      expect(seen.has(wonder.id)).toBe(false);
      seen.add(wonder.id);
    }
    expect(seen.size).toBe(WONDERS.length);
  });

  it("starts a new full cycle after the deck is exhausted", () => {
    const wonders = miniDeck();
    const deck = new WonderDeck(wonders, sequence([0.3, 0.8, 0.1, 0.6, 0.5]));
    const first: string[] = [];
    for (let i = 0; i < wonders.length; i++) first.push(deck.next().id);
    const second: string[] = [];
    for (let i = 0; i < wonders.length; i++) second.push(deck.next().id);
    expect(new Set(first).size).toBe(wonders.length);
    expect(new Set(second).size).toBe(wonders.length);
    expect(second[0]).not.toBe(first[first.length - 1]);
  });

  it("does not open a new cycle on the wonder that just closed the last one", () => {
    const wonders = miniDeck();
    // Force a shuffle that would otherwise start on the last shown index
    // after a full pass: random values near 0 keep early swaps small.
    const deck = new WonderDeck(wonders, () => 0);
    let last = "";
    for (let i = 0; i < wonders.length; i++) last = deck.next().id;
    const next = deck.next();
    expect(next.id).not.toBe(last);
  });

  it("rejects an empty list", () => {
    expect(() => new WonderDeck([])).toThrow(/at least one place/);
  });
});
