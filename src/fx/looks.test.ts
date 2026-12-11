import { describe, expect, it } from "vitest";
import { isLookId, lookLabel, lookMode, lookUsesFootage, LOOKS } from "./looks";

describe("looks", () => {
  it("names a look a non-technical reader can pick", () => {
    expect(LOOKS.map((look) => look.label)).toEqual([
      "Natural",
      "Green night",
      "Heat colours",
      "Black and white",
      "Old TV",
      "Blueprint",
    ]);
  });

  it("accepts only the known ids", () => {
    expect(isLookId("night")).toBe(true);
    expect(isLookId("natural")).toBe(true);
    expect(isLookId("cinematic")).toBe(false);
    expect(isLookId("plasma")).toBe(false);
    expect(isLookId("toString")).toBe(false);
  });

  it("keeps Natural off the shader branch", () => {
    expect(lookMode("natural")).toBe(0);
    expect(lookMode("thermal")).toBe(2);
    expect(lookMode("blueprint")).toBe(5);
    expect(lookLabel("noir")).toBe("Black and white");
  });

  it("marks only Natural as a non-footage look", () => {
    for (const { id } of LOOKS) {
      expect(lookUsesFootage(id)).toBe(id !== "natural");
    }
  });
});
