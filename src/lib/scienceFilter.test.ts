import { describe, expect, it } from "vitest";
import { scienceUsesNearest } from "./scienceFilter";

describe("scienceUsesNearest", () => {
  it("keeps snow-water cells crisp and leaves other maps smooth", () => {
    expect(scienceUsesNearest("swe")).toBe(true);
    expect(scienceUsesNearest("snow")).toBe(false);
    expect(scienceUsesNearest("ndvi")).toBe(false);
    expect(scienceUsesNearest(undefined)).toBe(false);
  });
});
