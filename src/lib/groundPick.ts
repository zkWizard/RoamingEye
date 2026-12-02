import { Vector3 } from "three";
import { ellipsoidRadiusUnits, raySpherePoint } from "./cameraZoom";
import { geodeticLatitude, vector3ToLatLng, type LatLng } from "./geo";
import { DRAPE_ENTER_DISTANCE, DRAPE_ENTER_LATITUDE } from "./terrainView";

/**
 * Which surface a view ray should meet.
 *
 * `sphere` is the unit science shell, the picture from orbit.
 * `terrain` is the scaled ellipsoid the camera looks at and the city
 * labels sit on. That ground is about 25 km inside the shell. A tilted
 * ray that hits the shell first names a place toward the camera, about
 * 60 km at a 60 degree pitch.
 */
export type GroundSurface = "sphere" | "terrain";

export interface GroundView {
  /** Geocentric camera distance. Radius 1 is the science sphere. */
  cameraDistance: number;
  /** Geodetic latitude of the aim, the same number the science drape uses. */
  latDeg: number;
  /** The science sphere is not drawing, so the terrain mesh is the picture. */
  terrainDrawn: boolean;
  /** A month comparison keeps the science sphere on purpose. */
  comparing: boolean;
}

/**
 * The surface that is actually under the cursor.
 *
 * Up close the sphere is hidden and the terrain is the picture, including
 * the moment before the drape overlay has finished loading. A comparison
 * keeps the sphere. Inside the unit sphere the shell is behind the camera,
 * so the ray has to meet the ellipsoid or it reports the far side of the planet.
 */
export function groundSurfaceForView(view: GroundView): GroundSurface {
  if (view.cameraDistance < 1) return "terrain";
  if (view.comparing) return "sphere";
  if (view.terrainDrawn) return "terrain";
  if (
    view.cameraDistance < DRAPE_ENTER_DISTANCE &&
    Math.abs(view.latDeg) < DRAPE_ENTER_LATITUDE
  ) {
    return "terrain";
  }
  return "sphere";
}

/**
 * Radius of {@link groundSurfaceForView}.
 *
 * `globeLatDeg` is the unit-globe angle the camera pose uses for the
 * look-at, not the geodetic latitude. The same number keeps a ray through
 * the middle of a tilted view on the point the pose is aimed at.
 */
export function groundPickRadius(
  surface: GroundSurface,
  globeLatDeg: number
): number {
  return surface === "terrain" ? ellipsoidRadiusUnits(globeLatDeg) : 1;
}

export interface GroundHit {
  point: Vector3;
  /** Distance from the ray origin. */
  distance: number;
  /** Unit-globe angle. The share hash stores this kind of latitude. */
  globe: LatLng;
  /** WGS84 place. Hover, click, Near here, and the center readout name this. */
  place: LatLng;
}

/**
 * First point where a view ray meets the ground.
 *
 * `direction` must be a unit vector. Null when the ray misses the surface.
 */
export function pickGround(
  origin: { x: number; y: number; z: number },
  direction: { x: number; y: number; z: number },
  radius: number
): GroundHit | null {
  const hit = raySpherePoint(origin, direction, radius);
  if (!hit) return null;
  const point = new Vector3(hit.x, hit.y, hit.z);
  const globe = vector3ToLatLng(point);
  return {
    point,
    distance: Math.hypot(hit.x - origin.x, hit.y - origin.y, hit.z - origin.z),
    globe,
    place: { lat: geodeticLatitude(globe.lat), lon: globe.lon },
  };
}
