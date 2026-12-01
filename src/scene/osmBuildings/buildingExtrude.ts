import {
  BufferGeometry,
  Float32BufferAttribute,
  Mesh,
  MeshLambertMaterial,
} from "three";
import { WGS84_ELLIPSOID } from "3d-tiles-renderer/three";
import type { Matrix4, Quaternion, Vector3 } from "three";

const DEG2RAD = Math.PI / 180;
const EARTH_M = 6_371_000;

function enuMetres(
  latDeg: number,
  lonDeg: number,
  refLat: number,
  refLon: number
): { east: number; north: number } {
  const north = (latDeg - refLat) * DEG2RAD * EARTH_M;
  const east =
    (lonDeg - refLon) * DEG2RAD * EARTH_M * Math.cos(refLat * DEG2RAD);
  return { east, north };
}

function prismGeometry(
  ring: { east: number; north: number }[],
  heightM: number
): BufferGeometry {
  const n = ring.length;
  const verts: number[] = [];
  const idx: number[] = [];

  // East-north-up: X east, Y north, Z up. Matches Ellipsoid.getEastNorthUpFrame.
  for (const p of ring) {
    verts.push(p.east, p.north, 0);
  }
  for (const p of ring) {
    verts.push(p.east, p.north, heightM);
  }

  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const b0 = i;
    const b1 = j;
    const t0 = n + i;
    const t1 = n + j;
    idx.push(b0, b1, t0, b1, t1, t0);
  }
  for (let i = 1; i < n - 1; i++) {
    idx.push(n, n + i, n + i + 1);
  }
  for (let i = 1; i < n - 1; i++) {
    idx.push(0, i + 1, i);
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(verts, 3));
  geometry.setIndex(idx);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Extruded footprint in the local east-north-up frame at (refLat, refLon).
 */
export function extrudeFootprintMesh(
  ring: { x: number; y: number }[],
  latLngOf: (x: number, y: number) => { lat: number; lon: number },
  heightM: number,
  baseHeightM: number,
  material: MeshLambertMaterial,
  scratch: {
    pos: Vector3;
    matrix: Matrix4;
    quat: Quaternion;
    origin: Vector3;
    scale: Vector3;
  }
): Mesh | null {
  if (ring.length < 3 || !(heightM > 0.5)) return null;

  let sumLat = 0;
  let sumLon = 0;
  const pts: { lat: number; lon: number }[] = [];
  for (const pt of ring) {
    const ll = latLngOf(pt.x, pt.y);
    pts.push(ll);
    sumLat += ll.lat;
    sumLon += ll.lon;
  }
  const refLat = sumLat / pts.length;
  const refLon = sumLon / pts.length;

  const enuRing = pts.map((p) => enuMetres(p.lat, p.lon, refLat, refLon));
  const geometry = prismGeometry(enuRing, heightM);

  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.layers.enable(1);

  WGS84_ELLIPSOID.getCartographicToPosition(
    refLat * DEG2RAD,
    refLon * DEG2RAD,
    baseHeightM,
    scratch.pos
  );
  mesh.position.copy(scratch.pos);
  WGS84_ELLIPSOID.getEastNorthUpFrame(
    refLat * DEG2RAD,
    refLon * DEG2RAD,
    baseHeightM,
    scratch.matrix
  );
  scratch.matrix.decompose(scratch.origin, scratch.quat, scratch.scale);
  mesh.quaternion.copy(scratch.quat);
  return mesh;
}
