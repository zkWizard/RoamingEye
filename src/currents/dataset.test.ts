import { describe, expect, it } from "vitest";
import { currentById, currentKindLabel, OCEAN_CURRENTS } from "./dataset";

const EM_DASH = "\u2014";

describe("ocean currents dataset", () => {
  it("includes the named warm and cool currents", () => {
    const names = OCEAN_CURRENTS.map((current) => current.name);
    expect(names).toEqual(
      expect.arrayContaining([
        "Gulf Stream",
        "Kuroshio",
        "Agulhas",
        "Brazil Current",
        "Humboldt Current",
        "California Current",
        "Canary Current",
        "Benguela Current",
        "Labrador Current",
        "Antarctic Circumpolar Current",
      ])
    );
    expect(currentById("gulf-stream")?.kind).toBe("warm");
    expect(currentById("humboldt")?.kind).toBe("cool");
    expect(currentKindLabel("warm")).toBe("Warm");
    expect(currentKindLabel("cool")).toBe("Cool");
  });

  it("keeps everyday copy free of em dashes", () => {
    for (const current of OCEAN_CURRENTS) {
      expect(current.weather.includes(EM_DASH)).toBe(false);
      expect(current.fact.includes(EM_DASH)).toBe(false);
      expect(current.path.length).toBeGreaterThanOrEqual(4);
      expect(current.weather.length).toBeGreaterThan(40);
      expect(current.fact.length).toBeGreaterThan(20);
      for (const [lat, lon] of current.path) {
        expect(lat).toBeGreaterThanOrEqual(-90);
        expect(lat).toBeLessThanOrEqual(90);
        expect(lon).toBeGreaterThanOrEqual(-180);
        expect(lon).toBeLessThanOrEqual(180);
      }
    }
  });
});
