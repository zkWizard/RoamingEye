import { describe, expect, it } from "vitest";
import { plainLayerName, plainLayerSubtitle } from "../lib/plainLanguage";
import { VIEW_CARDS } from "./viewCards";

describe("view card copy", () => {
  it("uses the shared layer name and subtitle for every card that opens a layer", () => {
    const layered = VIEW_CARDS.filter((card) => card.layer);
    expect(layered.length).toBeGreaterThan(5);
    for (const card of layered) {
      expect(card.title).toBe(plainLayerName(card.layer!));
      expect(card.blurb).toBe(plainLayerSubtitle(card.layer!));
    }
  });

  it("keeps the earthquakes card as overlays, not a layer name", () => {
    const hazards = VIEW_CARDS.find((card) => card.id === "hazards");
    expect(hazards?.layer).toBeUndefined();
    expect(hazards?.title).toBe("Earthquakes & volcanoes");
  });
});
