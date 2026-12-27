import { describe, expect, it } from "vitest";
import { globeLatitude } from "../geo";
import { cityFrameForQuery } from "./cityFrames";

describe("cityFrameForQuery", () => {
  it("frames Manhattan on Midtown, not a same-named town", () => {
    const frame = cityFrameForQuery("Manhattan");
    expect(frame?.lat).toBeCloseTo(40.758, 4);
    expect(frame?.lon).toBeCloseTo(-73.9855, 3);
    expect((frame?.north ?? 0) - (frame?.south ?? 0)).toBeLessThan(0.03);
  });

  it("stores Times Square as WGS84 so the search aim converts it once", () => {
    const frame = cityFrameForQuery("Times Square");
    expect(frame?.lat).toBeCloseTo(40.758, 4);
    const aim = globeLatitude(frame?.lat ?? NaN);
    expect(aim).toBeCloseTo(40.5678, 3);
    expect(aim).toBeLessThan(40.758);
    expect(globeLatitude(aim)).toBeLessThan(40.5);
  });

  it("ignores unknown places", () => {
    expect(cityFrameForQuery("Zurich")).toBeNull();
  });

  it("frames Lake Mead on the reservoir, not a nearby town", () => {
    const frame = cityFrameForQuery("Lake Mead");
    expect(frame?.lat).toBeCloseTo(36.14, 2);
    expect(frame?.lon).toBeCloseTo(-114.46, 2);
    expect((frame?.north ?? 0) - (frame?.south ?? 0)).toBeGreaterThan(0.3);
  });
});
