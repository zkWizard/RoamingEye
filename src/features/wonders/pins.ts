import { Vector3, type PerspectiveCamera } from "three";
import { geodeticLatLngToVector3 } from "../../lib/geo";

const FRONT_FACING_DOT = 0.22;
const PIN_RADIUS = 1.006;

const scratchPoint = new Vector3();
const scratchNormal = new Vector3();
const scratchCam = new Vector3();

export interface PinScreen {
  x: number;
  y: number;
  visible: boolean;
}

/** True when the place is on the near side of the globe. */
export function pinFacesCamera(
  lat: number,
  lon: number,
  cameraX: number,
  cameraY: number,
  cameraZ: number
): boolean {
  scratchNormal.copy(geodeticLatLngToVector3(lat, lon, 1)).normalize();
  scratchCam.set(cameraX, cameraY, cameraZ).normalize();
  return scratchNormal.dot(scratchCam) > FRONT_FACING_DOT;
}

/**
 * Screen spot for a pin. Hidden when the place is on the far side
 * or the projected point sits outside the view.
 */
export function projectWonderPin(
  lat: number,
  lon: number,
  camera: PerspectiveCamera,
  width: number,
  height: number
): PinScreen {
  const visible = pinFacesCamera(
    lat,
    lon,
    camera.position.x,
    camera.position.y,
    camera.position.z
  );
  scratchPoint.copy(geodeticLatLngToVector3(lat, lon, PIN_RADIUS));
  scratchPoint.project(camera);
  const x = ((scratchPoint.x + 1) / 2) * width;
  const y = ((1 - scratchPoint.y) / 2) * height;
  const onScreen =
    scratchPoint.z >= -1 &&
    scratchPoint.z <= 1 &&
    x >= -24 &&
    x <= width + 24 &&
    y >= -24 &&
    y <= height + 24;
  return { x, y, visible: visible && onScreen };
}
