import { describe, expect, it } from "vitest";
import {
  AURORA_OPEN_VIEW,
  AURORA_PHONE_VIEW,
  auroraOpenGaze,
  auroraOpenView,
  auroraSpotGaze,
} from "./frame";

describe("aurora open view", () => {
  it("pulls back and tilts so the oval is the picture", () => {
    expect(AURORA_OPEN_VIEW.distance).toBeGreaterThan(2.4);
    expect(AURORA_OPEN_VIEW.pitch).toBeGreaterThanOrEqual(40);
    expect(AURORA_OPEN_VIEW.pitch).toBeLessThanOrEqual(60);
    expect(AURORA_OPEN_VIEW.lat).toBeLessThan(66);
    expect(AURORA_OPEN_VIEW.lat).toBeGreaterThan(50);
    expect(AURORA_OPEN_VIEW.lon).toBeLessThan(10);
  });

  it("looks north across the oval", () => {
    expect(auroraOpenGaze()).toEqual({
      pitch: AURORA_OPEN_VIEW.pitch,
      heading: AURORA_OPEN_VIEW.heading,
    });
  });

  it("keeps the phone oval above the lower card", () => {
    expect(auroraOpenView(true)).toEqual(AURORA_PHONE_VIEW);
    expect(AURORA_PHONE_VIEW.distance).toBeGreaterThan(
      AURORA_OPEN_VIEW.distance
    );
    expect(AURORA_PHONE_VIEW.lat).toBeLessThanOrEqual(AURORA_OPEN_VIEW.lat);
    expect(AURORA_PHONE_VIEW.pitch).toBeGreaterThanOrEqual(34);
  });

  it("keeps a tilt when flying to a place", () => {
    expect(auroraSpotGaze(false).pitch).toBe(AURORA_OPEN_VIEW.pitch);
    expect(auroraSpotGaze(true).pitch).toBeGreaterThan(0);
    expect(auroraSpotGaze(true).pitch).toBeLessThan(AURORA_PHONE_VIEW.pitch);
  });
});
