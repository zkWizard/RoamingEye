import { describe, expect, it } from "vitest";
import { plainLayerName } from "../lib/plainLanguage";
import { VIEW_CARDS, viewCardThumbnail } from "./viewCards";

describe("view card copy", () => {
  it("uses the shared layer name and a short everyday line on every layer card", () => {
    const layered = VIEW_CARDS.filter((card) => card.layer);
    expect(layered.length).toBeGreaterThan(5);
    for (const card of layered) {
      expect(card.title).toBe(plainLayerName(card.layer!));
      expect(card.blurb.length).toBeGreaterThan(8);
      // One line in a half-width picture card, about 140px at 12px.
      expect(card.blurb.length).toBeLessThanOrEqual(26);
      expect(card.title.length).toBeLessThanOrEqual(22);
      expect(card.blurb).not.toContain("\u2014");
    }
  });

  it("puts rain, night lights, and snow water on the picture row", () => {
    expect(VIEW_CARDS.map((card) => card.id)).toEqual([
      "green",
      "rain",
      "surface-water",
      "night",
      "smoke",
      "snow",
      "snow-water",
      "ocean",
      "land-heat",
      "dry",
      "hazards",
    ]);
    expect(VIEW_CARDS.find((card) => card.id === "rain")?.layer).toBe("precip");
    expect(VIEW_CARDS.find((card) => card.id === "night")?.layer).toBe(
      "nightlights"
    );
    expect(VIEW_CARDS.find((card) => card.id === "snow-water")?.layer).toBe(
      "swe"
    );
    const water = VIEW_CARDS.find((card) => card.id === "surface-water");
    expect(water?.layer).toBe("water");
    expect(water?.blurb).toBe("Lakes and rivers up close");
    expect(water?.view?.lat).toBeGreaterThan(35);
    expect(water?.view?.lon).toBeLessThan(-114);
    expect(water?.year).toBe(2026);
    expect(water?.month).toBe(8);
  });

  it("asks night lights for a published year", () => {
    const url = viewCardThumbnail("nightlights");
    expect(url).toContain("TIME=2016-01-01");
    expect(url).toContain("FORMAT=image%2Fpng");
    expect(url).not.toContain("TIME=2024-06-01");
  });

  it("asks surface water for a close Lake Mead preview", () => {
    const url = viewCardThumbnail("water");
    expect(url).toContain("TIME=2025-03-15");
    expect(url).toContain("FORMAT=image%2Fpng");
    expect(url).toContain("BBOX=35.9%2C-114.9%2C36.4%2C-114.2");
    expect(url).toContain("TRANSPARENT=TRUE");
    expect(url).not.toContain("TIME=2024-06-01");
    expect(url).not.toContain("BBOX=-58");
  });

  it("keeps the earthquakes card as overlays, not a layer name", () => {
    const hazards = VIEW_CARDS.find((card) => card.id === "hazards");
    expect(hazards?.layer).toBeUndefined();
    expect(hazards?.title).toBe("Quakes & volcanoes");
    expect(hazards?.blurb).toBe("Plates, quakes, volcanoes");
  });
});
