import { describe, expect, it } from "vitest";
import { DESTINATIONS } from "./catalog";
import {
  matchesMood,
  pickPlaces,
  PICK_LIMIT,
  rankPlaces,
  scorePlace,
} from "./filter";

describe("where to go filtering", () => {
  it("keeps warm December places and drops snowy ones", () => {
    const ranked = rankPlaces(12, "warm");
    const ids = ranked.map((place) => place.destination.id);
    expect(ids).toContain("cape-town");
    expect(ids).toContain("sydney");
    expect(ids).not.toContain("reykjavik");
    expect(ids).not.toContain("banff");
  });

  it("finds snowy places in January", () => {
    const ranked = rankPlaces(1, "snow");
    const ids = ranked.map((place) => place.destination.id);
    expect(ids).toContain("reykjavik");
    expect(ids).toContain("banff");
    expect(ids).not.toContain("bangkok");
  });

  it("ranks a closer mild fit above a weaker one", () => {
    const ranked = rankPlaces(4, "mild");
    expect(ranked.length).toBeGreaterThan(3);
    for (let i = 1; i < ranked.length; i++) {
      expect(ranked[i - 1].score).toBeGreaterThanOrEqual(ranked[i].score);
    }
  });

  it("treats a dry month as a dry and clear match", () => {
    const dubai = DESTINATIONS.find((place) => place.id === "dubai");
    expect(dubai).toBeDefined();
    expect(matchesMood(dubai!.months[0], "dry")).toBe(true);
    expect(scorePlace(dubai!.months[0], "dry")).toBeGreaterThan(0);
  });

  it("finds a cool escape without picking tropical heat", () => {
    const ranked = rankPlaces(7, "cool");
    const ids = ranked.map((place) => place.destination.id);
    expect(ids).toContain("reykjavik");
    expect(ids).not.toContain("dubai");
  });
});

describe("where to go handful", () => {
  it("keeps a short mixed list for December warmth", () => {
    const picks = pickPlaces(12, "warm");
    expect(picks.length).toBeGreaterThan(2);
    expect(picks.length).toBeLessThanOrEqual(PICK_LIMIT);
    const ids = picks.map((place) => place.destination.id);
    expect(ids).not.toContain("banff");
    expect(ids).not.toContain("reykjavik");
    const continents = new Set(
      picks.map((place) => place.destination.continent)
    );
    expect(continents.size).toBeGreaterThan(2);
    for (const place of picks) {
      expect(place.climate.highC).toBeGreaterThanOrEqual(25);
      expect(place.climate.highC).toBeLessThanOrEqual(35);
      expect(place.climate.note.length).toBeGreaterThan(12);
    }
  });

  it("does not lead July warmth with extreme desert heat", () => {
    const picks = pickPlaces(7, "warm");
    const ids = picks.map((place) => place.destination.id);
    expect(ids).not.toContain("dubai");
    expect(ids).not.toContain("marrakech");
    expect(picks.length).toBeLessThanOrEqual(PICK_LIMIT);
    for (const place of picks) {
      expect(place.climate.highC).toBeLessThanOrEqual(35);
    }
  });

  it("picks southern snow in July and northern snow in January", () => {
    const july = pickPlaces(7, "snow");
    expect(july.length).toBeGreaterThan(0);
    expect(july.length).toBeLessThanOrEqual(PICK_LIMIT);
    for (const place of july) {
      expect(place.destination.lat).toBeLessThan(0);
    }
    const january = pickPlaces(1, "snow");
    expect(january.some((place) => place.destination.lat > 0)).toBe(true);
    expect(january.map((place) => place.destination.id)).not.toContain(
      "bangkok"
    );
  });
});
