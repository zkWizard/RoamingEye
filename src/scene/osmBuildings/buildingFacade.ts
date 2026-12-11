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

/** Horizontal window spacing in metres: brick, concrete, glass. */
export const BAY_METRES = [2.55, 3.15, 3.85] as const;

/**
 * Share of windows that turn on after sunset. Sparse on purpose: a lit city,
 * not a wall of light. Brick, concrete, glass.
 */
export const LIT_WINDOW_CHANCE = [0.11, 0.18, 0.28] as const;

/** 0 brick, 1 concrete, 2 glass. The shader reads the same numbers. */
export type FacadeKind = 0 | 1 | 2;

/**
 * Stone, concrete, glass. Stone stays a quiet limestone so a Paris row
 * matches the satellite photo instead of turning pink.
 */
const WALLS: readonly FacadeRgb[] = [
  { r: 0.6, g: 0.58, b: 0.55 },
  { r: 0.66, g: 0.66, b: 0.64 },
  { r: 0.5, g: 0.56, b: 0.62 },
];

/**
 * Screen pixels a storey must cover before that detail is drawn.
 * Below the line, a grid aliases into speckle, so the city frame keeps
 * a parapet and the sun instead.
 */
export const CORNICE_MIN_PX = 3.5;
export const WINDOW_ROW_MIN_PX = 6.5;
export const PANE_MIN_PX = 10.5;

function clampRange(n: number): number {
  return Math.min(0.86, Math.max(0.32, n));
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

/** GLSL constants, so the shader and the tests share one set of numbers. */
export function facadeGlslConstants(): string {
  return `
const float FLOOR_H = ${FLOOR_HEIGHT_M.toFixed(2)};
const float BAY_BRICK = ${BAY_METRES[0].toFixed(2)};
const float BAY_CONCRETE = ${BAY_METRES[1].toFixed(2)};
const float BAY_GLASS = ${BAY_METRES[2].toFixed(2)};
const float LIT_BRICK = ${LIT_WINDOW_CHANCE[0].toFixed(2)};
const float LIT_CONCRETE = ${LIT_WINDOW_CHANCE[1].toFixed(2)};
const float LIT_GLASS = ${LIT_WINDOW_CHANCE[2].toFixed(2)};
const float CORNICE_PX = ${CORNICE_MIN_PX.toFixed(2)};
const float ROW_PX = ${WINDOW_ROW_MIN_PX.toFixed(2)};
const float PANE_PX = ${PANE_MIN_PX.toFixed(2)};
`;
}
