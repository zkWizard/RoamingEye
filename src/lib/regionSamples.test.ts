import { describe, expect, it } from "vitest";
import { boundsUsable } from "./probe";
import {
  REGION_SAMPLES,
  regionSampleById,
  regionSamplesAreUsable,
} from "./regionSamples";
import { boundsAreaKm2, formatRegionSize } from "./regionSummary";

describe("REGION_SAMPLES", () => {
  it("offers three named areas a first visit can recognize", () => {
    expect(REGION_SAMPLES).toHaveLength(3);
    expect(REGION_SAMPLES.map((sample) => sample.title)).toEqual([
      "Amazon rainforest",
      "Lake Mead",
      "Houston",
    ]);
    expect(regionSamplesAreUsable()).toBe(true);
  });

  it("keeps each sample box large enough to chart, with a center inside it", () => {
    for (const sample of REGION_SAMPLES) {
      expect(boundsUsable(sample.bounds)).toBe(true);
      expect(sample.lat).toBeGreaterThan(sample.bounds.south);
      expect(sample.lat).toBeLessThan(sample.bounds.north);
      expect(sample.lon).toBeGreaterThan(sample.bounds.west);
      expect(sample.lon).toBeLessThan(sample.bounds.east);
      expect(regionSampleById(sample.id)?.title).toBe(sample.title);
      expect(boundsAreaKm2(sample.bounds)).toBeGreaterThan(1000);
      expect(formatRegionSize(sample.bounds)).toMatch(/square miles/);
      expect(formatRegionSize(sample.bounds)).toMatch(/square kilometers/);
    }
  });

  it("keeps sample titles in everyday words", () => {
    const blob = REGION_SAMPLES.map((sample) => sample.title).join(" ");
    expect(blob).not.toMatch(/[\u2014\u2013]/);
    expect(blob).not.toMatch(/NDVI|GIBS|bbox|MODIS/i);
  });
});
