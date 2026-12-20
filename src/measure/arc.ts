import {
  AdditiveBlending,
  CatmullRomCurve3,
  Group,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from "three";
import { geodeticLatLngToVector3, type LatLng } from "../lib/geo";
import { greatCirclePath } from "../lib/measure";
import { GLOBE_RADIUS } from "../overlays/types";

const ARC_RADIUS = GLOBE_RADIUS * 1.016;
const PIN_RADIUS = GLOBE_RADIUS * 1.018;

/**
 * Glowing pins and a smooth great-circle tube on the 3D globe.
 * Lives in its own chunk so the first paint never downloads it.
 */
export class MeasureArc {
  readonly object = new Group();
  private readonly pins = new Group();
  private readonly arcs = new Group();

  constructor() {
    this.object.add(this.arcs, this.pins);
    this.object.renderOrder = 12;
  }

  setStops(stops: readonly LatLng[]): void {
    this.clear();
    for (const stop of stops) this.pins.add(makePin(stop));
    for (let i = 1; i < stops.length; i++) {
      this.arcs.add(makeArc(stops[i - 1], stops[i]));
    }
  }

  clear(): void {
    disposeGroup(this.pins);
    disposeGroup(this.arcs);
  }

  dispose(): void {
    this.clear();
  }
}

function makePin(stop: LatLng): Group {
  const group = new Group();
  const at = geodeticLatLngToVector3(stop.lat, stop.lon, PIN_RADIUS);
  const glow = new Mesh(
    new SphereGeometry(0.012, 16, 16),
    new MeshBasicMaterial({
      color: 0x7af0ff,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: AdditiveBlending,
    })
  );
  const core = new Mesh(
    new SphereGeometry(0.006, 16, 16),
    new MeshBasicMaterial({
      color: 0xf4feff,
      depthWrite: false,
    })
  );
  glow.position.copy(at);
  core.position.copy(at);
  glow.renderOrder = 12;
  core.renderOrder = 13;
  group.add(glow, core);
  return group;
}

function makeArc(a: LatLng, b: LatLng): Group {
  const group = new Group();
  const samples = greatCirclePath(a, b, 72).map((point) =>
    geodeticLatLngToVector3(point.lat, point.lon, ARC_RADIUS)
  );
  const curve = new CatmullRomCurve3(
    samples.map((point) => new Vector3(point.x, point.y, point.z))
  );
  const glow = new Mesh(
    new TubeGeometry(curve, 96, 0.0034, 8, false),
    new MeshBasicMaterial({
      color: 0x5ce1ff,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: AdditiveBlending,
    })
  );
  const core = new Mesh(
    new TubeGeometry(curve, 96, 0.0015, 8, false),
    new MeshBasicMaterial({
      color: 0xf2fdff,
      depthWrite: false,
    })
  );
  glow.renderOrder = 12;
  core.renderOrder = 13;
  group.add(glow, core);
  return group;
}

function disposeGroup(group: Group): void {
  for (const child of [...group.children]) {
    group.remove(child);
    child.traverse((node) => {
      const mesh = node as Mesh;
      mesh.geometry?.dispose();
      const material = mesh.material;
      if (Array.isArray(material)) material.forEach((item) => item.dispose());
      else material?.dispose();
    });
  }
}
