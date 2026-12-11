import { describe, expect, it } from "vitest";
import {
  PATH_AHEAD_MIN,
  PATH_BEHIND_MIN,
  PATH_LABEL,
  groundMinutes,
  groundSampleCount,
  pathFade,
  pathRuns,
  pathTaper,
  pointAhead,
  surfaceRibbon,
  type PathPoint,
} from "./orbitPath";

function samples(count: number): PathPoint[] {
  const points: PathPoint[] = [];
  for (let index = 0; index < count; index += 1) {
    const minutes = groundMinutes(index);
    const angle = (index / count) * 0.4;
    points.push({
      x: Math.cos(angle),
      y: Math.sin(angle),
      z: 0,
      fade: pathFade(minutes),
      minutes,
    });
  }
  return points;
}

describe("station path fade", () => {
  it("fades behind the station and stays bright ahead", () => {
    expect(pathFade(-PATH_BEHIND_MIN)).toBe(0);
    expect(pathFade(-PATH_BEHIND_MIN / 2)).toBeCloseTo(0.25);
    expect(pathFade(0)).toBe(1);
    expect(pathFade(PATH_AHEAD_MIN)).toBeCloseTo(0.58);
    expect(pathFade(10)).toBeGreaterThan(pathFade(-20));
    expect(pathFade(PATH_AHEAD_MIN / 2)).toBeGreaterThan(
      pathFade(PATH_AHEAD_MIN)
    );
  });

  it("tapers to a point behind the station and ahead of it", () => {
    expect(pathTaper(0)).toBe(1);
    expect(pathTaper(-PATH_BEHIND_MIN)).toBe(0);
    expect(pathTaper(PATH_AHEAD_MIN)).toBe(0);
    expect(pathTaper(-PATH_BEHIND_MIN / 2)).toBeCloseTo(0.25);
    expect(pathTaper(12)).toBeGreaterThan(0.3);
    expect(pathTaper(12)).toBeLessThan(0.55);
    expect(pathTaper(12)).toBeGreaterThan(pathTaper(36));
    expect(pathTaper(36)).toBeGreaterThan(pathTaper(PATH_AHEAD_MIN));
    expect(pathTaper(70)).toBeGreaterThan(0);
    expect(pathTaper(70)).toBeLessThan(0.15);
  });

  it("names the next 90 minutes and counts one sample per minute", () => {
    expect(PATH_LABEL).toBe("ISS path, next 90 min");
    expect(groundSampleCount()).toBe(PATH_BEHIND_MIN + PATH_AHEAD_MIN + 1);
    expect(groundMinutes(PATH_BEHIND_MIN)).toBe(0);
    expect(groundMinutes(0)).toBe(-PATH_BEHIND_MIN);
  });

  it("puts the arrow and the label ahead of the station, not on it", () => {
    const points = samples(groundSampleCount());
    const now = pointAhead(points, 0);
    const arrow = pointAhead(points, 8);
    const label = pointAhead(points, 16);
    expect(now).not.toBeNull();
    expect(arrow).not.toBeNull();
    expect(label).not.toBeNull();
    if (!now || !arrow || !label) return;
    expect(now.minutes).toBe(0);
    expect(arrow.minutes).toBeGreaterThan(now.minutes);
    expect(label.minutes).toBeGreaterThan(arrow.minutes);
    expect(now?.fade).toBe(1);
    expect(points[0]?.fade).toBe(0);
  });

  it("splits a wrap so the path does not cut across the globe", () => {
    const points: PathPoint[] = [
      { x: 1, y: 0, z: 0, fade: 1, minutes: 0 },
      { x: 0.98, y: 0.12, z: 0, fade: 1, minutes: 1 },
      { x: -1, y: 0, z: 0, fade: 0.8, minutes: 2 },
    ];
    const runs = pathRuns(points);
    expect(runs).toHaveLength(1);
    expect(runs[0]).toHaveLength(2);
  });

  it("lays a band beside the track instead of a one-pixel stroke", () => {
    const ribbon = surfaceRibbon(
      [
        { x: 1, y: 0, z: 0, fade: 0, minutes: -10 },
        { x: 0, y: 1, z: 0, fade: 1, minutes: 0 },
        { x: -1, y: 0, z: 0, fade: 0.8, minutes: 20 },
      ],
      0.02
    );
    expect(ribbon).not.toBeNull();
    if (!ribbon) return;
    const width = Math.hypot(
      ribbon.positions[0]! - ribbon.positions[3]!,
      ribbon.positions[1]! - ribbon.positions[4]!,
      ribbon.positions[2]! - ribbon.positions[5]!
    );
    expect(width).toBeGreaterThan(0.035);
    expect(width).toBeLessThan(0.05);
    expect(ribbon.fades[0]).toBe(0);
    expect(ribbon.fades[2]).toBe(1);
    expect(ribbon.sides[0]).toBe(-1);
    expect(ribbon.sides[1]).toBe(1);
  });

  it("narrows the band where the trail tapers to a point", () => {
    const points = samples(groundSampleCount()).map((point) => ({
      ...point,
      taper: pathTaper(point.minutes),
    }));
    const ribbon = surfaceRibbon(points, 0.02);
    expect(ribbon).not.toBeNull();
    if (!ribbon) return;
    const span = (index: number) =>
      Math.hypot(
        ribbon.positions[index * 6]! - ribbon.positions[index * 6 + 3]!,
        ribbon.positions[index * 6 + 1]! - ribbon.positions[index * 6 + 4]!,
        ribbon.positions[index * 6 + 2]! - ribbon.positions[index * 6 + 5]!
      );
    expect(span(0)).toBeLessThan(0.004);
    expect(span(points.length - 1)).toBeLessThan(0.004);
    expect(span(PATH_BEHIND_MIN)).toBeGreaterThan(0.03);
    expect(span(PATH_BEHIND_MIN)).toBeGreaterThan(span(PATH_BEHIND_MIN + 45));
  });
});
