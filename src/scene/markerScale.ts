/**
 * Screen size of a place pin, in CSS pixels.
 *
 * A search used to scale its disc by height above a radius of 1, then refuse
 * to go below 0.0006. The pin itself sits near the surface, so once the
 * camera was inside a few hundred kilometres that floor froze the world size
 * and the disc grew as 1/distance: about 87 CSS px on a city frame. Device
 * pixel ratio is not an input. A mesh is projected in CSS pixels, and a
 * PointsMaterial with size attenuation off is already in CSS pixels (three.js
 * multiplies by the pixel ratio once, for gl_PointSize).
 */
export const MARKER_CSS_PX = 24;

/**
 * World radius per unit of camera-to-centre distance for a sphere whose
 * silhouette should be `cssPx` tall. Vertical field of view, matching the
 * globe camera.
 */
export function markerWorldSlope(
  cssPx: number,
  viewportHeightPx: number,
  fovDeg: number
): number {
  const height = Math.max(1, viewportHeightPx);
  const half = (fovDeg * Math.PI) / 180 / 2;
  return (cssPx * Math.tan(half)) / height;
}

/**
 * Sit a unit sphere just outside `surfaceRadius`, in front of the camera,
 * with a silhouette of `cssPx` CSS pixels.
 *
 * The centre has to move with the radius. A 24 px disc is a large object
 * from orbit and a few metres across at street level, so a fixed altitude
 * either sinks into the globe or ends up behind the camera.
 */
export function pinPlacement(
  cameraDistance: number,
  surfaceRadius: number,
  cssPx: number,
  viewportHeightPx: number,
  fovDeg: number
): { center: number; radius: number } {
  const gap = Math.max(0, cameraDistance - surfaceRadius);
  // A few percent of the gap, not a fixed handful of metres. The depth
  // buffer at a city frame cannot resolve a pin that merely kisses the
  // globe, and the lower half of the disc disappears into the surface.
  const margin = gap * 0.08;
  const room = Math.max(0, gap - margin);
  const slope = markerWorldSlope(cssPx, viewportHeightPx, fovDeg);
  const radius = (slope * room) / (1 + slope);
  return {
    center: surfaceRadius + margin + radius,
    radius: Math.max(radius, 1e-8),
  };
}

/** CSS-pixel diameter of a sphere of `worldRadius` at `centerRadius`. */
export function projectedCssDiameter(
  worldRadius: number,
  cameraDistance: number,
  centerRadius: number,
  viewportHeightPx: number,
  fovDeg: number
): number {
  const dist = cameraDistance - centerRadius;
  if (!(dist > 1e-8)) return 0;
  const half = (fovDeg * Math.PI) / 180 / 2;
  return (worldRadius * viewportHeightPx) / (Math.tan(half) * dist);
}
