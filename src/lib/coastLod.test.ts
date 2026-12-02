import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { geometryToRings } from "./geojson";
import {
  COAST_DETAIL_DISTANCE,
  COAST_GENERAL_DISTANCE,
  COAST_MIN_ISLAND_PX,
  COAST_TOLERANCE_PX,
  MAX_COAST_CHORD_RAD,
  coastLodWeights,
  coastRadiansPerPixel,
  coastWideOptions,
  generalizeCoastLines,
  indexCoast,
  inlandBorders,
  ringAreaKm2,
} from "./coastLod";

const DEG = Math.PI / 180;

function square(lon: number, lat: number, size: number): [number, number][] {
  return [
    [lon, lat],
    [lon + size, lat],
    [lon + size, lat + size],
    [lon, lat + size],
    [lon, lat],
  ];
}

function chordRadians(line: readonly (readonly [number, number])[]): number {
  const toVec = (lon: number, lat: number) => {
    const p = lat * DEG;
    const l = lon * DEG;
    const c = Math.cos(p);
    return [c * Math.cos(l), c * Math.sin(l), Math.sin(p)];
  };
  let max = 0;
  for (let i = 0; i + 1 < line.length; i++) {
    const a = line[i];
    const b = line[i + 1];
    if (!a || !b) continue;
    const u = toVec(a[0], a[1]);
    const v = toVec(b[0], b[1]);
    const dot = u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
    const angle = Math.acos(Math.min(1, Math.max(-1, dot)));
    if (angle > max) max = angle;
  }
  return max;
}

describe("coastline simplification", () => {
  it("drops points that already sit on the great circle", () => {
    const line: [number, number][] = [];
    for (let lat = 10; lat <= 40; lat += 2) line.push([20, lat]);
    const out = generalizeCoastLines([line], {
      toleranceRad: 0.02,
      minAreaKm2: 0,
    });
    const simplified = out[0] ?? [];
    // The straight run collapses to its ends. A long end-to-end edge is
    // then split so the line mesh does not skip it, and those fill-in
    // points stay on the same meridian.
    expect(simplified[0]).toEqual([20, 10]);
    expect(simplified.at(-1)).toEqual([20, 40]);
    expect(simplified.length).toBeGreaterThan(2);
    expect(simplified.length).toBeLessThan(8);
    for (const point of simplified) {
      expect(point[0]).toBeCloseTo(20, 4);
      expect(point[1]).toBeGreaterThanOrEqual(10 - 1e-6);
      expect(point[1]).toBeLessThanOrEqual(40 + 1e-6);
    }
    expect(simplified.some((point) => point[1] === 20)).toBe(false);
  });

  it("keeps a bend that leaves the chord and drops a smaller one", () => {
    const line: [number, number][] = [
      [0, 0],
      [10, 2],
      [20, 0],
    ];
    const kept = generalizeCoastLines([line], {
      toleranceRad: 1 * DEG,
      minAreaKm2: 0,
    });
    const dropped = generalizeCoastLines([line], {
      toleranceRad: 3 * DEG,
      minAreaKm2: 0,
    });
    expect(kept[0]).toHaveLength(3);
    expect(kept[0]?.[1]).toEqual([10, 2]);
    // The spike is gone. The remaining edge is long, so it is split, and
    // the fill-in point sits on the chord rather than up at the spike.
    const flat = dropped[0] ?? [];
    expect(flat[0]).toEqual([0, 0]);
    expect(flat.at(-1)).toEqual([20, 0]);
    expect(flat.every((point) => Math.abs(point[1]) < 0.05)).toBe(true);
  });

  it("straightens the extra points on a square and keeps the corners", () => {
    const ring: [number, number][] = [
      [0, 0],
      [5, 0],
      [10, 0],
      [10, 5],
      [10, 10],
      [5, 10],
      [0, 10],
      [0, 5],
      [0, 0],
    ];
    const out = generalizeCoastLines([ring], {
      toleranceRad: 0.5 * DEG,
      minAreaKm2: 0,
    });
    const corners = out[0] ?? [];
    expect(corners).toHaveLength(5);
    expect(corners[0]).toEqual(corners.at(-1));
    for (const corner of [
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
    ] as const) {
      expect(
        corners.some(
          (point) => point[0] === corner[0] && point[1] === corner[1]
        )
      ).toBe(true);
    }
  });

  it("drops an island under the area threshold and keeps a large one", () => {
    const small = square(0, 70, 0.4);
    const large = square(0, 0, 10);
    expect(ringAreaKm2(small)).toBeLessThan(5_000);
    expect(ringAreaKm2(large)).toBeGreaterThan(1_000_000);
    const out = generalizeCoastLines([small, large], {
      toleranceRad: 0.2 * DEG,
      minAreaKm2: 20_000,
    });
    expect(out).toHaveLength(1);
    expect(out[0]?.some((point) => point[1] === 0)).toBe(true);
    expect(out[0]?.some((point) => point[1] === 70)).toBe(false);
  });

  it("keeps a continent-sized ring even when the area comes back tiny", () => {
    // A ring this wide is not a speck. Polar coasts can report a small
    // area; dropping them would erase a continent.
    const wide = square(-80, -80, 40);
    const out = generalizeCoastLines([wide], {
      toleranceRad: 0.5 * DEG,
      minAreaKm2: 1e12,
    });
    expect(out).toHaveLength(1);
  });

  it("splits a long simplified edge so the line mesh will draw it", () => {
    const out = generalizeCoastLines(
      [
        [
          [0, 0],
          [0, 80],
        ],
      ],
      { toleranceRad: 1, minAreaKm2: 0 }
    );
    const line = out[0];
    expect(line).toBeDefined();
    expect(line && line.length).toBeGreaterThan(4);
    expect(line && chordRadians(line)).toBeLessThanOrEqual(
      MAX_COAST_CHORD_RAD + 1e-6
    );
    expect(line?.[0]).toEqual([0, 0]);
    expect(line?.at(-1)?.[0]).toBeCloseTo(0, 4);
    expect(line?.at(-1)?.[1]).toBeCloseTo(80, 4);
  });

  it("measures a one-degree square near the published ground area", () => {
    const equator = ringAreaKm2(square(0, 0, 1));
    const north = ringAreaKm2(square(0, 60, 1));
    expect(equator).toBeGreaterThan(11_000);
    expect(equator).toBeLessThan(14_000);
    expect(north).toBeGreaterThan(5_000);
    expect(north).toBeLessThan(equator);
  });
});

describe("wide-view threshold", () => {
  const desktop = {
    distance: COAST_GENERAL_DISTANCE,
    fovDeg: 45,
    viewportHeightPx: 900,
  };

  it("follows the screen: more pixels, or a closer camera, keeps more detail", () => {
    const wide = coastWideOptions(desktop);
    const taller = coastWideOptions({ ...desktop, viewportHeightPx: 1800 });
    const closer = coastWideOptions({ ...desktop, distance: 1.6 });
    expect(taller.toleranceRad).toBeCloseTo(wide.toleranceRad / 2, 8);
    expect(taller.minAreaKm2).toBeCloseTo(wide.minAreaKm2 / 4, 4);
    expect(closer.toleranceRad).toBeLessThan(wide.toleranceRad);
    expect(wide.toleranceRad).toBeCloseTo(
      coastRadiansPerPixel(desktop.distance, 45, 900) * COAST_TOLERANCE_PX,
      8
    );
    expect(wide.minAreaKm2).toBeCloseTo(
      coastRadiansPerPixel(desktop.distance, 45, 900) ** 2 *
        6371 ** 2 *
        COAST_MIN_ISLAND_PX ** 2,
      2
    );
  });

  it("draws a shared border once", () => {
    const ring = square(0, 0, 8);
    const reversed = [...ring].reverse();
    const once = generalizeCoastLines([ring], {
      toleranceRad: 0.2 * DEG,
      minAreaKm2: 0,
    });
    const twice = generalizeCoastLines([ring, reversed], {
      toleranceRad: 0.2 * DEG,
      minAreaKm2: 0,
    });
    expect(twice).toHaveLength(once.length);
    expect(twice.reduce((sum, line) => sum + line.length, 0)).toBe(
      once.reduce((sum, line) => sum + line.length, 0)
    );
  });

  it("leaves out a province line that repeats the country shore", () => {
    const shore: [number, number][] = [
      [0, 40],
      [2, 40],
      [4, 40],
      [6, 40],
    ];
    const repeat: [number, number][] = [
      [0, 40.1],
      [2, 40.05],
      [4, 40.1],
      [6, 40],
    ];
    const fjord: [number, number][] = [
      [0, 41],
      [2, 41],
      [4, 41.2],
      [6, 41],
    ];
    const inland: [number, number][] = [
      [0, 45],
      [3, 45],
      [6, 46],
    ];
    const mixed: [number, number][] = [
      [0, 40.1],
      [2, 40.1],
      [4, 45],
      [6, 46],
      [8, 47],
    ];
    const kept = inlandBorders(
      [repeat, fjord, inland, mixed],
      indexCoast([shore])
    );
    expect(kept).toHaveLength(2);
    expect(kept[0]?.[0]?.[1]).toBe(45);
    expect(kept[1]?.[0]?.[1]).toBe(45);
  });

  it("uses a tolerance coarser than a fjord tooth and finer than a gulf", () => {
    const options = coastWideOptions({
      distance: 2.5,
      fovDeg: 45,
      viewportHeightPx: 900,
    });
    // Canada smoke is distance 2.5. A 0.2 degree tooth is a scribble there.
    // A bend of several degrees (a real gulf) has to survive.
    const tooth: [number, number][] = [];
    for (let i = 0; i <= 24; i++)
      tooth.push([i * 0.35, i % 2 === 0 ? 65 : 65.2]);
    const gulf: [number, number][] = [
      [0, 60],
      [4, 60],
      [4, 64],
      [8, 64],
      [8, 60],
      [12, 60],
    ];
    const smoothed = generalizeCoastLines([tooth], options);
    const kept = generalizeCoastLines([gulf], options);
    expect(smoothed[0] && smoothed[0].length).toBeLessThan(6);
    // The gulf is a few degrees deep, so its inland corners stay.
    expect(kept[0]?.some((point) => point[1] > 62)).toBe(true);
  });

  it("shows only the generalized line on the wide frames, and the full line up close", () => {
    // The tilted Canada frame puts the eye near 2.23. An Atlantic overview
    // is farther. A Norway coast is near 1.32.
    expect(coastLodWeights(2.23)).toEqual({ general: 1, detail: 0 });
    expect(coastLodWeights(2.5)).toEqual({ general: 1, detail: 0 });
    expect(coastLodWeights(3.2)).toEqual({ general: 1, detail: 0 });
    expect(coastLodWeights(1.4)).toEqual({ general: 0, detail: 1 });
    const mid = coastLodWeights(
      (COAST_GENERAL_DISTANCE + COAST_DETAIL_DISTANCE) / 2
    );
    expect(mid.detail).toBeCloseTo(0.5, 5);
    expect(mid.general + mid.detail).toBeCloseTo(1, 8);
  });

  it("blends a small zoom step instead of swapping the line", () => {
    const a = coastLodWeights(2.05);
    const b = coastLodWeights(2.06);
    expect(a.detail).toBeGreaterThan(0);
    expect(a.detail).toBeLessThan(1);
    expect(Math.abs(a.detail - b.detail)).toBeLessThan(0.03);
    expect(a.general + a.detail).toBeCloseTo(1, 8);
    expect(coastLodWeights(Number.NaN)).toEqual({ general: 1, detail: 0 });
  });

  it("thins the shipped coastlines at a wide desktop view and keeps the continents", () => {
    const raw = JSON.parse(
      readFileSync("public/data/countries.geojson", "utf8")
    ) as {
      features: {
        properties: { name: string };
        geometry: Parameters<typeof geometryToRings>[0];
      }[];
    };
    const lines = raw.features.flatMap((feature) =>
      geometryToRings(feature.geometry)
    );
    const before = lines.reduce((sum, ring) => sum + ring.length, 0);
    const options = coastWideOptions(desktop);
    const wide = generalizeCoastLines(lines, options);
    const after = wide.reduce((sum, ring) => sum + ring.length, 0);
    const canada = raw.features.find(
      (feature) => feature.properties.name === "Canada"
    );
    const canadaWide = generalizeCoastLines(
      geometryToRings(canada?.geometry ?? { type: "Polygon", coordinates: [] }),
      options
    );
    expect(lines.length).toBeGreaterThan(250);
    expect(wide.length).toBeLessThan(lines.length * 0.85);
    expect(wide.length).toBeGreaterThan(120);
    expect(after).toBeLessThan(before * 0.45);
    expect(after).toBeGreaterThan(before * 0.06);
    // The archipelago collapses from about thirty rings to the large islands.
    expect(canadaWide.length).toBeGreaterThan(4);
    expect(canadaWide.length).toBeLessThan(16);
    const antarctica = raw.features.find(
      (feature) => feature.properties.name === "Antarctica"
    );
    expect(
      generalizeCoastLines(
        geometryToRings(
          antarctica?.geometry ?? { type: "Polygon", coordinates: [] }
        ),
        options
      ).length
    ).toBeGreaterThan(0);
    for (const ring of wide) {
      expect(chordRadians(ring)).toBeLessThanOrEqual(
        MAX_COAST_CHORD_RAD + 1e-4
      );
    }
  });
});
