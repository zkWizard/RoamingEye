import { describe, expect, it } from "vitest";
import {
  chooseRoof,
  pointInRing,
  triangulatePolygon,
  type RoofPlan,
} from "./buildingRoof";
import type { PlanPoint } from "./buildingPlacement";

const square: PlanPoint[] = [
  { east: 0, north: 0 },
  { east: 20, north: 0 },
  { east: 20, north: 12 },
  { east: 0, north: 12 },
];

const hole: PlanPoint[] = [
  { east: 6, north: 3 },
  { east: 6, north: 9 },
  { east: 14, north: 9 },
  { east: 14, north: 3 },
];

function triArea(points: PlanPoint[], tris: number[]): number {
  let area = 0;
  for (let i = 0; i < tris.length; i += 3) {
    const a = points[tris[i]];
    const b = points[tris[i + 1]];
    const c = points[tris[i + 2]];
    area +=
      a.east * (b.north - c.north) +
      b.east * (c.north - a.north) +
      c.east * (a.north - b.north);
  }
  return Math.abs(area) / 2;
}

function covers(points: PlanPoint[], tris: number[], p: PlanPoint): boolean {
  for (let i = 0; i < tris.length; i += 3) {
    const a = points[tris[i]];
    const b = points[tris[i + 1]];
    const c = points[tris[i + 2]];
    const ab =
      (b.east - a.east) * (p.north - a.north) -
      (b.north - a.north) * (p.east - a.east);
    const bc =
      (c.east - b.east) * (p.north - b.north) -
      (c.north - b.north) * (p.east - b.east);
    const ca =
      (a.east - c.east) * (p.north - c.north) -
      (a.north - c.north) * (p.east - c.east);
    if (ab >= -1e-6 && bc >= -1e-6 && ca >= -1e-6) return true;
  }
  return false;
}

describe("chooseRoof", () => {
  it("pitches a low house and leaves a tower flat", () => {
    const house = chooseRoof({ plan: square, holes: 0, heightM: 10 });
    expect(house.rise).toBeGreaterThan(1.2);
    expect(house.cap).toBeLessThan(1);
    const tower = chooseRoof({
      plan: square,
      holes: 0,
      heightM: 80,
    });
    expect(tower).toEqual<RoofPlan>({ rise: 0, cap: 1 });
  });

  it("keeps a courtyard flat", () => {
    expect(chooseRoof({ plan: square, holes: 1, heightM: 10 }).rise).toBe(0);
  });

  it("honours a named flat roof and a named hip", () => {
    expect(
      chooseRoof({ plan: square, holes: 0, heightM: 10, roofShape: "flat" })
        .rise
    ).toBe(0);
    const hip = chooseRoof({
      plan: square,
      holes: 0,
      heightM: 40,
      roofShape: "hipped",
      roofHeight: 3,
    });
    expect(hip.rise).toBe(3);
  });
});

describe("triangulatePolygon", () => {
  it("fills a square and leaves a courtyard open", () => {
    const solid = triangulatePolygon(square, []);
    expect(triArea(square, solid)).toBeCloseTo(240, 4);
    expect(covers(square, solid, { east: 10, north: 6 })).toBe(true);

    const points = [...square, ...hole];
    const open = triangulatePolygon(square, [hole]);
    expect(open.length).toBeGreaterThan(0);
    expect(triArea(points, open)).toBeCloseTo(240 - 48, 3);
    expect(covers(points, open, { east: 10, north: 6 })).toBe(false);
    expect(covers(points, open, { east: 2, north: 2 })).toBe(true);
    expect(pointInRing({ east: 10, north: 6 }, hole)).toBe(true);
  });

  it("fills an L without the missing corner", () => {
    const ell: PlanPoint[] = [
      { east: 0, north: 0 },
      { east: 10, north: 0 },
      { east: 10, north: 4 },
      { east: 4, north: 4 },
      { east: 4, north: 10 },
      { east: 0, north: 10 },
    ];
    const tris = triangulatePolygon(ell, []);
    expect(triArea(ell, tris)).toBeCloseTo(10 * 4 + 4 * 6, 3);
    expect(covers(ell, tris, { east: 8, north: 8 })).toBe(false);
    expect(covers(ell, tris, { east: 2, north: 2 })).toBe(true);
  });
});
