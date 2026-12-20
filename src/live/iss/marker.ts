import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
  Uint32BufferAttribute,
} from "three";
import { latLngToVector3 } from "../../lib/geo";
import { displayRadius } from "../satellites/display";
import {
  pathRuns,
  surfaceRibbon,
  type PathPoint,
} from "../satellites/orbitPath";
import type { IssFix, TrackPoint } from "./orbit";

/**
 * Station marker and the next 90 minutes of ground track.
 * The globe radius is 1, so the marker sits just above the surface.
 */
export class IssMarker {
  readonly object = new Group();
  private readonly body: Mesh;
  private readonly ring: Mesh;
  private readonly path: Mesh;
  private readonly pathGeom = new BufferGeometry();

  constructor() {
    this.body = new Mesh(
      new SphereGeometry(0.022, 18, 18),
      new MeshBasicMaterial({ color: 0xfff7d1 })
    );
    this.ring = new Mesh(
      new SphereGeometry(0.038, 18, 18),
      new MeshBasicMaterial({
        color: 0x4ec4ff,
        transparent: true,
        opacity: 0.42,
      })
    );
    this.path = new Mesh(
      this.pathGeom,
      new MeshBasicMaterial({
        color: 0x6ad0ff,
        side: DoubleSide,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
      })
    );
    this.object.add(this.path, this.ring, this.body);
    this.object.visible = false;
  }

  show(fix: IssFix, track: readonly TrackPoint[]): void {
    this.object.visible = true;
    const radius = displayRadius(fix.altKm);
    const at = latLngToVector3(fix.lat, fix.lon, radius);
    this.body.position.copy(at);
    this.ring.position.copy(at);
    this.drawTrack(track);
  }

  hide(): void {
    this.object.visible = false;
  }

  dispose(): void {
    this.body.geometry.dispose();
    (this.body.material as MeshBasicMaterial).dispose();
    this.ring.geometry.dispose();
    (this.ring.material as MeshBasicMaterial).dispose();
    this.pathGeom.dispose();
    (this.path.material as MeshBasicMaterial).dispose();
  }

  private drawTrack(track: readonly TrackPoint[]): void {
    const points: PathPoint[] = track.map((point) => {
      const at = latLngToVector3(point.lat, point.lon, 1.016);
      return {
        x: at.x,
        y: at.y,
        z: at.z,
        fade: 1,
        minutes: point.minutes,
        taper: 1,
      };
    });
    const runs = pathRuns(points);
    const positions: number[] = [];
    const indices: number[] = [];
    for (const run of runs) {
      const ribbon = surfaceRibbon(run, 0.0048);
      if (!ribbon) continue;
      const base = positions.length / 3;
      for (let i = 0; i < ribbon.positions.length; i += 1) {
        positions.push(ribbon.positions[i] ?? 0);
      }
      for (let i = 0; i < ribbon.indices.length; i += 1) {
        indices.push((ribbon.indices[i] ?? 0) + base);
      }
    }
    this.pathGeom.setAttribute(
      "position",
      new Float32BufferAttribute(positions, 3)
    );
    this.pathGeom.setIndex(new Uint32BufferAttribute(indices, 1));
    this.pathGeom.computeBoundingSphere();
  }
}
