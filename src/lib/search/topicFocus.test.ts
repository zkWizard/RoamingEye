import { describe, expect, it } from "vitest";
import { resolveTopicView, wantsTopicFly } from "./topicFocus";
import { HURRICANE_BASIN } from "./questions";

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
      async () => [
        {
          name: "Bea",
          lat: 18,
          lon: -60,
          intensityKnots: 80,
          classification: "HU",
          movementDirDeg: 270,
          movementSpeedMph: 10,
        },
      ],
      async () => [{ name: "Barbados", lat: 13.1, lon: -59.6 }]
    );
    expect(view?.distance).toBeGreaterThanOrEqual(1.4);
    expect(view?.lat).toBeLessThan(18);
    expect(view?.lat).toBeGreaterThan(10);
    expect(view?.card?.title).toBe("Bea");
    expect(view?.card?.note).toBe("Storms on the ocean right now");
    expect(view?.card?.lines.join(" ")).toMatch(/Hurricane/);
    expect(view?.card?.lines.join(" ")).toMatch(/Barbados/);
  });

  it("uses the wide basin when no storm is active", async () => {
    const view = await resolveTopicView(
      { type: "overlay", overlayId: "cyclones", focus: "storm" },
      now,
      async () => [],
      async () => []
    );
    expect(view?.lat).toBe(HURRICANE_BASIN.lat);
    expect(view?.lon).toBe(HURRICANE_BASIN.lon);
    expect(view?.card?.note).toBe("Storms on the ocean right now");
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
