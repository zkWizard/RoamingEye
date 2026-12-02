import type { WmtsConfig } from "../../lib/tiles";

/**
 * Daily true-colour mosaics on NASA GIBS (EPSG:4326 WMTS, keyless).
 *
 * Checked against GetCapabilities on 2 December 2026:
 *   VIIRS_NOAA20_CorrectedReflectance_TrueColor  through 2026-12-02, matrix 250m
 *   MODIS_Terra_CorrectedReflectance_TrueColor   through 2026-12-02, matrix 250m
 *   VIIRS_SNPP_CorrectedReflectance_TrueColor    stops at 2026-11-02
 *
 * Suomi NPP is the layer people name first, and it is not the latest
 * complete day, so NOAA-20 is the one we ask for. Terra covers the same
 * day when NOAA-20 has not published it. Both are JPEG on the 250 m
 * geographic matrix (levels 0 through 8, 512 px tiles).
 */
export interface TodayProduct {
  id: string;
  /** Short name for the data-sources page. */
  name: string;
  wmts: WmtsConfig;
}

export const TODAY_PRODUCTS: readonly TodayProduct[] = [
  {
    id: "VIIRS_NOAA20_CorrectedReflectance_TrueColor",
    name: "VIIRS NOAA-20 Corrected Reflectance True Color",
    wmts: { set: "250m", maxLevel: 8, ext: "jpg" },
  },
  {
    id: "MODIS_Terra_CorrectedReflectance_TrueColor",
    name: "MODIS Terra Corrected Reflectance True Color",
    wmts: { set: "250m", maxLevel: 8, ext: "jpg" },
  },
];

/**
 * How many finished UTC days to try, starting at yesterday. Today is
 * skipped: the satellite is still flying that day's orbits, and a
 * half-empty mosaic would paint black over the monthly map.
 * Black inside a published day is a different case: the drape clears it
 * so the monthly map shows through, instead of asking GIBS for older days.
 */
export const TODAY_LOOKBACK_DAYS = 4;

export const TODAY_UNAVAILABLE_LABEL = "Satellite view unavailable";

/** Shown with the date when the day still has unimaged ground. */
export const TODAY_GAP_LABEL = "Some areas not imaged";
