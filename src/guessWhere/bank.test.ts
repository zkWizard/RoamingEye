import { describe, expect, it } from "vitest";
import { GUESS_PLACE_COUNT, GUESS_PLACES } from "./bank";
import { GUESS_COPY } from "./copy";

describe("guess where bank", () => {
  it("holds at least 50 famous places", () => {
    expect(GUESS_PLACE_COUNT).toBeGreaterThanOrEqual(50);
    expect(GUESS_PLACES).toHaveLength(GUESS_PLACE_COUNT);
  });

  it("gives every place a real coordinate and plain clues", () => {
    const ids = new Set<string>();
    const names = new Set<string>();
    for (const place of GUESS_PLACES) {
      expect(ids.has(place.id), place.id).toBe(false);
      ids.add(place.id);
      expect(names.has(place.name), place.name).toBe(false);
      names.add(place.name);
      expect(place.lat).toBeGreaterThanOrEqual(-90);
      expect(place.lat).toBeLessThanOrEqual(90);
      expect(place.lon).toBeGreaterThanOrEqual(-180);
      expect(place.lon).toBeLessThanOrEqual(180);
      expect(place.clue1.endsWith(".")).toBe(true);
      expect(place.clue2.endsWith(".")).toBe(true);
      expect(place.fact.endsWith(".")).toBe(true);
      expect(place.clue1.includes(place.name)).toBe(false);
      for (const text of [
        place.name,
        place.region,
        place.clue1,
        place.clue2,
        place.fact,
      ]) {
        expect(text.includes("\u2014"), place.id).toBe(false);
      }
    }
  });

  it("keeps UI copy free of em dashes", () => {
    const blob = JSON.stringify(GUESS_COPY);
    expect(blob.includes("\u2014")).toBe(false);
  });

  it("uses plain names for the two ways to play", () => {
    expect(GUESS_COPY.daily).toBe("Today's Challenge");
    expect(GUESS_COPY.endless).toBe("New mix");
    expect(GUESS_COPY.points(1)).toBe("1 point");
    expect(GUESS_COPY.points(2)).toBe("2 points");
  });
});
