import { nadirMetresPerPixel } from "./cameraZoom";

/**
 * When the science composite is drawn on the unit sphere, and when it is
 * draped on the terrain mesh instead.
 *
 * From orbit the sphere is the right surface: one equirectangular PNG covers
 * the whole planet, including the poles Web Mercator never tiles, and it is
 * what compare, probe, and hover already hit. Up close that shell sits ~25 km
 * above the terrain, so coastlines drift and mountains disappear under a
 * smooth ball. Inside the near band the same month is draped on the mesh.
 *
 * The two thresholds differ so a camera sitting on the boundary does not
 * flicker between the two representations.
 */

/** Enter the drape when the camera is nearer than this (globe radius = 1). */
export const DRAPE_ENTER_DISTANCE = 1.7;
/** Leave it only once the camera has backed out past this. */
export const DRAPE_EXIT_DISTANCE = 1.9;
/**
 * Web Mercator science tiles end near ±85°. Stay on the sphere before that,
 * with the same hysteresis as the distance band.
 */
export const DRAPE_ENTER_LATITUDE = 75;
export const DRAPE_EXIT_LATITUDE = 78;

export interface ScienceDrapeInput {
  /** Camera distance from the globe centre. */
  distance: number;
  /** Latitude, in degrees, of the point under the camera. */
  lat: number;
  /** An A/B split owns the sphere texture; draping would paint the same month on both sides. */
  comparing: boolean;
  /** The draped month is initialized and safe to show. */
  scienceReady: boolean;
  /** Whether the drape was showing last frame. */
  draped: boolean;
}

/**
 * The month is a second picture painted on the terrain mesh. Attaching it
 * before any mesh is drawn makes that first mesh wait for every month tile,
 * and the sea stays the empty page colour. The photograph has to be on
 * screen first.
 */
export function scienceDrapeAfterPhoto(surfaceMeshes: number): boolean {
  return surfaceMeshes >= 1;
}

/**
 * Opacity of the sharp month tiles once the camera is inside the drape band.
 *
 * Those tiles are already the finest this layer publishes. A terrain tile
 * paints the same month into one texture, and at a country distance that
 * texture is a few kilometres per cell. Hiding the sharp tiles for it is
 * what turns the greenery into blocks. While the sharp month is on, it stays
 * in front of the mesh and fades with the data, so the photograph shows
 * through the sea and, further in, through the land. Null means the toolbar
 * owns the tiles: orbit, a satellite photo, or the sharp month turned off.
 */
export function sharpMonthOverTerrain(input: {
  /** The visitor has the sharp month turned on. */
  sharpMonthOn: boolean;
  /** Satellite photo or a drawn close-up owns the ground. */
  photoGround: boolean;
  /** The camera is close enough that the mesh would take the month. */
  inBand: boolean;
  /** 1 while one data pixel is still at least one screen pixel. */
  monthOpacity: number;
}): number | null {
  if (!input.sharpMonthOn || input.photoGround || !input.inBand) return null;
  if (!(input.monthOpacity > 0)) return 0;
  return Math.min(1, input.monthOpacity);
}

/**
 * Hide the science sphere so the satellite photo is the ground.
 *
 * A close view already does this once the drape is in range. A drawn
 * close-up does it as soon as a terrain tile is on screen, including when
 * the box is still wide, so the margin around the photo is true colour
 * instead of the month's colours.
 */
export function sphereStepsAside(input: {
  comparing: boolean;
  inBand: boolean;
  studyBase: boolean;
  surfaceMeshes: number;
  closePhoto?: boolean;
}): boolean {
  if (input.comparing || input.surfaceMeshes < 1) return false;
  return input.inBand || input.studyBase || input.closePhoto === true;
}

/**
 * Whole-Earth views keep the science colour. A 25 km snow-water cell is
 * already larger than a screen pixel from orbit, and treating that as a
 * smear used to swap the globe to the satellite photo on a cold start.
 */
export const CLOSE_PHOTO_ENTER_MPP = 1200;
/** Leave the close photo only after the camera has backed out past this. */
export const CLOSE_PHOTO_LEAVE_MPP = 2000;

/**
 * A close city view should show the satellite photo, not a stretched
 * Greenery pixel. Enter once the month would smear, and leave only after
 * the camera has backed out, so the picture does not flicker.
 */
export function closeUpPhotoWanted(input: {
  /** Month opacity if the visitor had not asked to hold the colour. */
  opacity: number;
  wasPhoto: boolean;
  surfaceMeshes: number;
  comparing: boolean;
  /**
   * Satellite picture is already on a terrain tile. Omit to keep the old
   * mesh-only gate. False keeps the monthly globe up so a city flight
   * does not flash white while the first photo tiles arrive.
   */
  photoPainted?: boolean;
  /**
   * Ground metres per screen pixel. A whole-Earth view stays on the
   * science colour even when a coarse cell is larger than that pixel.
   */
  metresPerPixel?: number;
}): boolean {
  if (input.comparing || input.surfaceMeshes < 1) return false;
  if (
    input.metresPerPixel != null &&
    Number.isFinite(input.metresPerPixel) &&
    input.metresPerPixel > 0
  ) {
    const wide = input.wasPhoto
      ? input.metresPerPixel >= CLOSE_PHOTO_LEAVE_MPP
      : input.metresPerPixel >= CLOSE_PHOTO_ENTER_MPP;
    if (wide) return false;
  }
  if (input.photoPainted === false) return input.wasPhoto;
  if (!Number.isFinite(input.opacity)) return input.wasPhoto;
  return input.wasPhoto ? input.opacity < 0.7 : input.opacity < 0.35;
}

/**
 * Altitude used to decide the close-up photo. A city flight or a wheel
 * zoom already knows the landing height, so the photo can start while
 * the camera is still on the way in.
 */
export function closeUpPhotoAltitude(
  currentMetres: number,
  destinationMetres: number | null
): number {
  if (destinationMetres == null || !Number.isFinite(destinationMetres)) {
    return currentMetres;
  }
  return Math.min(currentMetres, Math.max(1, destinationMetres));
}

/** True when this frame should hide the science sphere and show the draped month. */
export function scienceShouldDrape(input: ScienceDrapeInput): boolean {
  if (input.comparing || !input.scienceReady) return false;
  const maxLat = input.draped ? DRAPE_EXIT_LATITUDE : DRAPE_ENTER_LATITUDE;
  const maxDistance = input.draped ? DRAPE_EXIT_DISTANCE : DRAPE_ENTER_DISTANCE;
  return Math.abs(input.lat) < maxLat && input.distance < maxDistance;
}

export interface ScienceOverlayFadeInput {
  /** Metres above the ellipsoid. */
  altitudeMetres: number;
  /** Ground size of one texel of the draped layer. */
  nativeMetresPerPixel: number;
  viewportHeightPx: number;
  fovDeg: number;
  /**
   * The sharper-imagery toggle is off: keep the data painted at full strength
   * even past its native resolution. A number from 0 to 1 eases that hold.
   */
  hold?: boolean | number;
}

/** Above this height, daily rain stays painted at the regional rain view. */
export const RAIN_REGIONAL_ALTITUDE_M = 180_000;

/** Below this height, daily rain follows the usual city fade. */
export const RAIN_CITY_ALTITUDE_M = 100_000;

/**
 * How strongly a science layer stays painted.
 * A held layer returns 1. Daily rain stays fully on above the regional
 * rain view and eases off toward a city approach, so zooming in does not
 * pop the cells away at one height. Rain cells are about 11 km, so the
 * Pacific Northwest and Amazon rain wonders would otherwise open on a
 * bare photo.
 */
export function scienceHoldForLayer(
  layerId: string | undefined,
  holdScience: boolean,
  altitudeMetres = Number.POSITIVE_INFINITY
): boolean | number {
  if (holdScience) return true;
  if (layerId !== "precip") return false;
  if (!(altitudeMetres < RAIN_REGIONAL_ALTITUDE_M)) return 1;
  if (altitudeMetres <= RAIN_CITY_ALTITUDE_M) return 0;
  const t =
    (altitudeMetres - RAIN_CITY_ALTITUDE_M) /
    (RAIN_REGIONAL_ALTITUDE_M - RAIN_CITY_ALTITUDE_M);
  return t * t * (3 - 2 * t);
}

/**
 * Opacity of the draped science layer.
 *
 * GIBS monthly layers are 250 m to 2 km. Painted at full strength they hide
 * the satellite photo as soon as the camera is close enough for that photo
 * to be worth looking at. The layer stays opaque while the screen is no
 * finer than the data, and fades out once each data pixel would cover
 * several screen pixels. Zooming back out brings it back. `hold` is the
 * toggle: the layer is still the one the visitor picked.
 */
export function scienceOverlayOpacity(input: ScienceOverlayFadeInput): number {
  const hold =
    input.hold === true ? 1 : typeof input.hold === "number" ? input.hold : 0;
  if (hold >= 1) return 1;
  if (!(input.nativeMetresPerPixel > 0)) return 1;
  const screen = nadirMetresPerPixel(
    input.altitudeMetres,
    input.viewportHeightPx,
    input.fovDeg
  );
  const ratio = screen / input.nativeMetresPerPixel;
  let faded = 1;
  if (ratio <= 0.25) faded = 0;
  else if (ratio < 1) {
    const t = (ratio - 0.25) / 0.75;
    faded = t * t * (3 - 2 * t);
  }
  if (hold <= 0) return faded;
  return faded + (1 - faded) * Math.min(1, hold);
}
