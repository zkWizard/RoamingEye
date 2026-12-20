import { describe, expect, it } from "vitest";
import { currentById } from "./dataset";
import {
  pickNearestCurrent,
  smoothCurrentPath,
  unwrapLongitude,
  wrapLongitude,
} from "./path";

describe("current paths", () => {
  it("unwraps a date line crossing onto the short step", () => {
    expect(unwrapLongitude(170, -170)).toBe(190);
    expect(wrapLongitude(190)).toBe(-170);
  });

  it("smooths a path into more samples that stay on Earth", () => {
    const gulf = currentById("gulf-stream");
    expect(gulf).toBeDefined();
    const samples = smoothCurrentPath(gulf!.path, 8);
    expect(samples.length).toBeGreaterThan(gulf!.path.length);
    for (const sample of samples) {
      expect(sample.lat).toBeGreaterThanOrEqual(-90);
      expect(sample.lat).toBeLessThanOrEqual(90);
      expect(sample.lon).toBeGreaterThanOrEqual(-180);
      expect(sample.lon).toBeLessThanOrEqual(180);
    }
  });

  it("keeps the Antarctic loop from jumping the long way", () => {
    const acc = currentById("acc");
    const samples = smoothCurrentPath(acc!.path, 6);
    for (let i = 1; i < samples.length; i++) {
      const prev = samples[i - 1]!;
      const next = samples[i]!;
      const jump = Math.abs(unwrapLongitude(prev.lon, next.lon) - prev.lon);
      expect(jump).toBeLessThan(40);
    }
  });
});

describe("current picking", () => {
  it("chooses the nearest facing sample", () => {
    const hit = pickNearestCurrent(
      [
        {
          id: "gulf-stream",
          samples: [
            { x: 10, y: 10, facing: true },
            { x: 40, y: 40, facing: true },
          ],
        },
        {
          id: "humboldt",
          samples: [{ x: 80, y: 80, facing: true }],
        },
      ],
      12,
      11,
      18
    );
    expect(hit?.id).toBe("gulf-stream");
  });

  it("ignores samples on the far side of the globe", () => {
    const hit = pickNearestCurrent(
      [
        {
          id: "gulf-stream",
          samples: [{ x: 10, y: 10, facing: false }],
        },
      ],
      10,
      10,
      18
    );
    expect(hit).toBeNull();
  });
});
