import { describe, expect, it } from "vitest";
import {
  TILE_CLIP_OVERLAP_M,
  buildTileGeometry,
  tileClipMetres,
} from "./buildingExtrude";

function square(
  lat: number,
  lon: number,
  dLat: number,
  dLon: number
): { lat: number; lon: number }[] {
  return [
    { lat: lat - dLat, lon: lon - dLon },
    { lat: lat - dLat, lon: lon + dLon },
    { lat: lat + dLat, lon: lon + dLon },
    { lat: lat + dLat, lon: lon - dLon },
  ];
}

const base = {
  baseRawM: 20,
  color: { r: 0.6, g: 0.55, b: 0.5 },
  kind: 1,
  seedUnit: 0.3,
};

describe("buildTileGeometry roofs", () => {
  it("lifts a hip above the walls of a low house", () => {
    const geometry = buildTileGeometry(
      [
        {
          ...base,
          ring: square(48.85, 2.35, 0.00008, 0.00011),
          extrudeM: 12,
          roofShape: "hipped",
          roofHeight: 3,
        },
      ],
      48.85,
      2.35
    );
    expect(geometry).not.toBeNull();
    const pos = geometry!.getAttribute("position");
    expect(pos.count).toBe(12);
    let maxZ = 0;
    let eave = false;
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i);
      if (z > maxZ) maxZ = z;
      if (Math.abs(z - 9) < 0.05) eave = true;
    }
    expect(maxZ).toBeCloseTo(12, 4);
    expect(eave).toBe(true);
  });

  it("stores the long wall once, pointing north or east", () => {
    const geometry = buildTileGeometry(
      [
        {
          ...base,
          ring: square(48.85, 2.35, 0.00008, 0.00011),
          extrudeM: 12,
        },
      ],
      48.85,
      2.35
    );
    const axis = geometry!.getAttribute("aAxis");
    const pos = geometry!.getAttribute("position");
    expect(axis.count).toBe(pos.count);
    expect(Math.hypot(axis.getX(0), axis.getY(0))).toBeCloseTo(1, 4);
    expect(axis.getY(0)).toBeGreaterThanOrEqual(-1e-6);
    for (let i = 1; i < axis.count; i++) {
      expect(axis.getX(i)).toBeCloseTo(axis.getX(0), 5);
      expect(axis.getY(i)).toBeCloseTo(axis.getY(0), 5);
    }
  });

  it("leaves a tower with a flat top", () => {
    const geometry = buildTileGeometry(
      [
        {
          ...base,
          ring: square(35.68, 139.76, 0.0001, 0.00012),
          extrudeM: 80,
        },
      ],
      35.68,
      139.76
    );
    const pos = geometry!.getAttribute("position");
    const zs = new Set<number>();
    for (let i = 0; i < pos.count; i++) zs.add(Math.round(pos.getZ(i)));
    expect(zs).toEqual(new Set([0, 80]));
  });

  it("keeps a courtyard ring in the mesh", () => {
    const geometry = buildTileGeometry(
      [
        {
          ...base,
          ring: square(48.86, 2.34, 0.0002, 0.00025),
          holes: [square(48.86, 2.34, 0.00008, 0.00009)],
          extrudeM: 18,
        },
      ],
      48.86,
      2.34
    );
    expect(geometry!.getAttribute("position").count).toBe(16);
  });

  it("drops the cut wall and overlaps the next tile on the east edge", () => {
    const part = {
      ...base,
      ring: square(48.86, 2.35, 0.0004, 0.0005),
      extrudeM: 40,
    };
    const plain = buildTileGeometry([part], 48.86, 2.35);
    const pos = plain!.getAttribute("position");
    let minE = Infinity;
    let maxE = -Infinity;
    for (let i = 0; i < pos.count; i++) {
      minE = Math.min(minE, pos.getX(i));
      maxE = Math.max(maxE, pos.getX(i));
    }
    const cut = buildTileGeometry([part], 48.86, 2.35, {
      minE,
      maxE,
      minN: -1e6,
      maxN: 1e6,
    });
    const cutPos = cut!.getAttribute("position");
    let cutMin = Infinity;
    let cutMax = -Infinity;
    for (let i = 0; i < cutPos.count; i++) {
      cutMin = Math.min(cutMin, cutPos.getX(i));
      cutMax = Math.max(cutMax, cutPos.getX(i));
    }
    expect(cutMax).toBeCloseTo(maxE + TILE_CLIP_OVERLAP_M, 2);
    expect(cutMin).toBeCloseTo(minE, 2);
    expect(plain!.getIndex()!.count - cut!.getIndex()!.count).toBe(12);
  });

  it("cuts a buffered footprint back to the tile without a wall on the cut", () => {
    const part = {
      ...base,
      ring: square(48.86, 2.35, 0.0004, 0.0005),
      extrudeM: 40,
    };
    const plain = buildTileGeometry([part], 48.86, 2.35);
    const pos = plain!.getAttribute("position");
    let minE = Infinity;
    let maxE = -Infinity;
    let minN = Infinity;
    let maxN = -Infinity;
    for (let i = 0; i < pos.count; i++) {
      minE = Math.min(minE, pos.getX(i));
      maxE = Math.max(maxE, pos.getX(i));
      minN = Math.min(minN, pos.getY(i));
      maxN = Math.max(maxN, pos.getY(i));
    }
    const edge = maxE - 30;
    const cut = buildTileGeometry([part], 48.86, 2.35, {
      minE: minE - 50,
      maxE: edge,
      minN: minN - 50,
      maxN: maxN + 50,
    });
    const cutPos = cut!.getAttribute("position");
    let cutMax = -Infinity;
    for (let i = 0; i < cutPos.count; i++) {
      cutMax = Math.max(cutMax, cutPos.getX(i));
      expect(cutPos.getX(i)).toBeLessThanOrEqual(
        edge + TILE_CLIP_OVERLAP_M + 0.05
      );
    }
    expect(cutMax).toBeCloseTo(edge + TILE_CLIP_OVERLAP_M, 1);
    expect(plain!.getIndex()!.count - cut!.getIndex()!.count).toBe(6);
  });

  it("centres a zoom-14 clip on the tile", () => {
    const clip = tileClipMetres(8298, 5636, 14);
    expect(clip.maxE).toBeGreaterThan(400);
    expect(clip.minE).toBeLessThan(-400);
    expect(Math.abs(clip.minE + clip.maxE)).toBeLessThan(2);
    expect(clip.maxN).toBeGreaterThan(400);
    expect(clip.minN).toBeLessThan(-400);
    expect(clip.maxE - clip.minE).toBeGreaterThan(900);
    expect(clip.maxE - clip.minE).toBeLessThan(2200);
  });
});
