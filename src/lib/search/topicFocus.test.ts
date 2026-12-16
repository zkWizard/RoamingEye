import { describe, expect, it } from "vitest";
import { resolveTopicView, wantsTopicFly } from "./topicFocus";
import { HURRICANE_BASIN } from "./topicFly";

describe("resolveTopicView", () => {
  const now = new Date("2026-12-16T18:00:00Z");

  it("flies to a live storm when one is active", async () => {
    const view = await resolveTopicView(
      {
        type: "overlay",
        overlayId: "cyclones",
        focus: "storm",
        view: HURRICANE_BASIN,
      },
      now,
      async () => [{ name: "Bea", lat: 18, lon: -60, intensityKnots: 80 }]
    );
    expect(view).toEqual({ lat: 18, lon: -60, distance: 0.48 });
  });

  it("uses the wide basin when no storm is active", async () => {
    const view = await resolveTopicView(
      { type: "overlay", overlayId: "cyclones", focus: "storm" },
      now,
      async () => []
    );
    expect(view).toEqual(HURRICANE_BASIN);
  });

  it("does not replace a named place such as fires in California", () => {
    expect(
      wantsTopicFly({
        type: "overlay",
        overlayId: "fires",
        focus: "fires",
        flyQuery: "california",
      })
    ).toBe(false);
  });

  it("does fly a bare wildfire or night search", () => {
    expect(
      wantsTopicFly({ type: "overlay", overlayId: "fires", focus: "fires" })
    ).toBe(true);
    expect(wantsTopicFly({ type: "night" })).toBe(true);
  });
});
