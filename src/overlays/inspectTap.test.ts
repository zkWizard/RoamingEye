import { describe, expect, it } from "vitest";
import { WELCOME_STORY_ID } from "../lib/firstVisit";
import { storyById } from "../lib/stories";
import {
  MARKER_INSPECT_IDS,
  claimMarkerTap,
  markerTapClaimed,
} from "./inspectTap";

describe("marker inspect", () => {
  it("covers quakes, volcanoes, and cities only", () => {
    expect([...MARKER_INSPECT_IDS].sort()).toEqual([
      "cities",
      "quakes",
      "volcanoes",
    ]);
  });

  it("stays out of the first-visit welcome story", () => {
    const story = storyById(WELCOME_STORY_ID);
    const overlays = story?.overlays ?? [];
    for (const id of MARKER_INSPECT_IDS) {
      expect(overlays).not.toContain(id);
    }
  });

  it("claims a tap so the probe can leave it alone", () => {
    const event = new Event("pointerup");
    expect(markerTapClaimed(event)).toBe(false);
    claimMarkerTap(event);
    expect(markerTapClaimed(event)).toBe(true);
  });
});
