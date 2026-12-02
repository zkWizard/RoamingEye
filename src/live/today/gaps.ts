import {
  clampedTileBounds,
  tileBounds,
  type TileAddress,
} from "../../lib/tiles";

/**
 * GIBS true-colour JPEGs have no alpha. Unimaged ground is painted black.
 *
 * Checked on the 1 December 2026 NOAA-20 mosaic: the mask is channel values
 * 0 through 7, a JPEG fringe reaches the low teens, and open water in the
 * same tiles stays well above that (a dark pixel there is about 15, 19, 36).
 * 12 separates the mask from the water. The same mask sits on the days
 * before, down to about 57°N in early December, so an older day does not
 * fill the winter Arctic.
 */
export const TRUE_COLOR_NODATA_MAX = 12;

export function isTrueColorNoData(r: number, g: number, b: number): boolean {
  return (
    r <= TRUE_COLOR_NODATA_MAX &&
    g <= TRUE_COLOR_NODATA_MAX &&
    b <= TRUE_COLOR_NODATA_MAX
  );
}

/**
 * On-globe size of a tile image. Edge tiles overhang past ±90° or ±180°,
 * and that padding is black too. North is the top row and west is the
 * left column, so the globe occupies the top-left rectangle.
 */
export function onGlobePixelSize(
  tile: TileAddress,
  width: number,
  height: number
): { cols: number; rows: number } {
  const raw = tileBounds(tile);
  const clamped = clampedTileBounds(tile);
  const lonSpan = raw.east - raw.west;
  const latSpan = raw.north - raw.south;
  const cols = Math.round((width * (clamped.east - raw.west)) / lonSpan);
  const rows = Math.round((height * (raw.north - clamped.south)) / latSpan);
  return {
    cols: Math.max(0, Math.min(width, cols)),
    rows: Math.max(0, Math.min(height, rows)),
  };
}

/**
 * Clear no-data pixels to alpha 0. Returns how many of those pixels sit on
 * the globe, ignoring the black padding past the map edge.
 */
export function punchTrueColorGaps(
  pixels: Uint8ClampedArray,
  width: number,
  onGlobeCols: number,
  onGlobeRows: number
): number {
  if (width < 1) return 0;
  const cols = Math.max(0, Math.min(width, onGlobeCols));
  const rows = Math.max(0, onGlobeRows);
  const height = Math.floor(pixels.length / 4 / width);
  let gaps = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      if (!isTrueColorNoData(pixels[i], pixels[i + 1], pixels[i + 2])) {
        pixels[i + 3] = 255;
        continue;
      }
      pixels[i + 3] = 0;
      if (x < cols && y < rows) gaps += 1;
    }
  }
  return gaps;
}
