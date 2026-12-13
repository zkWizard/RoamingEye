import { describe, expect, it } from "vitest";
import { decimateRoad, roadGlow, roadRibbon } from "./streetLights";

describe("street lights", () => {
  it("lights a wide road more than a path and skips tunnels", () => {
    const motorway = roadGlow("motorway", undefined);
    const service = roadGlow("service", "bridge");
    const pedestrian = roadGlow("pedestrian", undefined);
    expect(motorway).not.toBeNull();
    expect(pedestrian).not.toBeNull();
    expect(motorway!.halfWidth).toBeGreaterThan(service!.halfWidth);
    const serviceGround = roadGlow("service", undefined);
    expect(service!.halfWidth).toBeLessThan(serviceGround!.halfWidth);
    expect(service!.gain).toBeLessThan(serviceGround!.gain);
    expect(motorway!.gain).toBeGreaterThan(pedestrian!.gain);
    expect(roadGlow("path", undefined)).toBeNull();
    expect(roadGlow("footway", undefined)).toBeNull();
    expect(roadGlow("motorway", "tunnel")).toBeNull();
    expect(roadGlow("rail", undefined)).toBeNull();
    expect(roadGlow(undefined, undefined)).toBeNull();
  });

  it("keeps the ends of a line and drops a point that is too close", () => {
    const line = decimateRoad(
      [
        { east: 0, north: 0, base: 1 },
        { east: 2, north: 0, base: 1 },
        { east: 40, north: 0, base: 2 },
      ],
      8
    );
    expect(line.map((p) => p.east)).toEqual([0, 40]);
  });

  it("builds one quad per segment, wider than the centerline", () => {
    const ribbon = roadRibbon(
      [
        { east: 0, north: 0, base: 5 },
        { east: 30, north: 0, base: 5 },
      ],
      7,
      0.26
    );
    expect(ribbon).not.toBeNull();
    expect(ribbon!.verts).toHaveLength(4);
    expect(ribbon!.indices).toEqual([0, 1, 2, 1, 3, 2]);
    const sides = ribbon!.verts.map((v) => v.side).sort();
    expect(sides).toEqual([-1, -1, 1, 1]);
    const north = ribbon!.verts.map((v) => v.north);
    expect(Math.max(...north)).toBeCloseTo(7);
    expect(Math.min(...north)).toBeCloseTo(-7);
    expect(ribbon!.verts.every((v) => v.gain === 0.26)).toBe(true);
    expect(ribbon!.verts.every((v) => v.base === 5)).toBe(true);
  });
});
