/**
 * Procedural facade for an extruded footprint. The shader draws the windows.
 * Nothing here is a texture or a network request.
 *
 * A floor is 3.5 m, a typical storey, so the grid scales with the building
 * instead of stretching one row of windows over a tower.
 */

export interface FacadeRgb {
  r: number;
  g: number;
  b: number;
}

/** Metres of wall per storey. The fragment shader uses this same number. */
export const FLOOR_HEIGHT_M = 3.5;

/**
 * Horizontal window spacing in metres: brick, concrete, glass.
 * Wide enough that a bay is still a few pixels across at the close city
 * frame, so the opening reads as a window and not a one-pixel hatch.
 */
export const BAY_METRES = [3.2, 3.85, 4.7] as const;

/**
 * Share of windows that turn on after sunset. Sparse on purpose: a lit city,
 * not a wall of light. Brick, concrete, glass.
 */
export const LIT_WINDOW_CHANCE = [0.11, 0.18, 0.28] as const;

/** 0 brick, 1 concrete, 2 glass. The shader reads the same numbers. */
export type FacadeKind = 0 | 1 | 2;

/**
 * Brick, concrete, glass. They stay apart at city distance, where a
 * window is smaller than a pixel. The roof carries the photograph.
 */
const WALLS: readonly FacadeRgb[] = [
  { r: 0.72, g: 0.5, b: 0.38 },
  { r: 0.73, g: 0.71, b: 0.66 },
  { r: 0.46, g: 0.56, b: 0.66 },
];

/**
 * Screen pixels a storey or a bay must cover before window bays are drawn.
 * Below the fade the grid aliases into speckle, so the wide city keeps
 * stone, sun, and a soft base shadow instead of a shimmering hatch.
 */
export const BAY_FADE_PX = 2.8;
export const BAY_FULL_PX = 4.4;
export const BAY_COL_FADE_PX = 2.2;
export const BAY_COL_FULL_PX = 3.6;

/**
 * Pier, sill, and lintel as a share of the bay and the storey.
 * Brick punches smaller holes. Glass is a curtain of narrow mullions.
 * Order is brick, concrete, glass.
 */
export const BAY_INSET_X = [0.16, 0.12, 0.06] as const;
export const BAY_INSET_LO = [0.2, 0.16, 0.1] as const;
export const BAY_INSET_HI = [0.16, 0.12, 0.08] as const;

/**
 * Recessed glass. Darker than the stone, and a little cooler, so a bay
 * reads as a window rather than a grey stripe. Brick, concrete, glass.
 */
export const GLASS_RGB: readonly FacadeRgb[] = [
  { r: 0.16, g: 0.17, b: 0.18 },
  { r: 0.14, g: 0.16, b: 0.2 },
  { r: 0.11, g: 0.16, b: 0.24 },
];

/** Per-window brightness, then sun on the glass. Both stay near 1. */
export const GLASS_VARY_LO = 0.74;
export const GLASS_VARY_SPAN = 0.42;
export const GLASS_DAY_LO = 0.4;
export const GLASS_DAY_SPAN = 0.7;

/** Solid stone under the first row of windows. */
export const PLINTH_M = 3.2;
export const PLINTH_SHADE = 0.76;
export const PLINTH_FADE_PX = 2.8;
export const PLINTH_FULL_PX = 4.2;

/**
 * Contact shadow. The foot is darker, and the shade is gone by the time
 * a few storeys are up, so a block sits on the photograph.
 */
export const BASE_AO_GROUND = 0.66;
export const BASE_AO_HEIGHT_M = 14;
export const CONTACT_AO = 0.86;
export const CONTACT_HEIGHT_M = 1.8;

/**
 * Per-building stone after the photo mix. The middle stays near the
 * picture. Neighbours differ in brightness and in warmth.
 */
export const TONE_LUMA_LO = 0.86;
export const TONE_LUMA_HI = 1.12;
export const TONE_WARMTH = 0.14;

/** Roof break-up. Grain is the close-up mottling. Sweep is the sun across the slab. */
export const ROOF_GRAIN = 0.12;
export const ROOF_SWEEP = 0.1;

/**
 * When a window cell is only a couple of pixels, its edge width in uv
 * units passes this band and the pane fades out. That is what stops moire.
 */
export const ALIAS_FW_LO = 0.2;
export const ALIAS_FW_HI = 0.4;

function clampRange(n: number): number {
  return Math.min(0.86, Math.max(0.32, n));
}

/** GLSL smoothstep. Shared with the tests so the fade numbers stay honest. */
export function facadeSmoothstep(
  edge0: number,
  edge1: number,
  x: number
): number {
  if (!(edge1 > edge0)) return x < edge0 ? 0 : 1;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

/** Stable unit hash. Neighbours with different seeds do not share a tint. */
export function facadeHashUnit(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Brick is common on low blocks, glass on towers, concrete throughout.
 * `seed` is any stable number (a hashed centroid).
 */
export function facadeKind(heightM: number, seed: number): FacadeKind {
  const roll = facadeHashUnit((Number.isFinite(seed) ? seed : 0) * 1.7 + 4.2);
  const t = clamp01(((Number.isFinite(heightM) ? heightM : 0) - 6) / 90);
  const pBrick = 0.58 + (0.08 - 0.58) * t;
  const pConcrete = 0.32 + (0.3 - 0.32) * t;
  if (roll < pBrick) return 0;
  if (roll < pBrick + pConcrete) return 1;
  return 2;
}

/** 0..1 phase for the window columns. Floors stay locked to the ground. */
export function facadeSeedUnit(seed: number): number {
  return facadeHashUnit(Number.isFinite(seed) ? seed : 0);
}

/**
 * Wall colour in about 0.32 to 0.86. The material sets the hue. A little
 * wobble keeps a row of the same material from looking stamped. An OSM
 * colour, when the tile has one, only tints that.
 */
export function facadeWallRgb(
  heightM: number,
  seed: number,
  osm: FacadeRgb | null
): FacadeRgb {
  const base = WALLS[facadeKind(heightM, seed)];
  const wobble =
    facadeHashUnit((Number.isFinite(seed) ? seed : 0) + 11.2) - 0.5;
  // Luminance only, so neighbours differ in brightness and keep the stone hue.
  let r = base.r + wobble * 0.04;
  let g = base.g + wobble * 0.04;
  let b = base.b + wobble * 0.03;
  if (osm) {
    r = r * 0.78 + osm.r * 0.22;
    g = g * 0.78 + osm.g * 0.22;
    b = b * 0.78 + osm.b * 0.22;
  }
  return { r: clampRange(r), g: clampRange(g), b: clampRange(b) };
}

/**
 * 0 keeps the wall plain. 1 draws window bays.
 * A coarse ground step (the old overview) stays high on a tilted street
 * even when a storey is already several pixels, so it is not used here.
 * The wide city is the small storey, which this fade already drops.
 */
export function facadeDetailAmount(floorPx: number, bayPx: number): number {
  const floor = facadeSmoothstep(BAY_FADE_PX, BAY_FULL_PX, floorPx);
  const bay = facadeSmoothstep(BAY_COL_FADE_PX, BAY_COL_FULL_PX, bayPx);
  return floor * bay;
}

/**
 * 1 is glass, 0 is stone. The ground floor and the cornice stay closed.
 * The shader feathers the same edges; this is the hard opening.
 */
export function windowOpening(
  bayFract: number,
  floorFract: number,
  heightM: number,
  wallHeightM: number,
  kind: FacadeKind
): number {
  const x0 = BAY_INSET_X[kind];
  const y0 = BAY_INSET_LO[kind];
  const y1 = 1 - BAY_INSET_HI[kind];
  const inX = bayFract > x0 && bayFract < 1 - x0 ? 1 : 0;
  const inY = floorFract > y0 && floorFract < y1 ? 1 : 0;
  const abovePlinth = heightM > PLINTH_M + 0.4 ? 1 : 0;
  const belowCornice = wallHeightM - heightM > 1.15 ? 1 : 0;
  return inX * inY * abovePlinth * belowCornice;
}

/** 1 on the ground band when a storey is large enough to draw it. */
export function plinthAmount(heightM: number, floorPx: number): number {
  const h = Math.max(0, Number.isFinite(heightM) ? heightM : 0);
  const band = 1 - facadeSmoothstep(PLINTH_M - 0.35, PLINTH_M + 0.25, h);
  const on = facadeSmoothstep(PLINTH_FADE_PX, PLINTH_FULL_PX, floorPx);
  return band * on;
}

/** Wall multiplier. 1 is full light. The ground contact is the darkest. */
export function baseOcclusion(heightM: number): number {
  const h = Math.max(0, Number.isFinite(heightM) ? heightM : 0);
  const foot = facadeSmoothstep(0, BASE_AO_HEIGHT_M, h);
  let ao = BASE_AO_GROUND + (1 - BASE_AO_GROUND) * foot;
  const contact = facadeSmoothstep(0, CONTACT_HEIGHT_M, h);
  ao *= CONTACT_AO + (1 - CONTACT_AO) * contact;
  return ao;
}

/**
 * Multiplier on the photo-mixed wall. `seed` is the building's 0..1 phase.
 * Two neighbours do not share a brightness or a warm/cool stone.
 */
export function buildingToneShift(seed: number): FacadeRgb {
  const s = clamp01(seed);
  const alt = facadeHashUnit(s * 19.7 + 3.1);
  const luma = TONE_LUMA_LO + (TONE_LUMA_HI - TONE_LUMA_LO) * s;
  const warm = (alt - 0.5) * TONE_WARMTH;
  return {
    r: luma * (1 + warm),
    g: luma * (1 + warm * 0.2),
    b: luma * (1 - warm * 0.85),
  };
}

/**
 * Roof multiplier. `cell` and `sweep` are 0..1. Grain fades with `detail`
 * so a distant roof stays one smooth shade plus the sun sweep.
 */
export function roofVariation(
  cell: number,
  sweep: number,
  detail: number
): number {
  const grain = (clamp01(cell) - 0.5) * ROOF_GRAIN;
  const sun = (clamp01(sweep) - 0.5) * 2 * ROOF_SWEEP;
  return 1 + grain * clamp01(detail) + sun;
}

/**
 * Glass in the opening. Darker than stone, cooler, with a sky sheen on
 * the upper pane and a little difference from one window to the next.
 */
export function glassColor(
  kind: FacadeKind,
  day: number,
  sheen: number,
  vary: number
): FacadeRgb {
  const base = GLASS_RGB[kind];
  const v = GLASS_VARY_LO + clamp01(vary) * GLASS_VARY_SPAN;
  const d = GLASS_DAY_LO + clamp01(day) * GLASS_DAY_SPAN;
  const sh = clamp01(sheen);
  return {
    r: base.r * v * d + 0.05 * sh,
    g: base.g * v * d + 0.08 * sh,
    b: base.b * v * d + 0.13 * sh,
  };
}

/** 0 when a window cell is too small to draw without shimmer. */
export function windowAliasFade(cellPx: number): number {
  const fw = 1 / Math.max(cellPx, 0.001);
  return 1 - facadeSmoothstep(ALIAS_FW_LO, ALIAS_FW_HI, fw);
}

/** GLSL constants, so the shader and the tests share one set of numbers. */
export function facadeGlslConstants(): string {
  const n = (value: number) => value.toFixed(2);
  return `
const float FLOOR_H = ${n(FLOOR_HEIGHT_M)};
const float BAY_BRICK = ${n(BAY_METRES[0])};
const float BAY_CONCRETE = ${n(BAY_METRES[1])};
const float BAY_GLASS = ${n(BAY_METRES[2])};
const float LIT_BRICK = ${n(LIT_WINDOW_CHANCE[0])};
const float LIT_CONCRETE = ${n(LIT_WINDOW_CHANCE[1])};
const float LIT_GLASS = ${n(LIT_WINDOW_CHANCE[2])};
const float BAY_FADE_PX = ${n(BAY_FADE_PX)};
const float BAY_FULL_PX = ${n(BAY_FULL_PX)};
const float BAY_COL_FADE_PX = ${n(BAY_COL_FADE_PX)};
const float BAY_COL_FULL_PX = ${n(BAY_COL_FULL_PX)};
const float INSET_X0 = ${n(BAY_INSET_X[0])};
const float INSET_X1 = ${n(BAY_INSET_X[1])};
const float INSET_X2 = ${n(BAY_INSET_X[2])};
const float INSET_LO0 = ${n(BAY_INSET_LO[0])};
const float INSET_LO1 = ${n(BAY_INSET_LO[1])};
const float INSET_LO2 = ${n(BAY_INSET_LO[2])};
const float INSET_HI0 = ${n(BAY_INSET_HI[0])};
const float INSET_HI1 = ${n(BAY_INSET_HI[1])};
const float INSET_HI2 = ${n(BAY_INSET_HI[2])};
const float GLASS_R0 = ${n(GLASS_RGB[0].r)};
const float GLASS_G0 = ${n(GLASS_RGB[0].g)};
const float GLASS_B0 = ${n(GLASS_RGB[0].b)};
const float GLASS_R1 = ${n(GLASS_RGB[1].r)};
const float GLASS_G1 = ${n(GLASS_RGB[1].g)};
const float GLASS_B1 = ${n(GLASS_RGB[1].b)};
const float GLASS_R2 = ${n(GLASS_RGB[2].r)};
const float GLASS_G2 = ${n(GLASS_RGB[2].g)};
const float GLASS_B2 = ${n(GLASS_RGB[2].b)};
const float GLASS_VARY_LO = ${n(GLASS_VARY_LO)};
const float GLASS_VARY_SPAN = ${n(GLASS_VARY_SPAN)};
const float GLASS_DAY_LO = ${n(GLASS_DAY_LO)};
const float GLASS_DAY_SPAN = ${n(GLASS_DAY_SPAN)};
const float PLINTH_M = ${n(PLINTH_M)};
const float PLINTH_SHADE = ${n(PLINTH_SHADE)};
const float PLINTH_FADE_PX = ${n(PLINTH_FADE_PX)};
const float PLINTH_FULL_PX = ${n(PLINTH_FULL_PX)};
const float AO_GROUND = ${n(BASE_AO_GROUND)};
const float AO_H = ${n(BASE_AO_HEIGHT_M)};
const float AO_CONTACT = ${n(CONTACT_AO)};
const float CONTACT_H = ${n(CONTACT_HEIGHT_M)};
const float TONE_LO = ${n(TONE_LUMA_LO)};
const float TONE_HI = ${n(TONE_LUMA_HI)};
const float TONE_WARM = ${n(TONE_WARMTH)};
const float ROOF_GRAIN = ${n(ROOF_GRAIN)};
const float ROOF_SWEEP = ${n(ROOF_SWEEP)};
const float ALIAS_LO = ${n(ALIAS_FW_LO)};
const float ALIAS_HI = ${n(ALIAS_FW_HI)};
`;
}
