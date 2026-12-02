/**
 * Layer identifiers confirmed from the GIBS WMTS GetCapabilities document
 * (epsg:4326, 2 December 2026):
 *
 *   VIIRS_NOAA20_Thermal_Anomalies_375m_All
 *     Title: Thermal Anomalies and Fires (375m, All, VIIRS, NOAA-20)
 *   VIIRS_NOAA21_Thermal_Anomalies_375m_All
 *     Title: Thermal Anomalies and Fires (375m, All, VIIRS, NOAA-21)
 *   VIIRS_SNPP_Thermal_Anomalies_375m_All
 *     Time domain ends 2026-11-02. It is not requested.
 *
 * Each layer is a Mapbox vector tile (application/vnd.mapbox-vector-tile)
 * on the 500m geographic matrix, default time the latest day. "All" is the
 * day and night composite, so the separate Day and Night layers are not
 * requested (they would draw the same pixels twice). Suomi NPP's time
 * domain in the capabilities document checked on 2 December 2026 ends
 * 2026-11-02. Every tile after that date is HTTP 404, and the error
 * response omits CORS headers, so the browser logs a network failure.
 * The layer is left out of the request list. NOAA-20 and NOAA-21 still
 * draw. Their domains ran through 2026-12-02 on that same check.
 *
 * Tiles and the capabilities document send Access-Control-Allow-Origin: *.
 * The FIRMS global CSV mirror does not, so the browser reads the GIBS tiles.
 */

export const VIIRS_THERMAL_LAYERS = [
  "VIIRS_NOAA20_Thermal_Anomalies_375m_All",
  "VIIRS_NOAA21_Thermal_Anomalies_375m_All",
] as const;

/** Tile matrix set named in GetCapabilities for these layers. */
export const VIIRS_MATRIX = "500m";

/**
 * Level 0 of the 500m matrix is two columns by one row
 * (MatrixWidth 2, MatrixHeight 1, origin -180, 90). Those two tiles
 * carry the day's points.
 */
export const VIIRS_Z0_COLUMNS = [0, 1] as const;

export function viirsTileUrl(
  layer: string,
  date: string,
  column: number
): string {
  return (
    "https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/" +
    `${layer}/default/${date}/${VIIRS_MATRIX}/0/0/${column}.mvt`
  );
}

/**
 * NIFC WFIGS current interagency perimeters. The FeatureServer answers
 * browser requests with Access-Control-Allow-Origin: * and no token.
 * A sibling service, Current_WildlandFire_Perimeters, requires a token
 * and is not used.
 */
export const WFIGS_PERIMETERS_URL =
  "https://services3.arcgis.com/T4QMspbfLg3qTGWY/arcgis/rest/services/" +
  "WFIGS_Interagency_Perimeters_Current/FeatureServer/0/query";

/**
 * Same agency, same fields, the year-to-date service. Used when the current
 * service does not answer. It includes older daily perimeters, which is
 * still a map of the fires rather than an empty layer.
 */
export const WFIGS_YEAR_TO_DATE_URL =
  "https://services3.arcgis.com/T4QMspbfLg3qTGWY/arcgis/rest/services/" +
  "WFIGS_Interagency_Perimeters_YearToDate/FeatureServer/0/query";

const WFIGS_FIELDS = [
  "poly_IncidentName",
  "attr_IncidentName",
  "poly_GISAcres",
  "attr_IncidentSize",
  "attr_FireDiscoveryDateTime",
  "attr_PercentContained",
  "attr_POOState",
  "attr_UniqueFireIdentifier",
].join(",");

export function wfigsPerimetersUrl(
  offset = 0,
  endpoint = WFIGS_PERIMETERS_URL
): string {
  const params = new URLSearchParams({
    where: "poly_FeatureCategory='Wildfire Daily Fire Perimeter'",
    outFields: WFIGS_FIELDS,
    returnGeometry: "true",
    outSR: "4326",
    geometryPrecision: "4",
    maxAllowableOffset: "0.02",
    f: "geojson",
    resultRecordCount: "2000",
    resultOffset: String(offset),
  });
  return `${endpoint}?${params}`;
}

/**
 * Days to ask for, newest first. Today is often not published yet, and
 * that 404 omits CORS headers, so the browser reports a network error.
 * The loader skips a missed day and tries the next one. Four days matches
 * the fire rows on the data status page.
 */
export const FIRE_DAY_OFFSETS = [0, -1, -2, -3] as const;

/** UTC calendar day, YYYY-MM-DD, shifted by whole days from `now`. */
export function utcDateOffset(days: number, now = Date.now()): string {
  const date = new Date(now + days * 86_400_000);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
