/**
 * Walls and roofs take their brightness from the satellite picture.
 * The roof stays a touch lighter and bluer than the wall. A night crush
 * is only for a block that has no picture yet: the ground photo is
 * daytime, and crushing the sample paints a near-black carpet.
 */

export interface ToneRgb {
  r: number;
  g: number;
  b: number;
}

/**
 * Multiplier from the shaded wall to the roof. Each channel is at least
 * 1, and blue leads, so the cap is lighter and cooler, not a darker brown.
 */
export const ROOF_LIFT = { r: 1.02, g: 1.05, b: 1.14 } as const;

/**
 * Extra tint on a low block's cap. Red drops a little and blue leads, so
 * a zinc roof reads cooler than the limestone wall without going dark.
 */
export const LOW_CAP_TINT = { r: 0.94, g: 1.02, b: 1.2 } as const;

/** How far an unsampled wall drops after dark. A sampled wall stays put. */
export const NIGHT_UNSAMPLED = 0.4;

/**
 * Per-block sun on a low building. The two ends average to about 1, so a
 * row stays as bright as the picture and the neighbours still separate.
 * Tall towers skip this: their faces already shade.
 */
export const BLOCK_SUN_LO = 0.58;
export const BLOCK_SUN_HI = 1.42;
const BLOCK_WOBBLE = 0.22;
const BLOCK_MIN = 0.52;
const BLOCK_MAX = 1.48;

export function roofFromWall(wall: ToneRgb): ToneRgb {
  return {
    r: wall.r * ROOF_LIFT.r,
    g: wall.g * ROOF_LIFT.g,
    b: wall.b * ROOF_LIFT.b,
  };
}

/** GLSL `vec3` of {@link ROOF_LIFT}, so the shader cannot drift from the test. */
export function roofLiftGlsl(): string {
  return `${ROOF_LIFT.r.toFixed(2)}, ${ROOF_LIFT.g.toFixed(2)}, ${ROOF_LIFT.b.toFixed(2)}`;
}

export function lowCapFromWall(wall: ToneRgb): ToneRgb {
  return {
    r: wall.r * LOW_CAP_TINT.r,
    g: wall.g * LOW_CAP_TINT.g,
    b: wall.b * LOW_CAP_TINT.b,
  };
}

export function lowCapGlsl(): string {
  return `${LOW_CAP_TINT.r.toFixed(2)}, ${LOW_CAP_TINT.g.toFixed(2)}, ${LOW_CAP_TINT.b.toFixed(2)}`;
}

/** `along` is 0 when the sun crosses the long wall, 1 when it runs with it. */
export function blockShade(along: number, seed: number): number {
  const a = clamp01(along);
  const s = clamp01(seed);
  const sun = BLOCK_SUN_LO + (BLOCK_SUN_HI - BLOCK_SUN_LO) * a;
  const wobble = (s - 0.5) * BLOCK_WOBBLE;
  return Math.min(BLOCK_MAX, Math.max(BLOCK_MIN, sun + wobble));
}

/**
 * Brightness after the photo mix. `take` is 1 when the footprint has a
 * picture sample. Night then leaves that sample alone.
 */
export function buildingNightDim(night: number, take: number): number {
  const n = clamp01(night);
  const t = clamp01(take);
  return 1 + (NIGHT_UNSAMPLED - 1) * n * (1 - t);
}

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

export function toneLuma(color: ToneRgb): number {
  return color.r * 0.2126 + color.g * 0.7152 + color.b * 0.0722;
}
