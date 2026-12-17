import { describe, expect, it } from "vitest";
import { Vector3 } from "three";
import { geodeticLatitude, latLngToVector3 } from "../../lib/geo";
import fixture from "./fixtures/irma-2017.snapshot.json";
import {
  coneFillGeometry,
  headingArrow,
  ribbonFromCenterline,
  triangulateRing,
  unwrapRing,
} from "./render";
import { parseCyclonesBundle } from "./parse";

function lengthsNear(positions: Float32Array, radius: number): void {
  for (let index = 0; index < positions.length; index += 3) {
    const length = Math.hypot(
      positions[index]!,
      positions[index + 1]!,
      positions[index + 2]!
    );
    expect(length).toBeCloseTo(radius, 3);
  }
}

describe("cyclone track ribbon", () => {
  it("builds a two-sided strip along the forecast line", () => {
    const storm = parseCyclonesBundle(fixture).storms[0]!;
    const center = new Float32Array(
      storm.track!.coordinates.flatMap(([lon, lat]) => {
        const point = latLngToVector3(lat, lon, 1.01);
        return [point.x, point.y, point.z];
      })
    );
    const ribbon = ribbonFromCenterline(center, 1.01, 0.01);
    expect(ribbon).not.toBeNull();
    expect(ribbon!.positions.length).toBe(storm.track!.coordinates.length * 6);
    expect(ribbon!.indices.length).toBe(
      (storm.track!.coordinates.length - 1) * 6
    );
    lengthsNear(ribbon!.positions, 1.01);
  });
});

describe("cyclone cone fill", () => {
  it("fills the Irma cone on the globe, inside the ring", () => {
    const storm = parseCyclonesBundle(fixture).storms[0]!;
    const ring = storm.cone!.coordinates[0]!;
    const mesh = coneFillGeometry(ring, 1.004);
    expect(mesh).not.toBeNull();
    expect(mesh!.indices.length).toBeGreaterThanOrEqual(3);
    lengthsNear(mesh!.positions, 1.004);
    for (let index = 0; index < mesh!.positions.length; index += 3) {
      const point = new Vector3(
        mesh!.positions[index],
        mesh!.positions[index + 1],
        mesh!.positions[index + 2]
      );
      const globeLat = (Math.asin(point.y / point.length()) * 180) / Math.PI;
      const lat = geodeticLatitude(globeLat);
      expect(lat).toBeGreaterThan(20);
      expect(lat).toBeLessThan(35);
    }
  });

  it("keeps a ring across the antimeridian on the antimeridian", () => {
    const ring: [number, number][] = [
      [179, -1],
      [179, 1],
      [-179, 1],
      [-179, -1],
      [179, -1],
    ];
    expect(unwrapRing(ring).map((point) => point.lon)).toEqual([
      179, 179, 181, 181,
    ]);
    const mesh = coneFillGeometry(ring, 1);
    expect(mesh).not.toBeNull();
    let cx = 0;
    let cy = 0;
    let cz = 0;
    const count = mesh!.positions.length / 3;
    for (let index = 0; index < mesh!.positions.length; index += 3) {
      cx += mesh!.positions[index]!;
      cy += mesh!.positions[index + 1]!;
      cz += mesh!.positions[index + 2]!;
    }
    const center = new Vector3(cx / count, cy / count, cz / count).normalize();
    const dateline = latLngToVector3(0, 180, 1);
    expect(center.angleTo(dateline)).toBeLessThan(0.2);
  });

  it("covers the middle of the Irma cone", () => {
    const storm = parseCyclonesBundle(fixture).storms[0]!;
    const ring = storm.cone!.coordinates[0]!;
    const points = unwrapRing(ring);
    const tris = triangulateRing(points);
    const covers = (lon: number, lat: number): boolean => {
      for (let index = 0; index < tris.length; index += 3) {
        const a = points[tris[index]!]!;
        const b = points[tris[index + 1]!]!;
        const c = points[tris[index + 2]!]!;
        const area =
          (b.lon - a.lon) * (c.lat - a.lat) - (c.lon - a.lon) * (b.lat - a.lat);
        const a1 =
          (a.lon - lon) * (b.lat - lat) - (b.lon - lon) * (a.lat - lat);
        const a2 =
          (b.lon - lon) * (c.lat - lat) - (c.lon - lon) * (b.lat - lat);
        const a3 =
          (c.lon - lon) * (a.lat - lat) - (a.lon - lon) * (c.lat - lat);
        const same =
          (a1 >= -1e-8 && a2 >= -1e-8 && a3 >= -1e-8) ||
          (a1 <= 1e-8 && a2 <= 1e-8 && a3 <= 1e-8);
        if (same && Math.abs(area) > 1e-8) return true;
      }
      return false;
    };
    expect(covers(-81, 27)).toBe(true);
    expect(covers(-83, 25)).toBe(true);
    expect(covers(-79, 30)).toBe(true);
  });

  it("points a short arrow along a short track when the forecast is blank", () => {
    const arrow = headingArrow(
      [
        [67.9, -21.5],
        [68.9, -20.7],
      ],
      0,
      0
    );
    expect(arrow).not.toBeNull();
    const tip = arrow!.head[1]!;
    expect(tip[0]).toBeGreaterThan(68.9);
    expect(tip[1]).toBeGreaterThan(-20.7);
  });

  it("uses a real forecast heading instead of the track", () => {
    const arrow = headingArrow(
      [
        [0, 0],
        [1, 0],
      ],
      0,
      12
    );
    const tip = arrow!.head[1]!;
    expect(tip[1]).toBeGreaterThan(1.5);
    expect(tip[0]).toBeCloseTo(1, 1);
  });

  it("triangulates a triangle as itself", () => {
    expect(
      triangulateRing([
        { lon: 0, lat: 0 },
        { lon: 1, lat: 0 },
        { lon: 0, lat: 1 },
      ])
    ).toEqual([0, 1, 2]);
  });
});
