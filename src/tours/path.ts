import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  Points,
  PointsMaterial,
} from "three";
import { geodeticLatLngToVector3 } from "../lib/geo";
import {
  haloLineMesh,
  setHaloOpacity,
  setHaloResolution,
} from "../overlays/haloLines";
import { GLOBE_RADIUS } from "../overlays/types";
import type { TourStop } from "./catalog";
import { tourRouteLines } from "./route";

const PATH_RADIUS = GLOBE_RADIUS * 1.006;

/**
 * A glowing route and stop dots on the globe. Built when a tour starts
 * and removed when the tour closes.
 */
export class TourPath {
  readonly object = new Group();
  private readonly onResize = (): void => {
    setHaloResolution(this.object, window.innerWidth, window.innerHeight);
  };

  constructor() {
    this.object.name = "guided-tour-path";
    this.object.visible = false;
    window.addEventListener("resize", this.onResize);
  }

  show(stops: readonly TourStop[], accent: string): void {
    this.clearMeshes();
    const lines = tourRouteLines(stops);
    const mesh = haloLineMesh(lines, PATH_RADIUS, {
      widthPx: 4.2,
      core: accent,
      halo: "#06101f",
      casing: 0.55,
    });
    if (mesh) {
      mesh.renderOrder = 3;
      this.object.add(mesh);
    }
    const dots = stopDots(stops, accent);
    if (dots) this.object.add(dots);
    setHaloResolution(this.object, window.innerWidth, window.innerHeight);
    setHaloOpacity(this.object, 0.92);
    this.object.visible = true;
  }

  hide(): void {
    this.object.visible = false;
    this.clearMeshes();
  }

  dispose(): void {
    this.hide();
    window.removeEventListener("resize", this.onResize);
  }

  private clearMeshes(): void {
    for (const child of [...this.object.children]) {
      this.object.remove(child);
      const mesh = child as {
        geometry?: { dispose(): void };
        material?: { dispose(): void };
      };
      mesh.geometry?.dispose();
      mesh.material?.dispose();
    }
  }
}

function stopDots(stops: readonly TourStop[], accent: string): Points | null {
  if (stops.length === 0) return null;
  const positions: number[] = [];
  for (const stop of stops) {
    const v = geodeticLatLngToVector3(stop.lat, stop.lon, PATH_RADIUS);
    positions.push(v.x, v.y, v.z);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  const material = new PointsMaterial({
    color: new Color(accent),
    size: 7,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0.95,
    depthTest: false,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 4;
  return points;
}
