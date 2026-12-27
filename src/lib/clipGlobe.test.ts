import { describe, expect, it } from "vitest";
import { clipGlobeFitDistance, clipGlobeFits } from "./clipGlobe";

const laptop = {
  fovDeg: 45,
  width: 1280,
  height: 800,
  lat: 0,
  lon: -86,
  heading: 0,
};

describe("clipGlobeFitDistance", () => {
  it("leaves a straight-down laptop view where it is", () => {
    const view = { ...laptop, pitch: 0 };
    expect(clipGlobeFits(view, 3.2)).toBe(true);
    expect(clipGlobeFitDistance(view, 3.2)).toBe(3.2);
  });

  it("pulls a 3D circle back until the whole globe fits", () => {
    const view = { ...laptop, pitch: 55 };
    expect(clipGlobeFits(view, 3.2)).toBe(false);
    const distance = clipGlobeFitDistance(view, 3.2);
    expect(distance).toBeGreaterThan(4.5);
    expect(clipGlobeFits(view, distance)).toBe(true);
  });

  it("pulls a phone circle back until the whole globe fits", () => {
    const view = {
      ...laptop,
      width: 390,
      height: 844,
      pitch: 55,
    };
    const distance = clipGlobeFitDistance(view, 3.2);
    expect(distance).toBeGreaterThan(3.2);
    expect(clipGlobeFits(view, distance)).toBe(true);
  });
});
