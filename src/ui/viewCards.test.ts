import { describe, expect, it } from "vitest";
import {
  PHOTO_VIEW_BLURB,
  PHOTO_VIEW_TITLE,
  plainLayerName,
} from "../lib/plainLanguage";
import {
  PHOTO_VIEW_ID,
  VIEW_CARDS,
  viewCardPhotoThumbnail,
  viewCardThumbnail,
} from "./viewCards";

describe("view card copy", () => {
  it("uses the shared layer name and a short everyday line on every layer card", () => {
    const layered = VIEW_CARDS.filter((card) => card.layer);
    expect(layered.length).toBeGreaterThan(5);
    for (const card of layered) {
      expect(card.title).toBe(plainLayerName(card.layer!));
      expect(card.blurb.length).toBeGreaterThan(8);
      expect(card.blurb.length).toBeLessThanOrEqual(22);
      expect(card.title.length).toBeLessThanOrEqual(22);
      expect(card.blurb).not.toContain("\u2014");
    }
  });

  it("puts the strongest everyday views first", () => {
    expect(VIEW_CARDS.map((card) => card.id)).toEqual([
      "photo",
      "green",
      "rain",
      "night",
      "surface-water",
      "smoke",
      "snow",
      "ocean",
      "land-heat",
      "dry",
      "snow-water",
      "hazards",
    ]);
    expect(VIEW_CARDS[0]?.title).toBe(PHOTO_VIEW_TITLE);
    expect(VIEW_CARDS[0]?.blurb).toBe("Colour photo");
    expect(PHOTO_VIEW_BLURB).toBe("A colour photo of the Earth");
    expect(VIEW_CARDS[0]?.photo).toBe(true);
    expect(VIEW_CARDS[0]?.id).toBe(PHOTO_VIEW_ID);
    expect(VIEW_CARDS.find((card) => card.id === "rain")?.layer).toBe("precip");
    expect(VIEW_CARDS.find((card) => card.id === "night")?.layer).toBe(
      "nightlights"
    );
    const snowWater = VIEW_CARDS.find((card) => card.id === "snow-water");
    expect(snowWater?.layer).toBe("swe");
    expect(snowWater?.year).toBe(2025);
    expect(snowWater?.month).toBe(3);
    expect(snowWater?.view?.lat).toBeGreaterThan(40);
    expect(snowWater?.view?.lon).toBeLessThan(-100);
    expect(snowWater?.view?.distance).toBeGreaterThanOrEqual(1.9);
    expect(snowWater?.view?.distance).toBeLessThan(2.2);
    const water = VIEW_CARDS.find((card) => card.id === "surface-water");
    expect(water?.layer).toBe("water");
    expect(water?.blurb).toBe("Lakes and rivers");
    expect(water?.view?.lat).toBeGreaterThan(42.5);
    expect(water?.view?.lat).toBeLessThan(45.5);
    expect(water?.view?.lon).toBeLessThan(-85.5);
    expect(water?.view?.lon).toBeGreaterThan(-88.5);
    expect(water?.view?.distance).toBeGreaterThan(1.4);
    expect(water?.view?.distance).toBeLessThan(1.7);
    expect(water?.year).toBe(2026);
    expect(water?.month).toBe(6);
  });

  it("asks night lights for a published year", () => {
    const url = viewCardThumbnail("nightlights");
    expect(url).toContain("TIME=2016-01-01");
    expect(url).toContain("FORMAT=image%2Fpng");
    expect(url).not.toContain("TIME=2024-06-01");
  });

  it("asks surface water for a close Lake Michigan preview", () => {
    const url = viewCardThumbnail("water");
    expect(url).toContain("TIME=2026-06-15");
    expect(url).toContain("FORMAT=image%2Fpng");
    expect(url).toContain("BBOX=41.6%2C-88.2%2C46.1%2C-84.6");
    expect(url).toContain("TRANSPARENT=TRUE");
    expect(url).not.toContain("TIME=2024-06-01");
    expect(url).not.toContain("BBOX=-58");
  });

  it("asks snow water for a March Rockies preview", () => {
    const url = viewCardThumbnail("swe");
    expect(url).toContain("TIME=2025-03-01");
    expect(url).toContain("BBOX=40%2C-120%2C52%2C-102");
    expect(url).not.toContain("TIME=2024-06-01");
  });

  it("asks snow cover for a winter Canada preview", () => {
    const url = viewCardThumbnail("snow");
    expect(url).toContain("TIME=2026-11-01");
    expect(url).toContain("BBOX=40%2C-140%2C72%2C-55");
    expect(url).not.toContain("TIME=2024-06-01");
    expect(url).not.toContain("BBOX=-58");
  });

  it("asks smoke and dust for a summer Atlantic preview", () => {
    const url = viewCardThumbnail("aerosol");
    expect(url).toContain("TIME=2026-08-01");
    expect(url).toContain("BBOX=2%2C-48%2C34%2C8");
    expect(url).not.toContain("TIME=2024-06-01");
    expect(url).not.toContain("BBOX=-58");
  });

  it("asks the satellite photo card for a true-colour preview", () => {
    const url = viewCardPhotoThumbnail();
    expect(url).toContain("BlueMarble_ShadedRelief_Bathymetry");
    expect(url).toContain("BBOX=-90");
    expect(url).toContain("WIDTH=280");
  });

  it("keeps the earthquakes card as overlays, not a layer name", () => {
    const hazards = VIEW_CARDS.find((card) => card.id === "hazards");
    expect(hazards?.layer).toBeUndefined();
    expect(hazards?.title).toBe("Quakes & volcanoes");
    expect(hazards?.blurb).toBe("Quakes, volcanoes");
  });
});
