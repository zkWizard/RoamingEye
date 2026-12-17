import { MathUtils, Vector3 } from "three";
import { geodeticLatLngToVector3 } from "../../lib/geo";
import type { Position } from "../../lib/geojson";

const SCRATCH_A = new Vector3();

/** Maximum central angle per track segment on the unit sphere. */
const MAX_SEGMENT_DEG = 1.5;

/**
 * Turn WGS84 coordinates into a flat xyz vertex list for Line / LineLoop /
 * LineSegments. Great-circle interpolation keeps long track legs on the globe.
 */
export function linePositionsFromLonLat(
  coordinates: readonly Position[],
  radius: number
): Float32Array {
  if (coordinates.length < 2) return new Float32Array(0);
  const out: number[] = [];
  for (let index = 0; index < coordinates.length - 1; index += 1) {
    const start = coordinates[index]!;
    const end = coordinates[index + 1]!;
    appendGreatCircleSegment(out, start, end, radius);
  }
  return new Float32Array(out);
}

function appendGreatCircleSegment(
  out: number[],
  start: Position,
  end: Position,
  radius: number
): void {
  const a = geodeticLatLngToVector3(start[1], start[0], radius);
  const b = geodeticLatLngToVector3(end[1], end[0], radius);
  const angleDeg = a.angleTo(b) * MathUtils.RAD2DEG;
  const steps = Math.max(1, Math.ceil(angleDeg / MAX_SEGMENT_DEG));
  for (let step = 0; step <= steps; step += 1) {
    const t = step / steps;
    SCRATCH_A.copy(a).lerp(b, t).normalize().multiplyScalar(radius);
    out.push(SCRATCH_A.x, SCRATCH_A.y, SCRATCH_A.z);
  }
}

/** Close a polygon ring into positions for a line or a ribbon. */
export function loopPositionsFromRing(
  ring: readonly Position[],
  radius: number
): Float32Array {
  if (ring.length < 3) return new Float32Array(0);
  const closed = ring[0] === ring[ring.length - 1] ? ring : [...ring, ring[0]!];
  return linePositionsFromLonLat(closed, radius);
}

/** How far the heading mark reaches past the eye, in degrees. */
const ARROW_LENGTH_DEG = 2.4;
const ARROW_HEAD_DEG = 1;
const ARROW_HEAD_HALF_DEG = 0.4;

export interface HeadingArrow {
  shaft: Position[];
  head: Position[];
}

/**
 * A short arrow along the forecast heading. A recorded direction is
 * used when the storm is actually moving. Otherwise the last leg of
 * the track points the way. The shaft starts at the eye so the mark
 * clears the icon.
 */
export function headingArrow(
  coordinates: readonly Position[],
  headingDeg: number | null,
  speedMph: number | null
): HeadingArrow | null {
  if (coordinates.length === 0) return null;
  const eye = coordinates[coordinates.length - 1]!;
  const heading = forecastHeading(coordinates, headingDeg, speedMph);
  if (heading == null) return null;
  const neck = movePoint(eye, ARROW_LENGTH_DEG - ARROW_HEAD_DEG, heading);
  const tip = movePoint(eye, ARROW_LENGTH_DEG, heading);
  const left = movePoint(neck, ARROW_HEAD_HALF_DEG, heading - 90);
  const right = movePoint(neck, ARROW_HEAD_HALF_DEG, heading + 90);
  return { shaft: [eye, neck], head: [left, tip, right] };
}

function forecastHeading(
  coordinates: readonly Position[],
  headingDeg: number | null,
  speedMph: number | null
): number | null {
  if (
    headingDeg != null &&
    speedMph != null &&
    speedMph > 0 &&
    headingDeg >= 0 &&
    headingDeg <= 360
  ) {
    return headingDeg;
  }
  const eye = coordinates[coordinates.length - 1]!;
  for (let index = coordinates.length - 2; index >= 0; index -= 1) {
    const from = coordinates[index]!;
    if (from[0] === eye[0] && from[1] === eye[1]) continue;
    return bearingDeg(from, eye);
  }
  return null;
}

function bearingDeg(from: Position, to: Position): number {
  const rad = Math.PI / 180;
  const lat1 = from[1] * rad;
  const lat2 = to[1] * rad;
  const dLon = (to[0] - from[0]) * rad;
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  return (Math.atan2(y, x) / rad + 360) % 360;
}

function movePoint(
  from: Position,
  distanceDeg: number,
  bearing: number
): Position {
  const rad = Math.PI / 180;
  const delta = distanceDeg * rad;
  const theta = bearing * rad;
  const lat1 = from[1] * rad;
  const lon1 = from[0] * rad;
  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(delta) +
      Math.cos(lat1) * Math.sin(delta) * Math.cos(theta)
  );
  const lon2 =
    lon1 +
    Math.atan2(
      Math.sin(theta) * Math.sin(delta) * Math.cos(lat1),
      Math.cos(delta) - Math.sin(lat1) * Math.sin(lat2)
    );
  let lon = ((lon2 / rad + 540) % 360) - 180;
  if (Object.is(lon, -0)) lon = 0;
  return [lon, lat2 / rad];
}

/** A triangle for the arrow head, lying on the globe. */
export function triangleOnGlobe(
  ring: readonly Position[],
  radius: number
): MeshBuffers | null {
  if (ring.length !== 3) return null;
  const positions = new Float32Array(9);
  ring.forEach((position, index) => {
    const point = geodeticLatLngToVector3(position[1], position[0], radius);
    positions.set([point.x, point.y, point.z], index * 3);
  });
  return { positions, indices: new Uint32Array([0, 1, 2]) };
}

export interface MeshBuffers {
  positions: Float32Array;
  indices: Uint32Array;
}

const SIDE = new Vector3();
const UP = new Vector3();
const TANGENT = new Vector3();
const LEFT = new Vector3();
const RIGHT = new Vector3();
const POINT = new Vector3();

/**
 * A ribbon on the globe along an xyz centerline. Width is in world units
 * (the globe radius is 1), laid flat on the surface so the track stays a
 * line instead of a 1px stroke.
 */
export function ribbonFromCenterline(
  center: Float32Array,
  radius: number,
  halfWidth: number
): MeshBuffers | null {
  const count = Math.floor(center.length / 3);
  if (count < 2 || halfWidth <= 0) return null;
  const positions = new Float32Array(count * 6);
  for (let index = 0; index < count; index += 1) {
    POINT.set(
      center[index * 3]!,
      center[index * 3 + 1]!,
      center[index * 3 + 2]!
    );
    const prev = index === 0 ? 0 : index - 1;
    const next = index === count - 1 ? index : index + 1;
    TANGENT.set(
      center[next * 3]! - center[prev * 3]!,
      center[next * 3 + 1]! - center[prev * 3 + 1]!,
      center[next * 3 + 2]! - center[prev * 3 + 2]!
    );
    UP.copy(POINT);
    if (UP.lengthSq() < 1e-12) UP.set(0, 1, 0);
    else UP.normalize();
    SIDE.crossVectors(UP, TANGENT);
    if (SIDE.lengthSq() < 1e-12) SIDE.set(0, 0, 1).cross(UP);
    SIDE.normalize().multiplyScalar(halfWidth);
    LEFT.copy(POINT).add(SIDE).normalize().multiplyScalar(radius);
    RIGHT.copy(POINT).sub(SIDE).normalize().multiplyScalar(radius);
    positions.set(
      [LEFT.x, LEFT.y, LEFT.z, RIGHT.x, RIGHT.y, RIGHT.z],
      index * 6
    );
  }
  const indices = new Uint32Array((count - 1) * 6);
  let cursor = 0;
  for (let index = 0; index < count - 1; index += 1) {
    const a = index * 2;
    indices[cursor++] = a;
    indices[cursor++] = a + 1;
    indices[cursor++] = a + 2;
    indices[cursor++] = a + 1;
    indices[cursor++] = a + 3;
    indices[cursor++] = a + 2;
  }
  return { positions, indices };
}

interface FlatPoint {
  lon: number;
  lat: number;
}

/** Shift longitudes so a ring that crosses the antimeridian stays continuous. */
export function unwrapRing(ring: readonly Position[]): FlatPoint[] {
  if (ring.length === 0) return [];
  const last = ring[ring.length - 1]!;
  const first = ring[0]!;
  const body =
    ring.length > 1 && last[0] === first[0] && last[1] === first[1]
      ? ring.slice(0, -1)
      : ring.slice();
  const out: FlatPoint[] = [];
  let prev = body[0]?.[0] ?? 0;
  for (const position of body) {
    let lon = position[0];
    const lat = position[1];
    while (lon - prev > 180) lon -= 360;
    while (prev - lon > 180) lon += 360;
    out.push({ lon, lat });
    prev = lon;
  }
  return out;
}

function ringArea(points: readonly FlatPoint[]): number {
  let area = 0;
  for (let index = 0; index < points.length; index += 1) {
    const a = points[index]!;
    const b = points[(index + 1) % points.length]!;
    area += a.lon * b.lat - b.lon * a.lat;
  }
  return area / 2;
}

function turn(a: FlatPoint, b: FlatPoint, c: FlatPoint): number {
  return (b.lon - a.lon) * (c.lat - a.lat) - (b.lat - a.lat) * (c.lon - a.lon);
}

function pointInTriangle(
  p: FlatPoint,
  a: FlatPoint,
  b: FlatPoint,
  c: FlatPoint
): boolean {
  const ab = turn(a, b, p);
  const bc = turn(b, c, p);
  const ca = turn(c, a, p);
  const hasNeg = ab < -1e-12 || bc < -1e-12 || ca < -1e-12;
  const hasPos = ab > 1e-12 || bc > 1e-12 || ca > 1e-12;
  return !(hasNeg && hasPos);
}

/** Ear clip a simple ring. Falls back to a fan if the ring will not clip. */
export function triangulateRing(points: readonly FlatPoint[]): number[] {
  const count = points.length;
  if (count < 3) return [];
  if (count === 3) return [0, 1, 2];
  const ccw = ringArea(points) > 0;
  const index: number[] = points.map((_, i) => i);
  const triangles: number[] = [];
  let guard = count * count;
  while (index.length > 3 && guard > 0) {
    guard -= 1;
    let clipped = false;
    for (let cursor = 0; cursor < index.length; cursor += 1) {
      const i0 = index[(cursor - 1 + index.length) % index.length]!;
      const i1 = index[cursor]!;
      const i2 = index[(cursor + 1) % index.length]!;
      const a = points[i0]!;
      const b = points[i1]!;
      const c = points[i2]!;
      const convex = ccw ? turn(a, b, c) > 1e-12 : turn(a, b, c) < -1e-12;
      if (!convex) continue;
      let blocked = false;
      for (const other of index) {
        if (other === i0 || other === i1 || other === i2) continue;
        if (pointInTriangle(points[other]!, a, b, c)) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;
      triangles.push(i0, i1, i2);
      index.splice(cursor, 1);
      clipped = true;
      break;
    }
    if (!clipped) break;
  }
  if (index.length === 3) {
    triangles.push(index[0]!, index[1]!, index[2]!);
  } else if (triangles.length === 0) {
    for (let cursor = 1; cursor < count - 1; cursor += 1) {
      triangles.push(0, cursor, cursor + 1);
    }
  }
  return triangles;
}

const MAX_FILL_EDGE_DEG = 2.5;

function edgeDegrees(a: FlatPoint, b: FlatPoint): number {
  const start = geodeticLatLngToVector3(a.lat, a.lon, 1);
  const end = geodeticLatLngToVector3(b.lat, b.lon, 1);
  return start.angleTo(end) * MathUtils.RAD2DEG;
}

function midpoint(a: FlatPoint, b: FlatPoint): FlatPoint {
  return { lon: (a.lon + b.lon) / 2, lat: (a.lat + b.lat) / 2 };
}

function pushVertex(
  positions: number[],
  point: FlatPoint,
  radius: number
): void {
  const vector = geodeticLatLngToVector3(point.lat, point.lon, radius);
  positions.push(vector.x, vector.y, vector.z);
}

function emitTriangle(
  a: FlatPoint,
  b: FlatPoint,
  c: FlatPoint,
  radius: number,
  depth: number,
  positions: number[],
  indices: number[]
): void {
  const longest = Math.max(
    edgeDegrees(a, b),
    edgeDegrees(b, c),
    edgeDegrees(c, a)
  );
  if (depth < 6 && longest > MAX_FILL_EDGE_DEG) {
    if (
      edgeDegrees(a, b) >= edgeDegrees(b, c) &&
      edgeDegrees(a, b) >= edgeDegrees(c, a)
    ) {
      const mid = midpoint(a, b);
      emitTriangle(a, mid, c, radius, depth + 1, positions, indices);
      emitTriangle(mid, b, c, radius, depth + 1, positions, indices);
      return;
    }
    if (edgeDegrees(b, c) >= edgeDegrees(c, a)) {
      const mid = midpoint(b, c);
      emitTriangle(a, b, mid, radius, depth + 1, positions, indices);
      emitTriangle(a, mid, c, radius, depth + 1, positions, indices);
      return;
    }
    const mid = midpoint(c, a);
    emitTriangle(a, b, mid, radius, depth + 1, positions, indices);
    emitTriangle(mid, b, c, radius, depth + 1, positions, indices);
    return;
  }
  const base = positions.length / 3;
  pushVertex(positions, a, radius);
  pushVertex(positions, b, radius);
  pushVertex(positions, c, radius);
  indices.push(base, base + 1, base + 2);
}

/**
 * Filled cone on the globe. The ring is triangulated in longitude/latitude,
 * then each triangle is split until it sits on the sphere instead of cutting
 * through it.
 */
export function coneFillGeometry(
  ring: readonly Position[],
  radius: number
): MeshBuffers | null {
  const points = unwrapRing(ring);
  if (points.length < 3) return null;
  const triangles = triangulateRing(points);
  if (triangles.length < 3) return null;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let index = 0; index < triangles.length; index += 3) {
    const a = points[triangles[index]!]!;
    const b = points[triangles[index + 1]!]!;
    const c = points[triangles[index + 2]!]!;
    emitTriangle(a, b, c, radius, 0, positions, indices);
  }
  if (positions.length < 9) return null;
  return {
    positions: new Float32Array(positions),
    indices: new Uint32Array(indices),
  };
}
