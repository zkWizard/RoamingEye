import { geodeticLatLngToVector3 } from "../../lib/geo";
import type { FireRing } from "./types";

/** Closed outline segments, xyz pairs, sitting on the globe. */
export function ringsToSegments(
  rings: readonly FireRing[],
  radius: number
): Float32Array {
  const out: number[] = [];
  for (const ring of rings) {
    if (ring.length < 2) continue;
    for (let index = 0; index < ring.length; index += 1) {
      const start = ring[index]!;
      const end = ring[(index + 1) % ring.length]!;
      const a = geodeticLatLngToVector3(start[1], start[0], radius);
      const b = geodeticLatLngToVector3(end[1], end[0], radius);
      out.push(a.x, a.y, a.z, b.x, b.y, b.z);
    }
  }
  return new Float32Array(out);
}
