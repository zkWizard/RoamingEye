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
  });

  it("keeps the Arabian Sea in the Indian Ocean", () => {
    expect(oceanAt(15, 65)).toBe("Indian Ocean");
  });
});
