/**
 * Directional sun, terrace roofs, a tower crown, and a haze that lets
 * the blocks settle into the photo before they stop. The fragment shader
 * uses the same numbers, via {@link cityLightGlsl}.
 */

import { EDGE_GONE, EDGE_SOLID } from "./buildingEdge";

export interface LightRgb {
  r: number;
  g: number;
  b: number;
}

/**
 * How hard a face turns away from the sun. A wall facing the sun stays
 * bright. A side wall drops, and a back wall stays open rather than black.
 */
export const SUN_WRAP = 0.72;
export const SUN_BIAS = 0.2;

/** Cool shade and warm sun, applied after the photo so the stone stays. */
export const SHADE_GRADE = { r: 0.8, g: 0.88, b: 1.08 } as const;
export const SUN_GRADE = { r: 1.12, g: 1.03, b: 0.86 } as const;

/** Extra darkening at the street. It is gone a few storeys up. */
export const CANYON_GROUND = 0.84;
export const CANYON_H = 16;

/** A row stays stone. A shaft this tall starts to read as glass. */
export const TOWER_LO_M = 52;
export const TOWER_HI_M = 88;

/** Share of a tower, measured down from the roof, that is the darker crown. */
export const CROWN_BAND = 0.11;
export const CROWN_SHADE = 0.7;

/** Cool lift on a tower shaft. A short row stays at white (no change). */
export const SHAFT_COOL = { r: 0.92, g: 0.96, b: 1.05 } as const;

/** Roof finishes. A hip is slate or clay. A flat cap is a terrace. */
export const ROOF_SLATE = { r: 0.9, g: 0.94, b: 1.02 } as const;
export const ROOF_CLAY = { r: 1.16, g: 0.98, b: 0.82 } as const;
export const ROOF_GRAVEL = { r: 1.06, g: 1.04, b: 0.98 } as const;
export const ROOF_MEMBRANE = { r: 0.76, g: 0.78, b: 0.82 } as const;
export const ROOF_PLANTED = { r: 0.74, g: 0.98, b: 0.72 } as const;
export const ROOF_MECHANICAL = { r: 0.7, g: 0.7, b: 0.68 } as const;

/**
 * Haze as a share of the loaded half-width. The neighbourhood you are
 * looking at stays sharp. The rim eases into the photo before the
 * footprints stop, so the city does not end in a hard line.
 */
export const HAZE_START = EDGE_SOLID;
export const HAZE_END = EDGE_GONE;

/** How far a distant block moves toward the soft photo tone. */
export const HAZE_TAKE = 0.6;

/**
 * Marker written onto a footprint whose picture is water. It is not a
 * roof colour: red and green stay at 0, and blue is far below a real
 * river sample, so the shader can drop the whole block.
 */
export const WATER_ROOF = { r: 0, g: 0, b: 0.031 } as const;

/** 0 is shade, 1 is full sun. `ndl` is the face dotted with the sun. */
export function sunDay(ndl: number): number {
  if (!Number.isFinite(ndl)) return SUN_BIAS;
  return clamp01(ndl * SUN_WRAP + SUN_BIAS);
}

/** Cool on the shade side, warm on the lit side. Midday sits near white. */
export function sunGrade(day: number): LightRgb {
  const d = clamp01(day);
  return {
    r: lerp(SHADE_GRADE.r, SUN_GRADE.r, d),
    g: lerp(SHADE_GRADE.g, SUN_GRADE.g, d),
    b: lerp(SHADE_GRADE.b, SUN_GRADE.b, d),
  };
}

/** 1 is open sky. The street is {@link CANYON_GROUND}. */
export function canyonShade(extrudeM: number): number {
  const h = Math.max(0, Number.isFinite(extrudeM) ? extrudeM : 0);
  const t = smoothstep(0, CANYON_H, h);
  return CANYON_GROUND + (1 - CANYON_GROUND) * t;
}

/** 0 is a row. 1 is a tower tall enough for a glass shaft. */
export function towerAmount(heightM: number): number {
  const h = Number.isFinite(heightM) ? heightM : 0;
  return smoothstep(TOWER_LO_M, TOWER_HI_M, h);
}

/** White on a row. A tower shaft picks up a little sky. */
export function towerShaftGrade(heightM: number): LightRgb {
  const t = towerAmount(heightM);
  return {
    r: lerp(1, SHAFT_COOL.r, t),
    g: lerp(1, SHAFT_COOL.g, t),
    b: lerp(1, SHAFT_COOL.b, t),
  };
}

/**
 * 1 on a row and on the lower shaft. The top band of a tower drops
 * toward {@link CROWN_SHADE}, so the crown reads against the glass.
 */
export function towerCrownShade(heightM: number, extrudeM: number): number {
  const tower = towerAmount(heightM);
  if (tower <= 0) return 1;
  const h = Math.max(Number.isFinite(heightM) ? heightM : 0, 1);
  const up = Math.max(0, Number.isFinite(extrudeM) ? extrudeM : 0);
  const fromTop = 1 - Math.min(1, up / h);
  const inCrown = 1 - smoothstep(CROWN_BAND * 0.4, CROWN_BAND, fromTop);
  return 1 - (1 - CROWN_SHADE) * inCrown * tower;
}

export type RoofFinish =
  "slate" | "clay" | "gravel" | "membrane" | "planted" | "mechanical";

/**
 * `flat` is 1 on a flat cap and 0 on a hip. A low pitched roof is tile.
 * A tower cap is the mechanical penthouse. Mid roofs split into gravel,
 * a darker membrane, and a few planted terraces.
 */
export function roofFinish(
  heightM: number,
  seed: number,
  flat: number
): RoofFinish {
  if (towerAmount(heightM) > 0.65) return "mechanical";
  const s = clamp01(seed);
  const pitched = clamp01(flat) < 0.45 && heightM < 28;
  if (pitched) return s < 0.46 ? "slate" : "clay";
  if (s > 0.84 && heightM < 55) return "planted";
  if (s > 0.48) return "membrane";
  return "gravel";
}

const FINISH: Record<RoofFinish, LightRgb> = {
  slate: ROOF_SLATE,
  clay: ROOF_CLAY,
  gravel: ROOF_GRAVEL,
  membrane: ROOF_MEMBRANE,
  planted: ROOF_PLANTED,
  mechanical: ROOF_MECHANICAL,
};

/** Multiplier on the roof colour. Neighbours do not share one slab. */
export function roofTerrace(
  heightM: number,
  seed: number,
  flat: number
): LightRgb {
  return { ...FINISH[roofFinish(heightM, seed, flat)] };
}

/**
 * 0 beside the place you are looking at, 1 once the blocks are about
 * to stop. `halfM` is the loaded square's half-width.
 */
export function horizonHaze(distanceM: number, halfM: number): number {
  if (!(halfM > 0) || !Number.isFinite(distanceM)) return 0;
  const start = halfM * HAZE_START;
  const end = halfM * HAZE_END;
  if (distanceM <= start) return 0;
  if (distanceM >= end) return 1;
  return smoothstep(start, end, distanceM);
}

/** Pull a distant block toward a soft, slightly blue photo tone. */
export function horizonTint(color: LightRgb, haze: number): LightRgb {
  const h = clamp01(haze) * HAZE_TAKE;
  const luma = color.r * 0.3 + color.g * 0.5 + color.b * 0.2;
  const fog = {
    r: luma * 0.9 + 0.07,
    g: luma * 0.93 + 0.08,
    b: luma * 0.86 + 0.13,
  };
  return {
    r: color.r + (fog.r - color.r) * h,
    g: color.g + (fog.g - color.g) * h,
    b: color.b + (fog.b - color.b) * h,
  };
}

/** True for the water marker, not for a grey roof or a missing sample. */
export function isWaterRoof(
  sample: { r: number; g: number; b: number } | null
): boolean {
  if (!sample) return false;
  return (
    sample.r <= 0.01 && sample.g <= 0.01 && sample.b >= 0.02 && sample.b <= 0.05
  );
}

/** GLSL constants, so the shader cannot drift from the tests. */
export function cityLightGlsl(): string {
  const n = (value: number) => value.toFixed(2);
  const vec = (color: LightRgb) =>
    `vec3(${n(color.r)}, ${n(color.g)}, ${n(color.b)})`;
  const haze0 = HAZE_START / EDGE_SOLID;
  const haze1 = HAZE_END / EDGE_GONE;
  return [
    `const float SUN_WRAP = ${n(SUN_WRAP)};`,
    `const float SUN_BIAS = ${n(SUN_BIAS)};`,
    `const vec3 SHADE_GRADE = ${vec(SHADE_GRADE)};`,
    `const vec3 SUN_GRADE = ${vec(SUN_GRADE)};`,
    `const float CANYON_GROUND = ${n(CANYON_GROUND)};`,
    `const float CANYON_H = ${n(CANYON_H)};`,
    `const float TOWER_LO = ${n(TOWER_LO_M)};`,
    `const float TOWER_HI = ${n(TOWER_HI_M)};`,
    `const float CROWN_BAND = ${n(CROWN_BAND)};`,
    `const float CROWN_SHADE = ${n(CROWN_SHADE)};`,
    `const vec3 SHAFT_COOL = ${vec(SHAFT_COOL)};`,
    `const vec3 ROOF_SLATE = ${vec(ROOF_SLATE)};`,
    `const vec3 ROOF_CLAY = ${vec(ROOF_CLAY)};`,
    `const vec3 ROOF_GRAVEL = ${vec(ROOF_GRAVEL)};`,
    `const vec3 ROOF_MEMBRANE = ${vec(ROOF_MEMBRANE)};`,
    `const vec3 ROOF_PLANTED = ${vec(ROOF_PLANTED)};`,
    `const vec3 ROOF_MECHANICAL = ${vec(ROOF_MECHANICAL)};`,
    `const float HAZE_EDGE0 = ${n(haze0)};`,
    `const float HAZE_EDGE1 = ${n(haze1)};`,
    `const float HAZE_TAKE = ${n(HAZE_TAKE)};`,
    `const float WATER_B = ${n(WATER_ROOF.b)};`,
  ].join("\n");
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (!(edge1 > edge0)) return x < edge0 ? 0 : 1;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}
