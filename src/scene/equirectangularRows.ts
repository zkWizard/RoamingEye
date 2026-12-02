import { BufferGeometry, Vector3 } from "three";
import { geodeticLatitude, vector3ToLatLng } from "../lib/geo";

const scratch = new Vector3();

/**
 * NASA GIBS and the base globe composites are plate carrée: each image row
 * is an equal step of WGS84 latitude. A Three.js sphere lays its rows out
 * by the globe angle instead. Rewrite those rows so the vertex at a globe
 * latitude samples the geodetic row for that spot.
 *
 * Whole-earth zoom hides the shift (well under a pixel). Regional zoom does
 * not, and the corrected borders would otherwise sit south of the photo.
 */
export function remapEquirectangularGlobeRows(geometry: BufferGeometry): void {
  const position = geometry.getAttribute("position");
  const uv = geometry.getAttribute("uv");
  if (!position || !uv) return;
  for (let i = 0; i < position.count; i++) {
    scratch.set(position.getX(i), position.getY(i), position.getZ(i));
    const globeLat = vector3ToLatLng(scratch).lat;
    uv.setY(i, (geodeticLatitude(globeLat) + 90) / 180);
  }
  uv.needsUpdate = true;
}
