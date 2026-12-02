import { describe, expect, it } from "vitest";
import { plainLayerSubtitle } from "../lib/plainLanguage";
import { VIEW_CARDS } from "./viewCards";

describe("view card blurbs", () => {
  it("uses the shared layer subtitle for every card that opens a layer", () => {
    const layered = VIEW_CARDS.filter((card) => card.layer);
    expect(layered.length).toBeGreaterThan(5);
    for (const card of layered) {
      expect(card.blurb).toBe(plainLayerSubtitle(card.layer!));
    }
  });
});
