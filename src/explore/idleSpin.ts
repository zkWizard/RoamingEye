/**
 * A slow idle turn. It waits, then drifts, and it stops the moment
 * the visitor takes the camera or a story already has it.
 */

/** Quiet pause after the last touch before the globe starts to drift. */
export const IDLE_SPIN_WAIT_MS = 2800;

/** About one full turn in three minutes. Slow enough to watch. */
export const IDLE_SPIN_RAD_PER_SEC = 0.034;

/**
 * A shared link that already names a place should stay on that place.
 * Idle spin waits until the visitor takes the camera.
 */
export function hashHoldsIdleSpin(hash: string): boolean {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  if (!raw) return false;
  const params = new URLSearchParams(raw);
  // A bare Snow water link frames the Rockies before the share link catches up.
  if (
    params.get("layer") === "swe" &&
    (!params.has("lat") || !params.has("lon"))
  ) {
    return true;
  }
  if (!params.has("lat") || !params.has("lon")) return false;
  const lat = Number(params.get("lat"));
  const lon = Number(params.get("lon"));
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lon) <= 180
  );
}

/** A framed Snow water boot stays still until the visitor takes the camera. */
export function bootHoldsIdleSpin(
  hash: string,
  holdFramedView: boolean
): boolean {
  return holdFramedView || hashHoldsIdleSpin(hash);
}

export function idleSpinRadians(input: {
  dtSec: number;
  idleForMs: number;
  reduceMotion: boolean;
  busy: boolean;
}): number {
  if (input.reduceMotion || input.busy) return 0;
  if (!(input.idleForMs >= IDLE_SPIN_WAIT_MS)) return 0;
  if (!(input.dtSec > 0)) return 0;
  const dt = Math.min(input.dtSec, 0.25);
  return IDLE_SPIN_RAD_PER_SEC * dt;
}

export interface TurnableCamera {
  position: {
    x: number;
    y: number;
    z: number;
    set(x: number, y: number, z: number): void;
  };
  lookAt(x: number, y: number, z: number): void;
}

export interface TurnableControls {
  target: { x: number; y: number; z: number };
  update(): void;
}

/** Yaw the nadir camera around the poles. The controls adopt the new eye. */
export function turnCamera(
  camera: TurnableCamera,
  controls: TurnableControls,
  radians: number
): void {
  if (!Number.isFinite(radians) || radians === 0) return;
  const { x, y, z } = camera.position;
  const c = Math.cos(radians);
  const s = Math.sin(radians);
  camera.position.set(x * c + z * s, y, -x * s + z * c);
  camera.lookAt(controls.target.x, controls.target.y, controls.target.z);
  controls.update();
}
