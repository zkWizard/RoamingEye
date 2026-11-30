import { MathUtils, Vector3 } from "three";
import { latLngToVector3 } from "../../lib/geo";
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
  const a = latLngToVector3(start[1], start[0], radius);
  const b = latLngToVector3(end[1], end[0], radius);
  const angleDeg = a.angleTo(b) * MathUtils.RAD2DEG;
  const steps = Math.max(1, Math.ceil(angleDeg / MAX_SEGMENT_DEG));
  for (let step = 0; step <= steps; step += 1) {
    const t = step / steps;
    SCRATCH_A.copy(a).lerp(b, t).normalize().multiplyScalar(radius);
    out.push(SCRATCH_A.x, SCRATCH_A.y, SCRATCH_A.z);
  }
}

/** Close a polygon ring into positions for LineLoop. */
export function loopPositionsFromRing(
  ring: readonly Position[],
  radius: number
): Float32Array {
  if (ring.length < 3) return new Float32Array(0);
  const closed = ring[0] === ring[ring.length - 1] ? ring : [...ring, ring[0]!];
  return linePositionsFromLonLat(closed, radius);
}
