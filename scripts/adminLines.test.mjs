import { describe, expect, it } from "vitest";
import { interiorAdminLines, simplifyFlatLines } from "./adminLines.mjs";

function province(admin, ring) {
  return {
    properties: { admin, name: admin },
    geometry: { type: "Polygon", coordinates: [ring] },
  };
}

/** A shared border from (10, 0) to (10, 4), with small noise and one real bend. */
function wigglyEdge() {
  const edge = [];
  for (let i = 0; i <= 40; i++) {
    const lat = i * 0.1;
    const lon = i % 2 === 0 ? 10 : 10.01;
    edge.push([lon, lat]);
  }
  edge[20] = [10.4, 2];
  return edge;
}

function pairOf(edge, leftAdmin, rightAdmin) {
  const left = [[0, 0], ...edge, [0, 4], [0, 0]];
  const right = [[20, 0], [20, 4], ...edge.slice().reverse(), [20, 0]];
  return [province(leftAdmin, left), province(rightAdmin, right)];
}

function pairs(line) {
  const out = [];
  for (let i = 0; i + 1 < line.length; i += 2) out.push([line[i], line[i + 1]]);
  return out;
}

describe("interior admin lines", () => {
  it("drops coasts and keeps the border two provinces of one country share", () => {
    const edge = [
      [10, 0],
      [10, 2],
      [10, 4],
    ];
    const lines = interiorAdminLines(pairOf(edge, "Canada", "Canada"), 0.05);
    expect(lines.length).toBeGreaterThan(0);
    const points = lines.flatMap(pairs);
    expect(points.some(([lon]) => lon < 5 || lon > 15)).toBe(false);
    expect(points.some(([, lat]) => Math.abs(lat) < 0.05)).toBe(true);
    expect(points.some(([, lat]) => Math.abs(lat - 4) < 0.05)).toBe(true);
  });

  it("drops a national border and a coast that no second province shares", () => {
    const edge = wigglyEdge();
    expect(interiorAdminLines(pairOf(edge, "Germany", "France"), 0.05)).toEqual(
      []
    );
    expect(
      interiorAdminLines(
        [province("Germany", [[0, 0], ...edge, [0, 4], [0, 0]])],
        0.05
      )
    ).toEqual([]);
  });

  it("simplifies a shared border and keeps a bend past the tolerance", () => {
    const noisy = [];
    for (let i = 0; i <= 40; i++) {
      const lat = i * 0.1;
      noisy.push([10 + (i % 2 === 0 ? 0 : 0.01), lat]);
    }
    const collapsed = interiorAdminLines(
      pairOf(noisy, "Germany", "Germany"),
      0.05
    );
    const collapsedPoints = collapsed.flatMap(pairs);
    expect(collapsedPoints.length).toBeLessThan(6);
    expect(collapsedPoints.every(([lon]) => Math.abs(lon - 10) <= 0.01)).toBe(
      true
    );

    const bent = [];
    for (let i = 0; i <= 40; i++) bent.push([10, i * 0.1]);
    // 0.12° bumps stay at the close tolerance and drop at the coarse one.
    // The 0.6° corner stays in both.
    bent[10] = [10.12, 1];
    bent[20] = [10.6, 2];
    bent[30] = [10.12, 3];
    const lines = interiorAdminLines(pairOf(bent, "Germany", "Germany"), 0.03);
    const points = lines.flatMap(pairs);
    expect(points.length).toBeGreaterThan(2);
    expect(points.length).toBeLessThan(bent.length / 2);
    expect(points.some(([lon]) => lon > 10.4)).toBe(true);
    expect(points.some(([lon]) => Math.abs(lon - 10.12) < 0.001)).toBe(true);
    const coarse = simplifyFlatLines(lines, 0.2);
    const coarsePoints = coarse.flatMap(pairs);
    expect(coarsePoints.length).toBeLessThan(points.length);
    expect(coarsePoints.some(([lon]) => lon > 10.4)).toBe(true);
    expect(coarsePoints.some(([lon]) => Math.abs(lon - 10.12) < 0.001)).toBe(
      false
    );
  });

  it("does not stroke a shared border across the antimeridian", () => {
    const edge = [
      [179.7, 10],
      [179.9, 10.5],
      [-179.9, 11],
      [-179.7, 11.5],
    ];
    const left = [[179, 10], ...edge, [179, 11.5], [179, 10]];
    const right = [
      [-179, 10],
      ...edge.slice().reverse(),
      [-179, 11.5],
      [-179, 10],
    ];
    const lines = interiorAdminLines(
      [province("Fiji", left), province("Fiji", right)],
      0.02
    );
    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) {
      const pts = pairs(line);
      for (let i = 1; i < pts.length; i++) {
        expect(Math.abs(pts[i][0] - pts[i - 1][0])).toBeLessThanOrEqual(180);
      }
      expect(pts.some(([lon]) => Math.abs(Math.abs(lon) - 179) < 0.05)).toBe(
        false
      );
    }
  });
});
