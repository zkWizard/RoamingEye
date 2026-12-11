/**
 * Walls and roofs take their brightness from the satellite picture.
 * A flat roof stays a touch lighter and a little warmer than the wall,
 * so a courtyard reads as stone instead of cool blue-grey. A night crush
 * is only for a block that has no picture yet: the ground photo is
 * daytime, and crushing the sample paints a near-black carpet.
 */

export interface ToneRgb {
  r: number;
  g: number;
  b: number;
}

/**
 * Multiplier from the shaded wall to the roof. Each channel stays near 1,
 * and red leads a little, so the cap is lighter and warm, like the stone
 * in the picture, not a blue-grey sheet.
 */
export const ROOF_LIFT = { r: 1.05, g: 1.03, b: 1.0 } as const;

/**
 * Extra tint on a low block's cap. Red leads a little and blue drops, so
 * a courtyard roof sits with the warm stone in the picture.
 */
export const LOW_CAP_TINT = { r: 1.08, g: 1.03, b: 0.96 } as const;

/** How far an unsampled wall drops after dark. A sampled wall stays put. */
export const NIGHT_UNSAMPLED = 0.4;

/**
 * Per-block sun on a low building. The two ends average to about 1, so a
 * row stays as bright as the picture and the neighbours still separate.
 * The spread is narrow on purpose: face shade already makes a wall read
 * as a solid, and a wide extra multiplier turned the dark ones into a carpet.
 * Tall towers skip this: their faces already shade.
 */
export const BLOCK_SUN_LO = 0.82;
export const BLOCK_SUN_HI = 1.18;
export const BLOCK_WOBBLE = 0.1;
export const BLOCK_MIN = 0.74;
export const BLOCK_MAX = 1.26;

/**
 * Share of the wall taken from the satellite sample. The photo leads, so
 * a limestone row stays with the picture. The rest is the facade under
 * the sun, which keeps a lit face and a shaded face apart.
 */
export const PHOTO_TAKE = 0.64;

/**
 * Lift for a byte sample. Blue leads a little, so a grey roof does not
 * turn warm, and the add stays small so it does not blow out to white.
 */
export const PHOTO_LIFT = { r: 1.04, g: 1.05, b: 1.08, add: 0.03 } as const;

/**
 * Ground metres per pixel where face normals give way to one sun for the
 * whole block. The city frame is finer than this, so each wall keeps its
 * own light. Farther out, a face is a pixel and the normal is noise.
 */
export const OVERVIEW_MPP_LO = 8;
export const OVERVIEW_MPP_HI = 18;

/** Soft face shade. The dark end is a shaded wall, not a black carpet. */
export const FACE_SHADE_LO = 0.48;
export const FACE_SHADE_HI = 1.14;

/** Shade kept after the photo mix, so a lit face and a shaded face stay apart. */
export const SUN_KEEP_LO = 0.42;
export const SUN_KEEP_HI = 1.2;

/** Luma weights shared with the wall shader. */
export const SHADE_LUMA = { r: 0.3, g: 0.5, b: 0.2 } as const;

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

function clampRange(n: number, lo: number, hi: number): number {
  if (!Number.isFinite(n)) return lo;
  return Math.min(hi, Math.max(lo, n));
}

/** 0 is a face turned from the sun, 1 is a face in the sun. */
export function faceShade(day: number): number {
  const d = clamp01(day);
  return FACE_SHADE_LO + (FACE_SHADE_HI - FACE_SHADE_LO) * d;
}

export function photoTint(sample: ToneRgb): ToneRgb {
  return {
    r: clamp01(sample.r * PHOTO_LIFT.r + PHOTO_LIFT.add),
    g: clamp01(sample.g * PHOTO_LIFT.g + PHOTO_LIFT.add),
    b: clamp01(sample.b * PHOTO_LIFT.b + PHOTO_LIFT.add),
  };
}

/**
 * Wall colour after the sun and the photo mix. `day` is 0 in shade and 1
 * in the sun. A missing sample leaves the facade. The mix is partial, so
 * the two faces stay apart and a grey photo does not wash the block white.
 */
export function shadedWall(
  facade: ToneRgb,
  sample: ToneRgb | null,
  day: number
): ToneRgb {
  const shade = faceShade(day);
  let color: ToneRgb = {
    r: facade.r * shade,
    g: facade.g * shade,
    b: facade.b * shade,
  };
  if (!sample) return color;
  const photo = photoTint(sample);
  const src = Math.max(shadeLuma(facade), 0.2);
  const sunLit = clampRange(shadeLuma(color) / src, SUN_KEEP_LO, SUN_KEEP_HI);
  color = {
    r: color.r * (1 - PHOTO_TAKE) + photo.r * sunLit * PHOTO_TAKE,
    g: color.g * (1 - PHOTO_TAKE) + photo.g * sunLit * PHOTO_TAKE,
    b: color.b * (1 - PHOTO_TAKE) + photo.b * sunLit * PHOTO_TAKE,
  };
  return color;
}

/** GLSL numbers for the wall shade, so the shader cannot drift from the test. */
export function wallShadeGlsl(): string {
  return [
    `const float PHOTO_TAKE = ${PHOTO_TAKE.toFixed(2)};`,
    `const vec3 PHOTO_LIFT = vec3(${PHOTO_LIFT.r.toFixed(2)}, ${PHOTO_LIFT.g.toFixed(2)}, ${PHOTO_LIFT.b.toFixed(2)});`,
    `const float PHOTO_ADD = ${PHOTO_LIFT.add.toFixed(2)};`,
    `const float FACE_LO = ${FACE_SHADE_LO.toFixed(2)};`,
    `const float FACE_HI = ${FACE_SHADE_HI.toFixed(2)};`,
    `const float SUN_KEEP_LO = ${SUN_KEEP_LO.toFixed(2)};`,
    `const float SUN_KEEP_HI = ${SUN_KEEP_HI.toFixed(2)};`,
    `const float BLOCK_WOBBLE = ${BLOCK_WOBBLE.toFixed(2)};`,
    `const float BLOCK_MIN = ${BLOCK_MIN.toFixed(2)};`,
    `const float BLOCK_MAX = ${BLOCK_MAX.toFixed(2)};`,
    `const vec3 SHADE_LUMA = vec3(${SHADE_LUMA.r.toFixed(2)}, ${SHADE_LUMA.g.toFixed(2)}, ${SHADE_LUMA.b.toFixed(2)});`,
    `const float OVERVIEW_LO = ${OVERVIEW_MPP_LO.toFixed(2)};`,
    `const float OVERVIEW_HI = ${OVERVIEW_MPP_HI.toFixed(2)};`,
  ].join("\n");
}

function shadeLuma(color: ToneRgb): number {
  return (
    color.r * SHADE_LUMA.r + color.g * SHADE_LUMA.g + color.b * SHADE_LUMA.b
  );
}

export function toneLuma(color: ToneRgb): number {
  return color.r * 0.2126 + color.g * 0.7152 + color.b * 0.0722;
}
