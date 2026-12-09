import { describe, expect, it } from "vitest";
import { oceanAt } from "./ocean";

describe("oceanAt", () => {
  it("names the five oceans at the labels drawn on the globe", () => {
    expect(oceanAt(28, -40)).toBe("Atlantic Ocean");
    expect(oceanAt(0, -150)).toBe("Pacific Ocean");
    expect(oceanAt(-20, 80)).toBe("Indian Ocean");
    expect(oceanAt(82, 0)).toBe("Arctic Ocean");
    expect(oceanAt(-62, 40)).toBe("Southern Ocean");
  });

  it("keeps the west coast of South America in the Pacific", () => {
    expect(oceanAt(-10, -90)).toBe("Pacific Ocean");
    expect(oceanAt(20, -150)).toBe("Pacific Ocean");
    expect(oceanAt(-2.08, -90.02)).toBe("Pacific Ocean");
  });

  it("keeps the Pacific off the Americas out of the Atlantic", () => {
    expect(oceanAt(16.8, -99.9)).toBe("Pacific Ocean");
    expect(oceanAt(8.5, -84.5)).toBe("Pacific Ocean");
    expect(oceanAt(4, -80)).toBe("Pacific Ocean");
    expect(oceanAt(20, -105)).toBe("Pacific Ocean");
    expect(oceanAt(-33, -80)).toBe("Pacific Ocean");
  });

  it("keeps the western Atlantic and the Gulf basin in the Atlantic", () => {
    expect(oceanAt(28, -78)).toBe("Atlantic Ocean");
    expect(oceanAt(32, -75)).toBe("Atlantic Ocean");
    expect(oceanAt(25, -90)).toBe("Atlantic Ocean");
    expect(oceanAt(15, -75)).toBe("Atlantic Ocean");
    expect(oceanAt(0, -30)).toBe("Atlantic Ocean");
    expect(oceanAt(60, -86)).toBe("Atlantic Ocean");
  });

  it("keeps the Arabian Sea in the Indian Ocean", () => {
    expect(oceanAt(15, 65)).toBe("Indian Ocean");
  });
});
