import { Vector3 } from "three";

/**
 * World-space sun direction shared with the globe lighting chunk.
 * A default keeps the first frames shaded before that chunk sets the real sun.
 */
const direction = new Vector3(0.42, 0.78, 0.28).normalize();

export function setBuildingSun(x: number, y: number, z: number): void {
  if (!Number.isFinite(x + y + z)) return;
  direction.set(x, y, z);
  if (direction.lengthSq() < 1e-8) return;
  direction.normalize();
}

export function buildingSunDirection(): Vector3 {
  return direction;
}
