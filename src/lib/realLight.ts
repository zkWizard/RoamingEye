/**
 * Display-only sun shading for the globe.
 *
 * The probe never calls this. It inverts the source colormap, so a night-side
 * pixel on screen does not move a legend value. `displayRgb` is the reference
 * the terrain and science shaders follow (see scene/realEarthMaterial.ts).
 *
 * `uNightEmissive` in that shader is the hook for issue #1200 (Black Marble).
 * It stays 0 here: this module does not add a night-lights texture.
 *
 * Night lights is already a night mosaic. Sun shading and the warm terminator
 * wash the cities out, so that layer stays unshaded until the visitor picks
 * another picture.
 */

/** True when the globe should draw Night lights with no day and night tint. */
export function nightLightsSurfaceUnshaded(
  layerId: string | null | undefined
): boolean {
  return layerId === "nightlights";
}

/**
 * How the globe surface should be lit. Night lights stays flat even when
 * sunlight is on. Every other layer keeps the usual shaded or flat choice.
 */
export function surfaceDisplayMode(
  layerId: string | null | undefined,
  realLight: boolean
): "flat" | "shaded" {
  if (!realLight || nightLightsSurfaceUnshaded(layerId)) return "flat";
  return "shaded";
}

export interface RgbUnit {
  r: number;
  g: number;
  b: number;
}

/**
 * Night side brightness as a fraction of the day-side albedo. Satellite oceans.
 * Low enough that the night water reads as night, still blue rather than a
 * black hole.
 */
export const NIGHT_FLOOR = 0.1;
/**
 * Linear night floor for a colormap. 0.045 encodes to about 17% of the day
 * side in sRGB, so the far night side reads as night. It is a multiply, so
 * the hue stays. The probe never uses it.
 */
export const SCIENCE_NIGHT_FLOOR = 0.045;
/**
 * Night on a colour map when the deeper-night switch is off. The strong
 * floor above turns a dark green into a black field, which is what a first
 * visit used to show on the night side. This one leaves the green dark but
 * still a green, so the day/night line reads and the land does not vanish.
 */
export const MAP_NIGHT_FLOOR = 0.14;
/**
 * Linear colour of open ocean where a colour map leaves the water empty.
 * Night multiplies this by the ocean floor. Day keeps the satellite photo,
 * so this colour is only seen once the sun is down.
 */
export const OCEAN_ALBEDO: RgbUnit = { r: 0.01, g: 0.07, b: 0.12 };
/**
 * Soft terminator, in ndotl. About fifteen degrees of solar zenith, so the
 * edge is a gradient rather than a cut. Below the low edge is night; above
 * the high edge is day.
 */
export const TERMINATOR_LO = -0.22;
export const TERMINATOR_HI = 0.32;
/** Warm band around the terminator, in ndotl. */
export const TWILIGHT_LO = -0.28;
export const TWILIGHT_PEAK_LO = -0.04;
export const TWILIGHT_PEAK_HI = 0.04;
export const TWILIGHT_HI = 0.22;
export const TWILIGHT_COLOR: RgbUnit = { r: 1, g: 0.42, b: 0.16 };
export const TWILIGHT_GAIN = 0.38;
/**
 * Cool multiply on the night side. Each channel stays a fraction of itself,
 * so a green stays green and a brown stays brown, only a little bluer.
 */
export const NIGHT_TINT: RgbUnit = { r: 0.86, g: 0.93, b: 1.08 };
/** Ocean glint. Thresholds are on linear albedo, matching the shader. */
export const WATER_LUMA_LO = 0.05;
export const WATER_LUMA_HI = 0.28;
export const WATER_BLUE_LO = 0.02;
export const WATER_BLUE_HI = 0.1;
export const GLINT_POWER = 64;
export const GLINT_GAIN = 0.85;
export const GLINT_COLOR: RgbUnit = { r: 1, g: 0.96, b: 0.88 };
/**
 * View-angle darkening. 1 faces the camera. The photo uses the lower floor
 * so the limb reads as a curve. A data colour uses the higher floor so the
 * scale stays even.
 */
export const LIMB_FLOOR_SCIENCE = 0.92;
export const LIMB_FLOOR_PHOTO = 0.78;
export const LIMB_SHADE_POWER = 1.2;
/** Cool glaze on water where the view skims the surface. */
export const OCEAN_SHEEN_GAIN = 0.04;
export const OCEAN_SHEEN_POWER = 3.4;
export const OCEAN_SHEEN_COLOR: RgbUnit = { r: 0.72, g: 0.86, b: 1 };
/**
 * City lights stay off until `day` falls below this. It is on the same 0–1
 * scale as the terminator smoothstep, so twilight stays dark ground without a
 * premature glow.
 */
export const NIGHT_CITY_DAY_CUTOFF = 0.22;
/**
 * Where the Black Marble bloom starts to count as a city. The dim halo is
 * already above ~0.25. A low cut with a large gain paints a metro as a white
 * disk once you tilt in close, so the gain stays small and the close-up fade
 * removes the lights before a texel covers the street.
 */
export const NIGHT_CITY_CORE_LO = 0.22;
export const NIGHT_CITY_CORE_HI = 0.62;
/**
 * City lights on the wide night side. The 1024-wide Black Marble map turns
 * into a white disk when one texel covers the street, so the shader fades
 * the lights out once a texel spans more than a few pixels. The gain stays
 * modest so a bright core is a glow, not a white plate.
 */
export const NIGHT_CITY_GAIN = 1.6;
/**
 * Screen pixels one texel of the 1024x512 night map may cover before it
 * fades. Past this, a tilted close shot would stretch a city into a blob.
 */
export const NIGHT_CITY_TEXEL_FADE_LO = 2;
export const NIGHT_CITY_TEXEL_FADE_HI = 5;

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** 1 on dark blue water, 0 on land and cloud. */
export function waterMask(albedo: RgbUnit): number {
  const luma = 0.2126 * albedo.r + 0.7152 * albedo.g + 0.0722 * albedo.b;
  const blue = albedo.b - Math.max(albedo.r, albedo.g);
  const dark = 1 - smoothstep(WATER_LUMA_LO, WATER_LUMA_HI, luma);
  const bluish = smoothstep(WATER_BLUE_LO, WATER_BLUE_HI, blue);
  return dark * bluish;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/**
 * How much of the albedo remains at this view angle. `photo` is the
 * satellite picture. A data colour passes false.
 */
export function limbFactor(nDotV: number, photo: boolean): number {
  const ndv = clamp01(nDotV);
  const floor = photo ? LIMB_FLOOR_PHOTO : LIMB_FLOOR_SCIENCE;
  return floor + (1 - floor) * ndv ** LIMB_SHADE_POWER;
}

/** 0 on land and at the disk centre. Only the photo grows a water glaze. */
export function oceanSheenAmount(
  albedo: RgbUnit,
  nDotV: number,
  photo: boolean
): number {
  if (!photo) return 0;
  const ndv = clamp01(nDotV);
  return (1 - ndv) ** OCEAN_SHEEN_POWER * waterMask(albedo) * OCEAN_SHEEN_GAIN;
}

export interface ShadeInput {
  /** Lambert term, dot(normal, direction toward the sun). */
  nDotL: number;
  /** Specular term, dot(normal, half vector). Ignored when glint is 0. */
  nDotH?: number;
  /**
   * Facing term, dot(normal, view). 1 at the disk centre. Defaults to 1 so
   * a caller that only shades by the sun does not darken the limb.
   */
  nDotV?: number;
  /** 0 skips the ocean highlight. Science colours pass 0. */
  glint?: number;
  /**
   * Night-side emissive gain. 0 until a lights texture drives it (issue #1200).
   */
  nightEmissive?: number;
  /** City lights, already in linear colour, added on the night side. */
  nightLights?: RgbUnit;
  /** Defaults to the satellite floor. Science passes the gentler one. */
  nightFloor?: number;
  /** Cool the night side. Science turns this on. Satellite imagery does not. */
  coolNight?: boolean;
}

/**
 * Shade an albedo. `flat` returns the input unchanged so a colormap stays exact.
 */
export function displayRgb(
  albedo: RgbUnit,
  mode: "flat" | "shaded",
  input: ShadeInput
): RgbUnit {
  if (mode === "flat") return { r: albedo.r, g: albedo.g, b: albedo.b };
  const day = smoothstep(TERMINATOR_LO, TERMINATOR_HI, input.nDotL);
  const floor = input.nightFloor ?? NIGHT_FLOOR;
  const shade = floor + (1 - floor) * day;
  const lights = input.nightLights ?? { r: 0, g: 0, b: 0 };
  const tint = (channel: number) =>
    input.coolNight ? channel + (1 - channel) * day : 1;
  const twilight =
    smoothstep(TWILIGHT_LO, TWILIGHT_PEAK_LO, input.nDotL) *
    (1 - smoothstep(TWILIGHT_PEAK_HI, TWILIGHT_HI, input.nDotL));
  // A flat add of twilight on a dark colormap encodes brighter than noon.
  // Scaling by the albedo keeps that from happening, and the floor keeps the
  // band visible on a dark green.
  const twScale = Math.max(albedo.r, albedo.g, albedo.b, 0.28);
  const glintOn = input.glint ?? 0;
  const photo = glintOn > 0;
  const ndv = input.nDotV ?? 1;
  const curve = limbFactor(ndv, photo);
  const sheen = oceanSheenAmount(albedo, ndv, photo);
  const spec =
    Math.pow(Math.max(input.nDotH ?? 0, 0), GLINT_POWER) *
    waterMask(albedo) *
    day *
    glintOn *
    GLINT_GAIN;
  const emissive = (input.nightEmissive ?? 0) * (1 - day);
  const hasCity = lights.r + lights.g + lights.b > 0;
  const cityMask = hasCity
    ? 1 - smoothstep(0, NIGHT_CITY_DAY_CUTOFF, day)
    : 1 - day;
  return {
    r:
      albedo.r * shade * tint(NIGHT_TINT.r) * curve +
      TWILIGHT_COLOR.r * twilight * TWILIGHT_GAIN * twScale +
      GLINT_COLOR.r * spec +
      OCEAN_SHEEN_COLOR.r * sheen +
      emissive +
      lights.r * cityMask,
    g:
      albedo.g * shade * tint(NIGHT_TINT.g) * curve +
      TWILIGHT_COLOR.g * twilight * TWILIGHT_GAIN * twScale +
      GLINT_COLOR.g * spec +
      OCEAN_SHEEN_COLOR.g * sheen +
      0.93 * emissive +
      lights.g * cityMask,
    b:
      albedo.b * shade * tint(NIGHT_TINT.b) * curve +
      TWILIGHT_COLOR.b * twilight * TWILIGHT_GAIN * twScale +
      GLINT_COLOR.b * spec +
      OCEAN_SHEEN_COLOR.b * sheen +
      0.78 * emissive +
      lights.b * cityMask,
  };
}

/** GLSL twin of {@link displayRgb}. Constants are interpolated from this module. */
export function realLightGlsl(): string {
  return /* glsl */ `
const float RE_NIGHT_FLOOR = ${NIGHT_FLOOR};
const float RE_SCIENCE_FLOOR = ${SCIENCE_NIGHT_FLOOR};
const float RE_MAP_NIGHT_FLOOR = ${MAP_NIGHT_FLOOR};
const float RE_CITY_DAY_CUTOFF = ${NIGHT_CITY_DAY_CUTOFF};
float reDayFactor(vec3 nrm, vec3 sunWorld) {
  vec3 sunV = normalize((viewMatrix * vec4(sunWorld, 0.0)).xyz);
  float ndl = dot(normalize(nrm), sunV);
  return smoothstep(${TERMINATOR_LO}, ${TERMINATOR_HI}, ndl);
}
vec3 reNightCityLights(vec3 worldPos, float hasNight) {
  if (hasNight < 0.5 || ${NIGHT_CITY_GAIN.toFixed(2)} <= 0.0) return vec3(0.0);
  vec3 p = normalize(worldPos);
  float u = atan(p.z, -p.x) / 6.2831853;
  if (u < 0.0) u += 1.0;
  float v = asin(clamp(p.y, -1.0, 1.0)) / 3.14159265 + 0.5;
  vec3 raw = texture2D(uNightMap, vec2(u, v)).rgb;
  float luma = max(raw.r, max(raw.g, raw.b));
  float city = smoothstep(${NIGHT_CITY_CORE_LO}, ${NIGHT_CITY_CORE_HI}, luma);
  // nightLights.ts is a 1024x512 map. fwidth is texels per pixel; invert
  // it to learn how many pixels one city texel covers. A zero derivative
  // (a flat triangle) keeps the lights rather than blanking the night side.
  float span = max(fwidth(u) * 1024.0, fwidth(v) * 512.0);
  float pixels = span > 0.0 ? 1.0 / span : 1.0;
  float detail = 1.0 - smoothstep(${NIGHT_CITY_TEXEL_FADE_LO}.0, ${NIGHT_CITY_TEXEL_FADE_HI}.0, pixels);
  return raw * vec3(1.15, 0.92, 0.62) * city * ${NIGHT_CITY_GAIN.toFixed(2)} * detail;
}
vec3 reShade(vec3 albedo, vec3 sunWorld, float glintOn, float emissive, float nightFloor, float coolNight, vec3 nightLights, vec3 nrm, vec3 viewPos) {
  vec3 sunV = normalize((viewMatrix * vec4(sunWorld, 0.0)).xyz);
  vec3 n = normalize(nrm);
  float ndl = dot(n, sunV);
  float day = smoothstep(${TERMINATOR_LO}, ${TERMINATOR_HI}, ndl);
  float shade = mix(nightFloor, 1.0, day);
  vec3 tint = vec3(1.0);
  if (coolNight > 0.5) tint = mix(vec3(${NIGHT_TINT.r}, ${NIGHT_TINT.g}, ${NIGHT_TINT.b}), vec3(1.0), day);
  float tw = smoothstep(${TWILIGHT_LO}, ${TWILIGHT_PEAK_LO}, ndl)
    * (1.0 - smoothstep(${TWILIGHT_PEAK_HI}, ${TWILIGHT_HI}, ndl));
  float twScale = max(max(albedo.r, max(albedo.g, albedo.b)), 0.28);
  vec3 viewDir = normalize(viewPos);
  float ndv = clamp(dot(n, viewDir), 0.0, 1.0);
  float photo = clamp(glintOn, 0.0, 1.0);
  float limbFloor = mix(${LIMB_FLOOR_SCIENCE}, ${LIMB_FLOOR_PHOTO}, photo);
  float limbShade = mix(limbFloor, 1.0, pow(ndv, ${LIMB_SHADE_POWER}));
  vec3 color = albedo * shade * tint * limbShade;
  color += vec3(${TWILIGHT_COLOR.r}, ${TWILIGHT_COLOR.g}, ${TWILIGHT_COLOR.b}) * tw * uTwilightGain * twScale;
  float luma = dot(albedo, vec3(0.2126, 0.7152, 0.0722));
  float blue = albedo.b - max(albedo.r, albedo.g);
  float water = (1.0 - smoothstep(${WATER_LUMA_LO}, ${WATER_LUMA_HI}, luma))
    * smoothstep(${WATER_BLUE_LO}, ${WATER_BLUE_HI}, blue);
  vec3 halfDir = normalize(sunV + viewDir);
  float spec = pow(max(dot(n, halfDir), 0.0), ${GLINT_POWER}.0);
  color += vec3(${GLINT_COLOR.r}, ${GLINT_COLOR.g}, ${GLINT_COLOR.b}) * spec * water * day * glintOn * ${GLINT_GAIN};
  float sheen = pow(1.0 - ndv, ${OCEAN_SHEEN_POWER}) * water * photo * ${OCEAN_SHEEN_GAIN};
  color += vec3(${OCEAN_SHEEN_COLOR.r}, ${OCEAN_SHEEN_COLOR.g}, ${OCEAN_SHEEN_COLOR.b}) * sheen;
  color += vec3(1.0, 0.93, 0.78) * emissive * (1.0 - day);
  float cityMask = dot(nightLights, vec3(1.0)) > 0.0
    ? (1.0 - smoothstep(0.0, RE_CITY_DAY_CUTOFF, day))
    : (1.0 - day);
  color += nightLights * cityMask;
  return color;
}
`;
}

/**
 * Limb curve and water glaze for the unlit daily photo.
 * The vertex stage writes `vPhotoWorld`. Runs after the polar dusk mix,
 * so that mix still sees the photo as it was drawn.
 */
export function photoLimbGlsl(): string {
  return /* glsl */ `
vec3 orbN = normalize(vPhotoWorld);
vec3 orbView = normalize(cameraPosition - vPhotoWorld);
float orbNdv = clamp(dot(orbN, orbView), 0.0, 1.0);
float orbLimb = mix(${LIMB_FLOOR_PHOTO}, 1.0, pow(orbNdv, ${LIMB_SHADE_POWER}));
float orbLuma = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
float orbBlue = diffuseColor.b - max(diffuseColor.r, diffuseColor.g);
float orbWater = (1.0 - smoothstep(${WATER_LUMA_LO}, ${WATER_LUMA_HI}, orbLuma))
  * smoothstep(${WATER_BLUE_LO}, ${WATER_BLUE_HI}, orbBlue);
float orbSheen = pow(1.0 - orbNdv, ${OCEAN_SHEEN_POWER}) * orbWater * ${OCEAN_SHEEN_GAIN};
diffuseColor.rgb = diffuseColor.rgb * orbLimb + vec3(${OCEAN_SHEEN_COLOR.r}, ${OCEAN_SHEEN_COLOR.g}, ${OCEAN_SHEEN_COLOR.b}) * orbSheen;
`;
}
