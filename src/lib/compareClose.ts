import { geodeticLatitude } from "./geo";
import {
  gibsRegionUrl,
  legalLonBounds,
  regionAround,
  type Bounds,
} from "./imagery";
import { rainFetchDate } from "./rainTimeline";
import { gibsTime, type LayerConfig, type YearMonth } from "./timeline";

/**
 * Closer than this, the 2048 globe picture is about 20 km a pixel.
 * A lake such as Lake Mead is then a few coarse cells, so a close
 * comparison asks NASA for a picture of the place itself.
 */
export const COMPARE_CLOSE_DISTANCE = 1.85;

/**
 * Street-level cameras already fill the view with the photograph.
 * A comparison stays on the close picture down to this distance.
 */
export const COMPARE_CLOSE_MIN_DISTANCE = 1.012;

/** Pixel size of each close comparison picture. */
export const COMPARE_CLOSE_PIXELS = 1024;

/** True when a comparison should drape a close picture of the place. */
export function compareCloseWanted(distance: number): boolean {
  return (
    distance > COMPARE_CLOSE_MIN_DISTANCE && distance < COMPARE_CLOSE_DISTANCE
  );
}

/**
 * Latitude span, in degrees, that covers the view the camera actually sees.
 * The box follows the field of view and the screen shape, with a little
 * room for a phone pan. A floor keeps a street view from asking for a
 * box smaller than the lake.
 */
export function compareCloseSpanDeg(
  distance: number,
  fovDeg = 45,
  aspect = 1
): number {
  const altitude = Math.max(0.004, distance - 1);
  const half = (Math.max(fovDeg, 1) * Math.PI) / 360;
  const verticalDeg = (2 * altitude * Math.tan(half) * 180) / Math.PI;
  const span = verticalDeg * Math.max(1, aspect) * 1.25;
  return Math.min(28, Math.max(0.35, span));
}

/**
 * WGS84 box around the camera aim. The camera stores the globe angle, and
 * the NASA picture is addressed in geodetic latitude.
 */
export function compareCloseBounds(
  globeLat: number,
  lon: number,
  distance: number,
  fovDeg = 45,
  aspect = 1
): Bounds {
  return legalLonBounds(
    regionAround(
      geodeticLatitude(globeLat),
      lon,
      compareCloseSpanDeg(distance, fovDeg, aspect)
    )
  );
}

/** Month the close picture should ask for. Rain uses a published day. */
export function compareCloseMonth(
  layer: LayerConfig,
  ym: YearMonth
): YearMonth {
  return layer.id === "precip" ? rainFetchDate(ym) : ym;
}

/** NASA GetMap URL for one side of a close comparison. */
export function compareCloseUrl(
  layer: LayerConfig,
  ym: YearMonth,
  bounds: Bounds
): string {
  return gibsRegionUrl(
    layer.wmsLayer,
    bounds,
    layer.static ? null : gibsTime(layer, compareCloseMonth(layer, ym)),
    {
      width: COMPARE_CLOSE_PIXELS,
      height: COMPARE_CLOSE_PIXELS,
      format: "image/png",
      transparent: true,
    }
  );
}

/** Half of the view the camera sees, in geodetic degrees. */
export function compareCloseViewHalf(
  globeLat: number,
  distance: number,
  fovDeg = 45,
  aspect = 1
): { lat: number; lon: number } {
  const altitude = Math.max(0.004, distance - 1);
  const half = (Math.max(fovDeg, 1) * Math.PI) / 360;
  const verticalDeg = (2 * altitude * Math.tan(half) * 180) / Math.PI;
  const lat = geodeticLatitude(globeLat);
  const cos = Math.max(0.15, Math.cos((lat * Math.PI) / 180));
  return {
    lat: verticalDeg / 2,
    lon: (verticalDeg * Math.max(aspect, 0.2)) / 2 / cos,
  };
}

/** True when the loaded box still covers the visible view. */
export function compareCloseCovers(
  bounds: Bounds,
  globeLat: number,
  lon: number,
  distance: number,
  fovDeg = 45,
  aspect = 1
): boolean {
  const lat = geodeticLatitude(globeLat);
  const view = compareCloseViewHalf(globeLat, distance, fovDeg, aspect);
  if (lat - view.lat < bounds.south || lat + view.lat > bounds.north) {
    return false;
  }
  if (lon - view.lon < bounds.west || lon + view.lon > bounds.east) {
    return false;
  }
  return true;
}
