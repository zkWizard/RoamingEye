import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  Points,
  PointsMaterial,
  SphereGeometry,
} from "three";
import { ellipsoidRadiusUnits } from "../lib/cameraZoom";
import { geodeticLatLngToVector3, latLngToVector3 } from "../lib/geo";
import { geometryToRings, type GeoGeometry } from "../lib/geojson";
import { GLOBE_RADIUS } from "../overlays/types";
import { MARKER_CSS_PX, pinPlacement } from "./markerScale";

export interface HighlightTarget {
  lat: number;
  lon: number;
  geometry: GeoGeometry | null;
}

/**
 * Highlights the most recent search result on the globe. Administrative
 * polygon boundaries take precedence; point-like results fall back to a pin.
 * Only one search target is shown at a time.
 */
export class LocationHighlight {
  readonly object = new Group();
  private current: Group | undefined;
  private marker: Mesh | undefined;
  private lat = 0;
  private lon = 0;

  show(target: HighlightTarget): void {
    this.clear();
    const group = new Group();
    const radius = GLOBE_RADIUS * 1.006;

    const hasBoundary =
      target.geometry?.type === "Polygon" ||
      target.geometry?.type === "MultiPolygon";
    if (target.geometry && hasBoundary) {
      const linePositions: number[] = [];
      const pointPositions: number[] = [];
      for (const ring of geometryToRings(target.geometry)) {
        for (let i = 0; i + 1 < ring.length; i++) {
          const a = geodeticLatLngToVector3(ring[i][1], ring[i][0], radius);
          const b = geodeticLatLngToVector3(
            ring[i + 1][1],
            ring[i + 1][0],
            radius
          );
          linePositions.push(a.x, a.y, a.z, b.x, b.y, b.z);
        }
        appendInterpolatedRingPoints(ring, radius, pointPositions);
      }
      const line = makeBoundaryLine(linePositions);
      const points = makeBoundaryPoints(pointPositions);
      line.renderOrder = 10;
      points.renderOrder = 10;
      group.add(line, points);
    } else {
      this.lat = target.lat;
      this.lon = target.lon;
      this.marker = this.makeMarker(target.lat, target.lon);
      group.add(this.marker);
    }
    this.object.add(group);
    this.current = group;
  }

  clear(): void {
    if (!this.current) return;
    this.object.remove(this.current);
    disposeTree(this.current);
    this.current = undefined;
    this.marker = undefined;
  }

  /**
   * Hold the pin at {@link MARKER_CSS_PX} CSS pixels. The old scale used
   * height above radius 1 with a floor of 0.0006, so a city frame (camera
   * only ~0.027 above that radius, pin out at 1.013) drew an ~87 px disc
   * and the disc grew as the camera came closer.
   */
  update(
    cameraDistance: number,
    viewportHeightPx: number,
    fovDeg: number,
    cameraPosition?: { x: number; y: number; z: number }
  ): void {
    const marker = this.marker;
    if (!marker) return;
    // Outside the unit sphere the science shell is the surface in front of
    // the camera, and a pin left on the terrain sits behind it and vanishes
    // as soon as that shell is drawn. Inside the shell (street level) it is
    // behind the camera, so the pin sits on the terrain instead.
    const surface =
      cameraDistance > GLOBE_RADIUS
        ? GLOBE_RADIUS
        : ellipsoidRadiusUnits(this.lat);
    const placed = pinPlacement(
      cameraDistance,
      surface,
      MARKER_CSS_PX,
      viewportHeightPx,
      fovDeg
    );
    marker.position.copy(latLngToVector3(this.lat, this.lon, placed.center));
    marker.scale.setScalar(placed.radius);
    if (cameraPosition) {
      const dot =
        marker.position.x * cameraPosition.x +
        marker.position.y * cameraPosition.y +
        marker.position.z * cameraPosition.z;
      // In front of the camera when the outward normal points toward it.
      marker.visible = dot > marker.position.lengthSq();
    }
  }

  private makeMarker(lat: number, lon: number): Mesh {
    const marker = new Mesh(
      new SphereGeometry(1, 16, 16), // unit sphere; sized via update()
      new MeshBasicMaterial({
        color: 0xffd166,
        depthWrite: false,
        // Drawn after the globe and only while the place faces the camera,
        // so a close zoom cannot bury the dot in the shell and a spin cannot
        // show it through the far side.
        depthTest: false,
      })
    );
    marker.renderOrder = 10;
    marker.position.copy(latLngToVector3(lat, lon, GLOBE_RADIUS * 1.004));
    marker.scale.setScalar(1e-5);
    return marker;
  }
}

function makeBoundaryLine(positions: number[]): LineSegments {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  return new LineSegments(
    geometry,
    new LineBasicMaterial({
      color: 0xffd166,
      depthTest: false,
      depthWrite: false,
    })
  );
}

function makeBoundaryPoints(positions: number[]): Points {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  return new Points(
    geometry,
    new PointsMaterial({
      color: 0xffd166,
      size: 5,
      sizeAttenuation: false,
      depthTest: false,
      depthWrite: false,
    })
  );
}

/**
 * Fill long GeoJSON edges so the selected boundary stays readable in WebGL.
 * Appends into `positions` rather than returning an array for the caller to
 * spread: a state or country boundary densifies to hundreds of thousands of
 * numbers, and spreading that many arguments overflows the call stack.
 */
function appendInterpolatedRingPoints(
  ring: [number, number][],
  radius: number,
  positions: number[]
): void {
  for (let i = 0; i + 1 < ring.length; i++) {
    const [startLon, startLat] = ring[i];
    const [endLon, endLat] = ring[i + 1];
    let lonSpan = endLon - startLon;
    if (lonSpan > 180) lonSpan -= 360;
    if (lonSpan < -180) lonSpan += 360;
    const steps = Math.max(
      1,
      Math.ceil(Math.max(Math.abs(endLat - startLat), Math.abs(lonSpan)) / 0.08)
    );
    for (let step = 0; step < steps; step++) {
      const progress = step / steps;
      const point = geodeticLatLngToVector3(
        startLat + (endLat - startLat) * progress,
        startLon + lonSpan * progress,
        radius
      );
      positions.push(point.x, point.y, point.z);
    }
  }
}

function disposeTree(root: Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as Partial<Mesh>;
    mesh.geometry?.dispose();
    const material = mesh.material;
    if (Array.isArray(material)) material.forEach((m) => m.dispose());
    else material?.dispose();
  });
}
