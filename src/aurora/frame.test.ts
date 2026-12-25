import { describe, expect, it } from "vitest";
import { AURORA_OPEN_VIEW, auroraOpenGaze } from "./frame";

describe("aurora open view", () => {
  it("pulls back and tilts so the oval is the picture", () => {
    expect(AURORA_OPEN_VIEW.distance).toBeGreaterThan(2.4);
    expect(AURORA_OPEN_VIEW.pitch).toBeGreaterThanOrEqual(40);
    expect(AURORA_OPEN_VIEW.pitch).toBeLessThanOrEqual(60);
    expect(AURORA_OPEN_VIEW.lat).toBeLessThan(66);
    expect(AURORA_OPEN_VIEW.lat).toBeGreaterThan(50);
  });

  it("looks north across the oval", () => {
    expect(auroraOpenGaze()).toEqual({
      pitch: AURORA_OPEN_VIEW.pitch,
      heading: AURORA_OPEN_VIEW.heading,
    });
    expect(AURORA_OPEN_VIEW.heading).toBe(0);
  });
});
