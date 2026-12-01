import { describe, expect, it } from "vitest";
import { globeLatitude } from "../geo";
import { cityFrameForQuery } from "./cityFrames";

describe("cityFrameForQuery", () => {
  it("frames Manhattan on Midtown, not a same-named town", () => {
    const frame = cityFrameForQuery("Manhattan");
    expect(frame?.lat).toBeCloseTo(globeLatitude(40.758), 4);
    expect(frame?.lon).toBeCloseTo(-73.9855, 3);
    expect((frame?.north ?? 0) - (frame?.south ?? 0)).toBeLessThan(0.03);
  });

  it("ignores unknown places", () => {
    expect(cityFrameForQuery("Zurich")).toBeNull();
  });
});
