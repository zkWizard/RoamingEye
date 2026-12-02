/**
 * How far a close-up city view has gone from day to night.
 *
 * The orbital night floor stays as it is. This factor is only for the ground
 * under the 3D buildings, where that floor still looks like daylight next to
 * lit windows. It is 0 while the sun is clearly up, so a day frame is the
 * day frame.
 *
 * Black Marble is one 1024 by 512 picture of the whole Earth, far too coarse
 * to pick out a street. Street lamps use the road lines in the same vector
 * tile instead.
 */

/** Sun-up dot product where the ground is fully night. About 6 degrees down. */
export const CITY_NIGHT_FULL = -0.1;
/** Sun-up dot product where the ground is still full day. About 8 degrees up. */
export const CITY_NIGHT_DAY = 0.14;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Dot of the local up vector with the sun direction. 0 is the horizon,
 * positive is day. Same axis mapping as the globe.
 */
export function sunUpDot(
  latDeg: number,
  lonDeg: number,
  sunX: number,
  sunY: number,
  sunZ: number
): number {
  if (!Number.isFinite(latDeg + lonDeg + sunX + sunY + sunZ)) return 1;
  const phi = ((90 - latDeg) * Math.PI) / 180;
  const theta = ((lonDeg + 180) * Math.PI) / 180;
  const x = -Math.sin(phi) * Math.cos(theta);
  const y = Math.cos(phi);
  const z = Math.sin(phi) * Math.sin(theta);
  return x * sunX + y * sunY + z * sunZ;
}

/** 1 on the night side of the ramp, 0 once the sun is clearly up. */
export function cityNightAmount(sunDotUp: number): number {
  if (!Number.isFinite(sunDotUp)) return 0;
  return 1 - smoothstep(CITY_NIGHT_FULL, CITY_NIGHT_DAY, sunDotUp);
}

/**
 * 1 in the tilted close view where buildings draw, fading out as the camera
 * climbs past that view. A top-down shot stays 0: the blocks are hidden and
 * the ground keeps the ordinary day or night shading.
 */
export function cityViewWeight(obliqueMpp: number, pitchDeg: number): number {
  if (!(obliqueMpp > 0) || !(pitchDeg >= 5)) return 0;
  const zoom = 1 - smoothstep(140, 200, obliqueMpp);
  const tilt = smoothstep(5, 14, pitchDeg);
  return zoom * tilt;
}

/** Ground darkening for this aim, sun, and camera. 0 leaves the photo alone. */
export function cityNightFactor(
  latDeg: number,
  lonDeg: number,
  sunX: number,
  sunY: number,
  sunZ: number,
  obliqueMpp: number,
  pitchDeg: number
): number {
  const view = cityViewWeight(obliqueMpp, pitchDeg);
  if (view <= 0) return 0;
  return cityNightAmount(sunUpDot(latDeg, lonDeg, sunX, sunY, sunZ)) * view;
}

/**
 * Street lamps lag the ground. They stay off while the photo is only starting
 * to cool, and reach full once the ground is actually night.
 */
export function streetLightAmount(night: number): number {
  if (!(night > 0)) return 0;
  return smoothstep(0.45, 0.95, night);
}
