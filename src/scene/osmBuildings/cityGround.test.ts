import { describe, expect, it } from "vitest";
import { nightGroundRadius } from "./cityGround";

describe("night ground radius", () => {
  it("covers a close street and stays inside a city-sized cap", () => {
    expect(nightGroundRadius(0.2, 900)).toBe(8000);
    expect(nightGroundRadius(2, 900)).toBeGreaterThan(8000);
    expect(nightGroundRadius(2, 900)).toBeLessThan(40000);
    expect(nightGroundRadius(50, 900)).toBe(40000);
    expect(nightGroundRadius(0, 900)).toBe(8000);
  });
});
