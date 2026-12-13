/**
 * Single-scattering limb of a thin atmosphere.
 *
 * `sun` is the radial dotted with the sun direction: 1 at local noon, 0 on
 * the terminator, -1 at midnight. `rim` is 0 at the disk centre and 1 on
 * the silhouette. The same constants are written into the fragment shader,
 * so a change here is the change on the globe.
 *
 * The bright light sits in the last sliver of the rim, and that sliver
 * fades from a deep blue inward to a pale blue at the outer edge. A wide
 * flat power paints a wash over the coast. Dark theme keeps the line
 * crisp against the night sky. Light theme widens it a little and turns
 * the gain down, so the halo stays a line on the pale page.
 */

export const RAYLEIGH_DEEP = [0.14, 0.36, 1] as const;
export const RAYLEIGH_PALE = [0.58, 0.8, 1] as const;
export const WARM = [1, 0.46, 0.26] as const;
/** Crisp day limb on the dark page. */
export const RIM_POWER = 8;
/** Soft inner air, kept faint so land colours stay clear. */
export const AIR_POWER = 2.6;
export const AIR_WEIGHT = 0.06;
/** Wider, quieter halo on the light page. */
export const LIGHT_RIM_POWER = 5;
export const LIGHT_AIR_WEIGHT = 0.28;
/** How fast the outer edge turns pale. */
export const FRINGE_POWER = 4;
export const LIMB_GAIN_DARK = 0.92;
export const LIMB_GAIN_LIGHT = 0.55;
/**
 * Scale on the authored shell (radius 1.012). The bright ring sits in the
 * empty space just outside the Earth. Light is a little larger. Both stay
 * under the close-view hide distance.
 */
export const DARK_SHELL_SCALE = 1.06;
export const LIGHT_SHELL_SCALE = 1.09;
export const DAY_LO = -0.08;
export const DAY_HI = 0.4;
export const NIGHT_LO = -0.6;
export const NIGHT_HI = -0.08;
export const TWILIGHT_CENTER = 0.02;
export const TWILIGHT_SIGMA = 0.14;
/** How much of the limb survives on the night side. */
export const NIGHT_KEEP = 1 - 0.88;

export interface AtmosphereLook {
  gain: number;
  rimPower: number;
  airWeight: number;
  /** Star field. Off on the light page so the sky stays quiet. */
  stars: boolean;
  shellScale: number;
}

/** Limb and stars for one page theme. */
export function atmosphereLook(theme: "dark" | "light"): AtmosphereLook {
  if (theme === "light") {
    return {
      gain: LIMB_GAIN_LIGHT,
      rimPower: LIGHT_RIM_POWER,
      airWeight: LIGHT_AIR_WEIGHT,
      stars: false,
      shellScale: LIGHT_SHELL_SCALE,
    };
  }
  return {
    gain: LIMB_GAIN_DARK,
    rimPower: RIM_POWER,
    airWeight: AIR_WEIGHT,
    stars: true,
    shellScale: DARK_SHELL_SCALE,
  };
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export interface ScatterSample {
  r: number;
  g: number;
  b: number;
  /** 0 in the disk centre and on the night side, up to the theme gain on the day limb. */
  alpha: number;
}

/** One sample of the limb. Pure: the shader evaluates the same expression. */
export function scatterSample(
  sun: number,
  rim: number,
  look: AtmosphereLook = atmosphereLook("dark")
): ScatterSample {
  const day = smoothstep(DAY_LO, DAY_HI, sun);
  const night = 1 - smoothstep(NIGHT_LO, NIGHT_HI, sun);
  const sigma = TWILIGHT_SIGMA;
  const twilight = Math.exp(
    -((sun - TWILIGHT_CENTER) ** 2) / (2 * sigma * sigma)
  );
  const warmMix = Math.min(1, twilight * (1 - night * 0.35));
  const rimT = Math.min(1, Math.max(0, rim));
  const fringe = rimT ** FRINGE_POWER;
  const ray = (deep: number, pale: number) =>
    deep * (1 - fringe) + pale * fringe;
  const rayR = ray(RAYLEIGH_DEEP[0], RAYLEIGH_PALE[0]);
  const rayG = ray(RAYLEIGH_DEEP[1], RAYLEIGH_PALE[1]);
  const rayB = ray(RAYLEIGH_DEEP[2], RAYLEIGH_PALE[2]);
  const r = rayR * (1 - warmMix) + WARM[0] * warmMix;
  const g = rayG * (1 - warmMix) + WARM[1] * warmMix;
  const b = rayB * (1 - warmMix) + WARM[2] * warmMix;
  const edge = rimT ** look.rimPower;
  const air = rimT ** AIR_POWER * look.airWeight;
  const limb = Math.min(1, edge + air);
  const alpha =
    limb *
    (0.05 + 0.95 * day) *
    (NIGHT_KEEP + (1 - NIGHT_KEEP) * (1 - night)) *
    look.gain;
  return { r, g, b, alpha };
}

const TWILIGHT_DENOM = 2 * TWILIGHT_SIGMA * TWILIGHT_SIGMA;

/** Fragment shader. Vertex stage writes `vRim` and `vSun`. */
export function atmosphereFragmentShader(): string {
  return /* glsl */ `
    varying float vRim;
    varying float vSun;
    uniform float uGain;
    uniform float uRimPower;
    uniform float uAirWeight;
    void main() {
      float day = smoothstep(${DAY_LO}, ${DAY_HI}, vSun);
      float night = 1.0 - smoothstep(${NIGHT_LO}, ${NIGHT_HI}, vSun);
      float twilight = exp(-pow(vSun - ${TWILIGHT_CENTER}, 2.0) / ${TWILIGHT_DENOM});
      float warmMix = min(1.0, twilight * (1.0 - night * 0.35));
      float rim = clamp(vRim, 0.0, 1.0);
      float fringe = pow(rim, ${FRINGE_POWER}.0);
      vec3 rayleigh = mix(
        vec3(${RAYLEIGH_DEEP[0]}, ${RAYLEIGH_DEEP[1]}, ${RAYLEIGH_DEEP[2]}),
        vec3(${RAYLEIGH_PALE[0]}, ${RAYLEIGH_PALE[1]}, ${RAYLEIGH_PALE[2]}),
        fringe
      );
      vec3 color = mix(
        rayleigh,
        vec3(${WARM[0]}, ${WARM[1]}, ${WARM[2]}),
        warmMix
      );
      float edge = pow(rim, uRimPower);
      float air = pow(rim, ${AIR_POWER}) * uAirWeight;
      float limb = min(1.0, edge + air);
      float alpha = limb * (0.05 + 0.95 * day) * mix(${NIGHT_KEEP}, 1.0, 1.0 - night) * uGain;
      gl_FragColor = vec4(color, alpha);
    }
  `;
}
