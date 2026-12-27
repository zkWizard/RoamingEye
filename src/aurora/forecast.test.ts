import { describe, expect, it } from "vitest";
import { buildForecast, chanceAt } from "./forecast";

describe("aurora forecast card", () => {
  it("answers the chance near the last view on a live night", () => {
    const forecast = buildForecast({
      kp: 2,
      source: "live",
      nearby: { lat: 20, lon: 10, name: "Mali" },
    });
    expect(forecast.tonightKnown).toBe(true);
    expect(forecast.nearbyChance).toBe("Unlikely");
    expect(forecast.nearbyName).toBe("Mali");
    expect(forecast.nearbyLine).toBe("Mali: Unlikely tonight");
    expect(forecast.kicker).toBe("Tonight");
  });

  it("leaves the nearby chance off when no place was named", () => {
    const forecast = buildForecast({ kp: 2, source: "live" });
    expect(forecast.nearbyName).toBe("");
    expect(forecast.nearbyLine).toBe("");
    expect(forecast.nearbyChance).toBeNull();
  });

  it("gives a far north last view a better chance than the equator", () => {
    expect(chanceAt(2, 69.65, 18.96)).not.toBe("Unlikely");
    expect(chanceAt(2, 0, -90)).toBe("Unlikely");
  });

  it("does not invent tonight's chances when the live sky is missing", () => {
    const forecast = buildForecast({
      kp: 3.2,
      source: "fallback",
      nearby: { lat: 64.1, lon: -21.9, name: "Reykjavik" },
    });
    expect(forecast.tonightKnown).toBe(false);
    expect(forecast.ratingLine).toBe("Tonight is unknown");
    expect(forecast.nearbyChance).toBeNull();
    expect(forecast.nearbyLine).toBe("Reykjavik: chance unknown");
    expect(forecast.summary).toContain("chances are unknown");
    expect(forecast.spots.every((row) => row.chance === null)).toBe(true);
    expect(forecast.spots[0]?.line).toBe("Chance unknown");
    expect(forecast.summary).toContain("did not load");
  });

  it("lets a pretend strong night show chances without calling it tonight", () => {
    const forecast = buildForecast({
      kp: 2,
      source: "fallback",
      previewStorm: true,
      nearby: { lat: 64.1, lon: -21.9, name: "Reykjavik" },
    });
    expect(forecast.tonightKnown).toBe(true);
    expect(forecast.kicker).toBe("Pretend strong night");
    expect(forecast.previewNote).toContain("not tonight");
    expect(forecast.nearbyChance).not.toBeNull();
    expect(forecast.nearbyLine).not.toContain("tonight");
    expect(forecast.spots[0]?.line).not.toContain("tonight");
  });

  it("lists places with a chance ahead of unlikely places", () => {
    const forecast = buildForecast({ kp: 2, source: "live" });
    const first = forecast.spots[0]?.chance;
    const last = forecast.spots[forecast.spots.length - 1]?.chance;
    expect(first).not.toBe("Unlikely");
    expect(last).toBe("Unlikely");
  });
});
