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

/** Pixel size of each close comparison picture. */
export const COMPARE_CLOSE_PIXELS = 1024;

/** True when a comparison should drape a close picture of the place. */
export function compareCloseWanted(distance: number): boolean {
  return distance > 1.05 && distance < COMPARE_CLOSE_DISTANCE;
}

/**
 * Latitude span, in degrees, that covers the close view with room for a
 * phone pan. Wider views stay on the globe picture.
 */
export function compareCloseSpanDeg(distance: number): number {
  const altitude = Math.max(0.06, distance - 1);
  return Math.min(28, Math.max(2.4, altitude * 48));
}

/**
 * WGS84 box around the camera aim. The camera stores the globe angle, and
 * the NASA picture is addressed in geodetic latitude.
 */
export function compareCloseBounds(
  globeLat: number,
  lon: number,
  distance: number
): Bounds {
  return legalLonBounds(
    regionAround(geodeticLatitude(globeLat), lon, compareCloseSpanDeg(distance))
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
    }
  );
}

/** True when the loaded box still covers this aim and zoom. */
export function compareCloseCovers(
  bounds: Bounds,
  globeLat: number,
  lon: number,
  distance: number
): boolean {
  const lat = geodeticLatitude(globeLat);
  const latPad = (bounds.north - bounds.south) * 0.18;
  const lonPad = (bounds.east - bounds.west) * 0.18;
  if (lat < bounds.south + latPad || lat > bounds.north - latPad) return false;
  if (lon < bounds.west + lonPad || lon > bounds.east - lonPad) return false;
  const loaded = bounds.north - bounds.south;
  const wanted = compareCloseSpanDeg(distance);
  return Math.abs(loaded - wanted) / Math.max(wanted, 0.1) < 0.28;
}
