import {
  BufferGeometry,
  Float32BufferAttribute,
  Matrix4,
  Quaternion,
  Uint32BufferAttribute,
  Vector3,
} from "three";
import { WGS84_ELLIPSOID } from "3d-tiles-renderer/three";
import { ensureCounterClockwise, type PlanPoint } from "./buildingPlacement";
import type { Rgb } from "./buildingTint";

const DEG2RAD = Math.PI / 180;
const EARTH_M = 6_371_000;
/** Curved facades past this are stepped. A city tile stays one modest mesh. */
const MAX_RING = 40;

const _matrix = new Matrix4();
const _quat = new Quaternion();
const _origin = new Vector3();
const _scale = new Vector3();
const _pos = new Vector3();

export interface FootprintPart {
  ring: { lat: number; lon: number }[];
  /** Metres of wall, from the part's base to its top. */
  extrudeM: number;
  /** Unscaled metres above the ellipsoid. The shader applies height scale. */
  baseRawM: number;
  color: Rgb;
  /** 0 brick, 1 concrete, 2 glass. */
  kind: number;
  /** 0..1. Shifts window columns. Floors stay locked to the ground. */
  seedUnit: number;
  /** Satellite tint for the roof. Null keeps the plain shade. */
  roof?: Rgb | null;
}

function enu(
  latDeg: number,
  lonDeg: number,
  refLat: number,
  refLon: number
): PlanPoint {
  const north = (latDeg - refLat) * DEG2RAD * EARTH_M;
  const east =
    (lonDeg - refLon) * DEG2RAD * EARTH_M * Math.cos(refLat * DEG2RAD);
  return { east, north };
}

function decimate<T>(ring: T[]): T[] {
  if (ring.length <= MAX_RING) return ring;
  const step = Math.ceil(ring.length / MAX_RING);
  const out: T[] = [];
  for (let i = 0; i < ring.length; i += step) out.push(ring[i]);
  return out;
}

function uniqueOpen(
  ring: { lat: number; lon: number }[]
): { lat: number; lon: number }[] {
  const open = ring.slice();
  const last = open[open.length - 1];
  const first = open[0];
  if (
    last &&
    first &&
    last.lat === first.lat &&
    last.lon === first.lon &&
    open.length > 1
  ) {
    open.pop();
  }
  return decimate(open);
}

/**
 * One mesh for a tile: every footprint in the tile's east-north-up frame,
 * sitting on the ellipsoid. Ground lift is a per-vertex `aBase` attribute.
 */
export function buildTileGeometry(
  parts: readonly FootprintPart[],
  tileLat: number,
  tileLon: number
): BufferGeometry | null {
  const positions: number[] = [];
  const bases: number[] = [];
  const colors: number[] = [];
  const roofs: number[] = [];
  const facades: number[] = [];
  const indices: number[] = [];
  const roofCounts: number[] = [];

  for (const part of parts) {
    if (!(part.extrudeM > 0.5)) {
      roofCounts.push(0);
      continue;
    }
    const open = uniqueOpen(part.ring);
    if (open.length < 3) {
      roofCounts.push(0);
      continue;
    }
    const plan = ensureCounterClockwise(
      open.map((p) => enu(p.lat, p.lon, tileLat, tileLon))
    );
    if (plan.length < 3) {
      roofCounts.push(0);
      continue;
    }
    const base = indices.length === 0 ? 0 : positions.length / 3;
    const n = plan.length;
    const h = part.extrudeM;
    const pushVert = (east: number, north: number, z: number) => {
      positions.push(east, north, z);
      bases.push(part.baseRawM);
      colors.push(part.color.r, part.color.g, part.color.b);
      roofs.push(part.roof?.r ?? 0, part.roof?.g ?? 0, part.roof?.b ?? 0);
      facades.push(h, part.seedUnit, part.kind);
    };
    for (const p of plan) pushVert(p.east, p.north, 0);
    for (const p of plan) pushVert(p.east, p.north, h);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const b0 = base + i;
      const b1 = base + j;
      const t0 = base + n + i;
      const t1 = base + n + j;
      indices.push(b0, b1, t0, b1, t1, t0);
    }
    for (let i = 1; i < n - 1; i++) {
      indices.push(base + n, base + n + i, base + n + i + 1);
    }
    for (let i = 1; i < n - 1; i++) {
      indices.push(base, base + i + 1, base + i);
    }
    roofCounts.push(n * 2);
  }

  if (positions.length === 0) return null;
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("aBase", new Float32BufferAttribute(bases, 1));
  geometry.setAttribute("aColor", new Float32BufferAttribute(colors, 3));
  geometry.setAttribute("aRoof", new Float32BufferAttribute(roofs, 3));
  geometry.setAttribute("aFacade", new Float32BufferAttribute(facades, 3));
  geometry.setIndex(new Uint32BufferAttribute(indices, 1));
  geometry.userData.roofCounts = roofCounts;
  geometry.computeBoundingSphere();
  if (geometry.boundingSphere) geometry.boundingSphere.radius += 500;
  return geometry;
}

/**
 * Paint roof samples onto a mesh that was built before the picture arrived.
 * Counts line up with the parts passed to {@link buildTileGeometry}.
 */
export function writeRoofAttribute(
  geometry: BufferGeometry,
  parts: readonly { roof?: Rgb | null }[]
): void {
  const attr = geometry.getAttribute("aRoof");
  const counts = geometry.userData.roofCounts as number[] | undefined;
  if (!attr || !counts || !("setXYZ" in attr)) return;
  let vertex = 0;
  for (let i = 0; i < counts.length; i++) {
    const n = counts[i];
    const roof = parts[i]?.roof;
    if (roof && n > 0) {
      for (let v = 0; v < n; v++) {
        attr.setXYZ(vertex + v, roof.r, roof.g, roof.b);
      }
    }
    vertex += n;
  }
  attr.needsUpdate = true;
}

/** Place a tile mesh on the ellipsoid. Vertices are metres in the ENU frame. */
export function placeOnEllipsoid(
  target: { position: Vector3; quaternion: Quaternion },
  latDeg: number,
  lonDeg: number
): void {
  const lat = latDeg * DEG2RAD;
  const lon = lonDeg * DEG2RAD;
  WGS84_ELLIPSOID.getCartographicToPosition(lat, lon, 0, _pos);
  target.position.copy(_pos);
  WGS84_ELLIPSOID.getEastNorthUpFrame(lat, lon, 0, _matrix);
  _matrix.decompose(_origin, _quat, _scale);
  target.quaternion.copy(_quat);
}
