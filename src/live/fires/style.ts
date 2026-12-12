/**
 * How an active-fire detection is drawn.
 *
 * VIIRS reports fire radiative power (FRP) in megawatts. On a typical day
 * half the pixels are under 2 MW and only about one in a hundred reaches
 * 25 MW. The heat value maps that range onto 0..1 so a quiet pixel stays
 * small and faint and a strong pixel stays bright.
 *
 * Point size is in CSS pixels. From far enough to see a whole continent the
 * marks are small pinpoints, so the coast stays visible. They grow as the
 * camera comes closer, and stop growing before a street-level view turns
 * each detection into a disc. One shader draws every detection. The
 * per-frame work is two uniforms.
 */

export const FIRE_REF_DEPTH = 2.2;
export const FIRE_ZOOM_EXP = 0.92;
export const FIRE_ZOOM_MIN = 0.7;
export const FIRE_ZOOM_MAX = 4.6;
export const FIRE_SIZE_MIN_PX = 1.7;
export const FIRE_SIZE_MAX_PX = 3.2;
export const FIRE_ALPHA_MIN = 0.62;
export const FIRE_ALPHA_MAX = 0.88;
/** FRP at or below this draws at the faint end of the ramp. */
export const FIRE_FRP_QUIET_MW = 0.6;
/** FRP at or above this draws at full size and opacity. */
export const FIRE_FRP_STRONG_MW = 25;
/** A detection with no FRP stays visible, between faint and strong. */
export const FIRE_UNKNOWN_HEAT = 0.4;
/** Whole-globe views fade a little more so a dense band stays a dusting. */
export const FIRE_FAR_ALPHA = 0.72;
const FAR_FADE_NEAR = 0.55;
const FAR_FADE_FAR = 2.05;
/**
 * A short viewport shrinks the far view only. Up close the dots stay full
 * size, so a phone can still tap them.
 */
export const FIRE_FIT_NEAR = 0.4;
export const FIRE_FIT_FAR = 1.6;
/** Where the dark rim of the sprite starts. Farther out, the rim is thinner. */
const RIM_NEAR = 0.36;
const RIM_FAR = 0.78;
/** Shortest side of a desktop view. A phone shrinks the far view down to 0.8. */
const FIT_REFERENCE_PX = 900;
const FIT_MIN = 0.8;

function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = clamp01((value - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/** 0 for a quiet pixel, 1 for a strong one. Missing FRP is the middle. */
export function fireIntensity(frp: number | null): number {
  if (frp === null || !Number.isFinite(frp)) return FIRE_UNKNOWN_HEAT;
  if (frp <= FIRE_FRP_QUIET_MW) return 0;
  if (frp >= FIRE_FRP_STRONG_MW) return 1;
  const quiet = Math.log10(FIRE_FRP_QUIET_MW);
  const strong = Math.log10(FIRE_FRP_STRONG_MW);
  return clamp01((Math.log10(frp) - quiet) / (strong - quiet));
}

/**
 * Scale relative to a whole-globe view. `viewDepth` is the camera-to-point
 * distance in world units (globe radius is 1).
 */
export function fireZoom(viewDepth: number): number {
  const depth =
    Number.isFinite(viewDepth) && viewDepth > 0 ? viewDepth : FIRE_REF_DEPTH;
  const zoom = Math.pow(FIRE_REF_DEPTH / Math.max(depth, 0.02), FIRE_ZOOM_EXP);
  return Math.min(FIRE_ZOOM_MAX, Math.max(FIRE_ZOOM_MIN, zoom));
}

/** Shrink points on a short viewport so a phone globe does not blob. */
export function fireScreenFit(minSidePx: number): number {
  if (!Number.isFinite(minSidePx) || minSidePx <= 0) return 1;
  return Math.min(1, Math.max(FIT_MIN, minSidePx / FIT_REFERENCE_PX));
}

/**
 * Viewport fit used at this distance. The phone shrink applies to the far
 * view. A close view uses the full size.
 */
export function fireAppliedFit(minSidePx: number, viewDepth: number): number {
  const fit = fireScreenFit(minSidePx);
  const depth =
    Number.isFinite(viewDepth) && viewDepth > 0 ? viewDepth : FIRE_REF_DEPTH;
  const far = smoothstep(FIRE_FIT_NEAR, FIRE_FIT_FAR, depth);
  return 1 - far * (1 - fit);
}

/** CSS-pixel diameter at the centre of the sprite. */
export function firePointPixels(
  intensity: number,
  viewDepth: number,
  minSidePx = FIT_REFERENCE_PX
): number {
  const heat = clamp01(intensity);
  const span = FIRE_SIZE_MAX_PX - FIRE_SIZE_MIN_PX;
  return (
    (FIRE_SIZE_MIN_PX + span * heat) *
    fireZoom(viewDepth) *
    fireAppliedFit(minSidePx, viewDepth)
  );
}

/** 0..1 disk radius where the dark rim begins. Larger means a thinner rim. */
export function fireRimStart(viewDepth: number): number {
  const depth =
    Number.isFinite(viewDepth) && viewDepth > 0 ? viewDepth : FIRE_REF_DEPTH;
  const far = smoothstep(FAR_FADE_NEAR, FAR_FADE_FAR, depth);
  return RIM_NEAR + (RIM_FAR - RIM_NEAR) * far;
}

/** Opacity at the centre of the sprite, before the soft edge. */
export function firePointOpacity(intensity: number, viewDepth: number): number {
  const heat = clamp01(intensity);
  const alpha = FIRE_ALPHA_MIN + (FIRE_ALPHA_MAX - FIRE_ALPHA_MIN) * heat;
  const depth =
    Number.isFinite(viewDepth) && viewDepth > 0 ? viewDepth : FIRE_REF_DEPTH;
  const far = smoothstep(FAR_FADE_NEAR, FAR_FADE_FAR, depth);
  return alpha * (1 - far * (1 - FIRE_FAR_ALPHA));
}

/**
 * Draw order, faintest first. A strong fire then paints over the quiet
 * pixels around it. The returned indices point into the detection list.
 */
export function fireDrawOrder(heats: ArrayLike<number>): Uint32Array {
  const index = new Uint32Array(heats.length);
  for (let i = 0; i < index.length; i += 1) index[i] = i;
  const order = Array.from(index);
  order.sort((a, b) => {
    const delta = heats[a]! - heats[b]!;
    return delta !== 0 ? delta : a - b;
  });
  for (let i = 0; i < order.length; i += 1) index[i] = order[i]!;
  return index;
}

const num = (value: number): string => String(value);

export const FIRE_POINT_VERTEX = /* glsl */ `
attribute float aHeat;
uniform float uFit;
uniform float uPixelRatio;
varying float vHeat;
varying float vDepth;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float dist = max(-mv.z, 0.02);
  float zoom = clamp(pow(${num(FIRE_REF_DEPTH)} / dist, ${num(FIRE_ZOOM_EXP)}), ${num(FIRE_ZOOM_MIN)}, ${num(FIRE_ZOOM_MAX)});
  float farFit = smoothstep(${num(FIRE_FIT_NEAR)}, ${num(FIRE_FIT_FAR)}, dist);
  float fit = mix(1.0, uFit, farFit);
  float px = mix(${num(FIRE_SIZE_MIN_PX)}, ${num(FIRE_SIZE_MAX_PX)}, aHeat) * zoom * fit;
  gl_PointSize = max(px * uPixelRatio, 1.25);
  vHeat = aHeat;
  vDepth = dist;
  gl_Position = projectionMatrix * mv;
}
`;

export const FIRE_POINT_FRAGMENT = /* glsl */ `
varying float vHeat;
varying float vDepth;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float disk = dot(p, p);
  if (disk > 1.0) discard;
  float far = smoothstep(${num(FAR_FADE_NEAR)}, ${num(FAR_FADE_FAR)}, vDepth);
  float rim = mix(${num(RIM_NEAR)}, ${num(RIM_FAR)}, far);
  float core = 1.0 - smoothstep(mix(0.62, 0.86, far), 1.0, disk);
  vec3 ember = vec3(0.86, 0.24, 0.05);
  vec3 flame = vec3(1.0, 0.46, 0.08);
  vec3 hot = vec3(1.0, 0.94, 0.58);
  vec3 color = mix(ember, flame, smoothstep(0.0, 0.55, vHeat));
  color = mix(color, hot, smoothstep(0.45, 1.0, vHeat));
  color = mix(color, vec3(0.22, 0.05, 0.01), smoothstep(rim, 0.94, disk) * mix(0.85, 0.3, far));
  color = mix(color, vec3(1.0, 0.97, 0.86), smoothstep(0.42, 0.0, disk) * mix(0.62, 0.28, far));
  float alpha = mix(${num(FIRE_ALPHA_MIN)}, ${num(FIRE_ALPHA_MAX)}, vHeat) * core;
  alpha *= mix(1.0, ${num(FIRE_FAR_ALPHA)}, far);
  if (alpha < 0.02) discard;
  gl_FragColor = vec4(color, alpha);
}
`;
