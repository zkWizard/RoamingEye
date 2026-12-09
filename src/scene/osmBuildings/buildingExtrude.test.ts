import { describe, expect, it } from "vitest";
import { buildTileGeometry } from "./buildingExtrude";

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
});
