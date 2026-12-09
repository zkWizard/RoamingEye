import { Group, LineSegments, Mesh, Points } from "three";
import { describe, expect, it } from "vitest";
import { clipPlanes, ellipsoidRadiusUnits } from "../lib/cameraZoom";
import { LocationHighlight } from "./LocationHighlight";
import { MARKER_CSS_PX, projectedCssDiameter } from "./markerScale";

describe("LocationHighlight", () => {
  it("traces an administrative polygon without adding a point pin", () => {
    const highlight = new LocationHighlight();
    highlight.show({
      lat: 34,
      lon: -118,
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [-118.2, 33.9],
            [-117.9, 33.9],
            [-117.9, 34.1],
            [-118.2, 33.9],
          ],
        ],
      },
    });

    const target = highlight.object.children[0] as Group;
    expect(target.children).toHaveLength(2);
    expect(target.children[0]).toBeInstanceOf(LineSegments);
    expect(target.children[1]).toBeInstanceOf(Points);
  });

  it("traces a state-sized boundary without overflowing the call stack", () => {
    // Nominatim's Texas polygon runs to tens of thousands of vertices; spreading
    // its densified points into one push() call threw a RangeError, which also
    // stopped the search handler before the place panel opened.
    const vertices = 80_000;
    const ring: [number, number][] = [];
    for (let i = 0; i < vertices; i++) {
      const angle = (i / vertices) * 2 * Math.PI;
      ring.push([-99 + 5 * Math.cos(angle), 31 + 5 * Math.sin(angle)]);
    }
    ring.push(ring[0]);

    const highlight = new LocationHighlight();
    highlight.show({
      lat: 31,
      lon: -99,
      geometry: { type: "Polygon", coordinates: [ring] },
    });

    const target = highlight.object.children[0] as Group;
    const points = target.children[1] as Points;
    expect(points.geometry.getAttribute("position").count).toBe(vertices);
  });

  it("uses a pin when no exact boundary is available", () => {
    const highlight = new LocationHighlight();
    highlight.show({ lat: 34, lon: -118, geometry: null });

    const target = highlight.object.children[0] as Group;
    expect(target.children).toHaveLength(1);
    expect(target.children[0]).toBeInstanceOf(Mesh);
  });

  it("keeps a city pin near 24 CSS px from orbit down to the street", () => {
    const highlight = new LocationHighlight();
    highlight.show({ lat: 48.86, lon: 2.35, geometry: null });
    const marker = (highlight.object.children[0] as Group).children[0] as Mesh;
    // 1.027 is a low city frame, about 0.027 above radius 1. The old floor
    // drew that as an ~87 px disc on an 844 px phone.
    const views = [
      { distance: 3.2, height: 900 },
      { distance: 1.027, height: 844 },
      { distance: 1.027, height: 900 },
      { distance: 1.0086, height: 844 },
      { distance: 1.05, height: 400 },
      { distance: 0.997, height: 844 },
    ];
    for (const view of views) {
      highlight.update(view.distance, view.height, 45);
      const center = marker.position.length();
      const dist = view.distance - center;
      expect(dist).toBeGreaterThan(0);
      // The near plane is 12% of the altitude above the ground. A pin
      // closer than that is clipped, which is how a zoom used to swallow
      // the disc.
      const near = clipPlanes(view.distance, ellipsoidRadiusUnits(48.86)).near;
      expect(dist).toBeGreaterThan(near);
      const css = projectedCssDiameter(
        marker.scale.x,
        view.distance,
        center,
        view.height,
        45
      );
      expect(css).toBeGreaterThan(MARKER_CSS_PX - 0.5);
      expect(css).toBeLessThan(MARKER_CSS_PX + 0.5);
    }
  });

  it("hides the pin when the place is on the far side of the globe", () => {
    const highlight = new LocationHighlight();
    highlight.show({ lat: 48.86, lon: 2.35, geometry: null });
    const marker = (highlight.object.children[0] as Group).children[0] as Mesh;
    highlight.update(1.027, 844, 45, marker.position.clone().multiplyScalar(2));
    expect(marker.visible).toBe(true);
    highlight.update(1.027, 844, 45, {
      x: -marker.position.x,
      y: -marker.position.y,
      z: -marker.position.z,
    });
    expect(marker.visible).toBe(false);
  });
});
