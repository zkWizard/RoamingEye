import { describe, expect, it } from "vitest";
import {
  AIR_POWER,
  AIR_WEIGHT,
  FRINGE_POWER,
  LIGHT_AIR_WEIGHT,
  LIGHT_RIM_POWER,
  LIMB_GAIN_DARK,
  LIMB_GAIN_LIGHT,
  NIGHT_KEEP,
  RAYLEIGH_DEEP,
  RAYLEIGH_PALE,
  RIM_POWER,
  WARM,
  atmosphereFragmentShader,
  atmosphereLook,
  scatterSample,
} from "./scatter";

describe("single-scattering limb", () => {
  it("is a pale blue line on the day limb and dark at the disk centre", () => {
    const limb = scatterSample(1, 1);
    const centre = scatterSample(1, 0);
    expect(limb.b).toBeGreaterThan(limb.r);
    expect(limb.r).toBeCloseTo(RAYLEIGH_PALE[0], 5);
    expect(limb.b).toBeCloseTo(RAYLEIGH_PALE[2], 5);
    expect(limb.alpha).toBeCloseTo(LIMB_GAIN_DARK, 5);
    expect(centre.alpha).toBe(0);
  });

  it("stays deep blue just inside the line", () => {
    const edge = scatterSample(1, 1);
    const inner = scatterSample(1, 0.55);
    expect(inner.b).toBeGreaterThan(inner.r);
    expect(inner.r).toBeLessThan(edge.r);
    expect(inner.r).toBeCloseTo(RAYLEIGH_DEEP[0], 1);
    expect(inner.alpha).toBeLessThan(edge.alpha * 0.25);
  });

  it("warms the terminator", () => {
    const twilight = scatterSample(0.02, 1);
    const day = scatterSample(1, 1);
    expect(twilight.r).toBeGreaterThan(twilight.b);
    expect(twilight.r / twilight.b).toBeGreaterThan(day.r / day.b);
    expect(twilight.r).toBeCloseTo(WARM[0], 1);
  });

  it("fades on the night side", () => {
    const day = scatterSample(1, 1);
    const night = scatterSample(-1, 1);
    expect(night.alpha).toBeLessThan(day.alpha * 0.25);
    expect(night.alpha).toBeCloseTo(day.alpha * NIGHT_KEEP * 0.05, 2);
  });

  it("writes those constants into the fragment shader", () => {
    const source = atmosphereFragmentShader();
    expect(source).toContain(
      `vec3(${RAYLEIGH_DEEP[0]}, ${RAYLEIGH_DEEP[1]}, ${RAYLEIGH_DEEP[2]})`
    );
    expect(source).toContain(
      `vec3(${RAYLEIGH_PALE[0]}, ${RAYLEIGH_PALE[1]}, ${RAYLEIGH_PALE[2]})`
    );
    expect(source).toContain(`vec3(${WARM[0]}, ${WARM[1]}, ${WARM[2]})`);
    expect(source).toContain(`${NIGHT_KEEP}`);
    expect(source).toContain(`${AIR_POWER}`);
    expect(source).toContain(`${FRINGE_POWER}.0`);
    expect(source).toContain("uRimPower");
    expect(source).toContain("uAirWeight");
    expect(source).toContain("uGain");
  });
});

describe("atmosphere theme", () => {
  it("keeps a crisp limb on the dark page and a wider quiet halo on the light page", () => {
    const dark = atmosphereLook("dark");
    const light = atmosphereLook("light");
    expect(dark.stars).toBe(true);
    expect(light.stars).toBe(false);
    expect(dark.gain).toBe(LIMB_GAIN_DARK);
    expect(light.gain).toBe(LIMB_GAIN_LIGHT);
    expect(light.gain).toBeLessThan(dark.gain);
    expect(dark.rimPower).toBe(RIM_POWER);
    expect(light.rimPower).toBe(LIGHT_RIM_POWER);
    expect(light.rimPower).toBeLessThan(dark.rimPower);
    expect(dark.airWeight).toBe(AIR_WEIGHT);
    expect(light.airWeight).toBe(LIGHT_AIR_WEIGHT);
    expect(light.shellScale).toBeGreaterThan(dark.shellScale);
    // Authored shell is 1.012. The close view hides the glow inside 1.17.
    expect(light.shellScale * 1.012).toBeLessThan(1.12);
    const darkEdge = scatterSample(1, 1, dark);
    const darkMid = scatterSample(1, 0.72, dark);
    const lightEdge = scatterSample(1, 1, light);
    const lightMid = scatterSample(1, 0.72, light);
    expect(darkMid.alpha / darkEdge.alpha).toBeLessThan(0.35);
    expect(lightMid.alpha / lightEdge.alpha).toBeGreaterThan(
      darkMid.alpha / darkEdge.alpha
    );
    expect(lightEdge.alpha).toBeLessThan(darkEdge.alpha);
  });
});
