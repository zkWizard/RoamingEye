import {
  VIIRS_THERMAL_LAYERS,
  WFIGS_PERIMETERS_URL,
  viirsTileUrl,
} from "../fires/sources";
import { RAINVIEWER_MAPS } from "../radar/manifest";
import { celestrakGroupUrl } from "../satellites/groups";
import { TODAY_LOOKBACK_DAYS, TODAY_PRODUCTS } from "../today/sources";
import { DATA_FEED_MAX_AGE_MS } from "../../lib/dataDelay";
import { gibsWmtsTileUrl } from "../../lib/tiles";

/**
 * Every live feed the status page checks.
 *
 * Cadence, freshness, and the request itself live here so a new source is
 * one entry, not a scavenger hunt. Keep the requests small: one Nominatim
 * call, one Open-Meteo point, one CelesTrak group, and no tile bodies except
 * the one elevation tile, whose host allows only GET.
 */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** CelesTrak asks callers not to fetch a group more than once every two hours. */
export const CELESTRAK_MIN_ATTEMPT_MS = 2 * HOUR;

const NOAA20_FIRES: (typeof VIIRS_THERMAL_LAYERS)[number] =
  "VIIRS_NOAA20_Thermal_Anomalies_375m_All";
const NOAA21_FIRES: (typeof VIIRS_THERMAL_LAYERS)[number] =
  "VIIRS_NOAA21_Thermal_Anomalies_375m_All";

const USGS_HOUR =
  "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_hour.geojson";

const OPEN_METEO_POINT =
  "https://api.open-meteo.com/v1/forecast?latitude=0&longitude=0&current=temperature_2m&timezone=UTC&forecast_days=1";

const NOMINATIM_SEARCH =
  "https://nominatim.openstreetmap.org/search?q=Reykjavik&format=jsonv2&limit=1";

/** Same tile as TerrainGlobe.ts. Imported from there would pull the renderer into this page. */
const TERRAIN_TILE =
  "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/0/0/0.png";
const BASEMAP_TILE =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/0/0/0";

const HURRICANE_LAYER =
  "https://services9.arcgis.com/RHVPKKiFTONKtxq3/arcgis/rest/services/Active_Hurricanes_v1/FeatureServer/2?f=json";
/** Names only. A row count double-counts a storm that has two forecast tracks. */
const HURRICANE_COUNT =
  "https://services9.arcgis.com/RHVPKKiFTONKtxq3/arcgis/rest/services/Active_Hurricanes_v1/FeatureServer/2/query?where=1%3D1&outFields=STORMNAME&returnGeometry=false&f=json";

const WFIGS_LAYER = `${WFIGS_PERIMETERS_URL.replace(/\/query$/, "")}?f=json`;

const TRUE_COLOR_OFFSETS = Array.from(
  { length: TODAY_LOOKBACK_DAYS },
  (_, index) => -(index + 1)
);

export interface FeedCopy {
  healthy: string;
  delayed: string;
  /** Nothing usable came back (network, timeout, or a browser block we treat as down). */
  missed: string;
  /** The server replied, but not with data we could use. */
  replied: string;
  quietHealthy?: string;
  unchecked?: string;
}

export type Freshness =
  | { mode: "age"; healthyWithinMs: number }
  | { mode: "utc-day"; healthyMaxAgeDays: number }
  | { mode: "reachable" };

export interface TileRequest {
  label: string;
  url: string;
}

export type FeedProbe =
  | { type: "usgs"; url: string }
  | {
      type: "daily-tiles";
      offsets: number[];
      tiles: (iso: string) => TileRequest[];
    }
  | { type: "arcgis"; layerUrl: string; countUrl: string | null }
  | { type: "site-json"; path: string; field: "generated" | "time" }
  | { type: "open-meteo"; url: string }
  | { type: "rainviewer"; url: string }
  | { type: "celestrak"; url: string }
  | { type: "nominatim-search"; url: string }
  | {
      type: "tile";
      url: string;
      useLastModified: boolean;
      /** The host's CORS rule allows GET only, so a HEAD is blocked. */
      getOnly?: boolean;
    };

export interface FeedDefinition {
  id: string;
  name: string;
  about: string;
  cadence: string;
  freshness: Freshness;
  copy: FeedCopy;
  probe: FeedProbe;
  /** When set, an empty count is Healthy even if the last edit is old. */
  quietWhenEmpty?: boolean;
  /** A browser network block is "cannot check", not Down. */
  uncheckedOnBrowserBlock?: boolean;
  /** Hard floor between attempts, including failed ones. */
  minAttemptMs?: number;
}

function trueColorTiles(iso: string): TileRequest[] {
  return TODAY_PRODUCTS.map((product) => ({
    label: product.id.includes("NOAA20") ? "NOAA-20" : "Terra",
    url: gibsWmtsTileUrl(product.id, iso, product.wmts, {
      level: 0,
      row: 0,
      col: 0,
    }),
  }));
}

function fireTiles(layer: typeof NOAA20_FIRES | typeof NOAA21_FIRES) {
  return (iso: string): TileRequest[] => [
    {
      label: layer.includes("NOAA21") ? "NOAA-21" : "NOAA-20",
      url: viirsTileUrl(layer, iso, 0),
    },
  ];
}

export const FEEDS: readonly FeedDefinition[] = [
  {
    id: "usgs",
    name: "Earthquakes",
    about:
      "USGS magnitude 4.5 and above. The globe loads a month of them. This check reads the past hour from the same list, which stays small.",
    cadence: "About every minute.",
    freshness: { mode: "age", healthyWithinMs: 15 * MINUTE },
    probe: { type: "usgs", url: USGS_HOUR },
    copy: {
      healthy: "The earthquake list answered and was rebuilt recently.",
      delayed:
        "The earthquake list answered, but it was rebuilt later than usual. Markers on the globe may lag.",
      missed:
        "The earthquake list did not answer. Quake markers may be missing until it does.",
      replied:
        "The earthquake list replied with an error, so quake markers may be missing.",
    },
  },
  {
    id: "gibs-true-color",
    name: "Daily true colour",
    about:
      "NASA's daily satellite photo. NOAA-20 first, then Terra if that day is missing.",
    cadence:
      "Once a day, for yesterday in UTC. A day or two of lag can still be normal.",
    freshness: { mode: "utc-day", healthyMaxAgeDays: 2 },
    probe: {
      type: "daily-tiles",
      offsets: TRUE_COLOR_OFFSETS,
      tiles: trueColorTiles,
    },
    copy: {
      healthy: "A recent daily satellite photo is available.",
      delayed:
        "The newest daily photo we could read is older than usual. The globe may stay on an earlier day.",
      missed:
        "No recent daily photo answered. The monthly map can show through where the daily view is missing.",
      replied:
        "The daily photo service replied with an error. The monthly map can show through where that view is missing.",
    },
  },
  {
    id: "fires-noaa20",
    name: "Fire detections, NOAA-20",
    about: "NASA heat detections from the NOAA-20 satellite, worldwide.",
    cadence:
      "Once a day, including the current UTC day. Yesterday is still normal if today is not out yet.",
    freshness: { mode: "utc-day", healthyMaxAgeDays: 1 },
    probe: {
      type: "daily-tiles",
      offsets: [0, -1, -2, -3],
      tiles: fireTiles(NOAA20_FIRES),
    },
    copy: {
      healthy: "A recent day of NOAA-20 fire detections is available.",
      delayed:
        "NOAA-20 fire detections answered, but only for an older day than usual.",
      missed:
        "NOAA-20 fire detections did not answer for a recent day. Those hot spots may be missing.",
      replied:
        "NOAA-20 fire detections replied with an error. Those hot spots may be missing.",
    },
  },
  {
    id: "fires-noaa21",
    name: "Fire detections, NOAA-21",
    about: "NASA heat detections from the NOAA-21 satellite, worldwide.",
    cadence:
      "Once a day, including the current UTC day. Yesterday is still normal if today is not out yet.",
    freshness: { mode: "utc-day", healthyMaxAgeDays: 1 },
    probe: {
      type: "daily-tiles",
      offsets: [0, -1, -2, -3],
      tiles: fireTiles(NOAA21_FIRES),
    },
    copy: {
      healthy: "A recent day of NOAA-21 fire detections is available.",
      delayed:
        "NOAA-21 fire detections answered, but only for an older day than usual.",
      missed:
        "NOAA-21 fire detections did not answer for a recent day. Those hot spots may be missing.",
      replied:
        "NOAA-21 fire detections replied with an error. Those hot spots may be missing.",
    },
  },
  {
    id: "wfigs",
    name: "US fire outlines",
    about: "Current wildfire perimeters in the United States, from NIFC.",
    cadence:
      "Several times a day while fires are being mapped. A couple of quiet days can be normal.",
    freshness: { mode: "age", healthyWithinMs: 3 * DAY },
    probe: { type: "arcgis", layerUrl: WFIGS_LAYER, countUrl: null },
    copy: {
      healthy:
        "Wildfire outlines answered, and the newest edit is recent enough.",
      delayed:
        "Wildfire outlines answered, but nothing has been edited for longer than usual.",
      missed: "Wildfire outlines did not answer. US fire lines may be missing.",
      replied:
        "Wildfire outlines replied with an error. US fire lines may be missing.",
    },
  },
  {
    id: "cyclones-noaa",
    name: "Tropical cyclones",
    about:
      "NOAA's hurricane map for tracks and cones. The hurricane center's own storm file cannot be read from the browser, so this check uses the map.",
    cadence:
      "Every few hours while a storm is active. No storms is a normal answer.",
    freshness: {
      mode: "age",
      healthyWithinMs: DATA_FEED_MAX_AGE_MS.cyclones,
    },
    quietWhenEmpty: true,
    probe: {
      type: "arcgis",
      layerUrl: HURRICANE_LAYER,
      countUrl: HURRICANE_COUNT,
    },
    copy: {
      healthy: "The hurricane map answered, and it was updated recently.",
      quietHealthy:
        "The hurricane map answered. No storms are active, so an older edit time is normal.",
      delayed:
        "Storms are listed, but the hurricane map has not been edited as recently as usual.",
      missed:
        "The hurricane map did not answer. The hurricane center storm file cannot be read from the browser, so this row is about the map only.",
      replied:
        "The hurricane map replied with an error. This check does not use the hurricane center storm file, because a browser cannot read it.",
    },
  },
  {
    id: "snapshot-cyclones",
    name: "Saved storm file",
    about:
      "The storm snapshot stored on this website. A scheduled job refreshes it from the hurricane center.",
    cadence: "About every hour.",
    freshness: { mode: "age", healthyWithinMs: 3 * HOUR },
    probe: {
      type: "site-json",
      path: "data/cyclones.json",
      field: "generated",
    },
    copy: {
      healthy: "The storm file saved on this site is recent.",
      delayed:
        "The storm file saved on this site is older than the hourly refresh. The globe draws the live hurricane map, and uses this file only if that map does not answer.",
      missed: "The storm file saved on this site did not load.",
      replied: "The storm file saved on this site came back unreadable.",
    },
  },
  {
    id: "snapshot-wind",
    name: "Saved wind grid",
    about:
      "The wind grid stored on this website. A nightly job rebuilds it. The globe uses this file when it is from the last night or so.",
    cadence: "About once a night.",
    freshness: { mode: "age", healthyWithinMs: DATA_FEED_MAX_AGE_MS.wind },
    probe: { type: "site-json", path: "data/wind/latest.json", field: "time" },
    copy: {
      healthy: "The wind grid saved on this site is from the last night or so.",
      delayed:
        "The wind grid saved on this site is older than a nightly refresh. Animated wind uses a live forecast until a new file arrives.",
      missed:
        "The wind grid saved on this site did not load. The globe may fall back to a coarser live request.",
      replied: "The wind grid saved on this site came back unreadable.",
    },
  },
  {
    id: "open-meteo",
    name: "Forecast point",
    about:
      "One Open-Meteo forecast point, the same service as local temperature. This check asks for a single point, not the world grid.",
    cadence: "About every 15 minutes.",
    freshness: { mode: "age", healthyWithinMs: HOUR },
    probe: { type: "open-meteo", url: OPEN_METEO_POINT },
    copy: {
      healthy: "A single forecast point answered, and the reading is current.",
      delayed:
        "A single forecast point answered, but the reading is older than usual.",
      missed:
        "The forecast service did not answer. Local temperature and the wind fallback may fail.",
      replied:
        "The forecast service replied with an error. Local temperature may fail.",
    },
  },
  {
    id: "rainviewer",
    name: "Rain radar",
    about: "RainViewer radar frames for the weather loop.",
    cadence: "About every 10 minutes.",
    freshness: { mode: "age", healthyWithinMs: 30 * MINUTE },
    probe: { type: "rainviewer", url: RAINVIEWER_MAPS },
    copy: {
      healthy: "Radar frames answered, and the newest frame is recent.",
      delayed:
        "Radar frames answered, but the newest frame is older than usual.",
      missed: "The radar list did not answer. The weather loop may be missing.",
      replied:
        "The radar list replied with an error. The weather loop may be missing.",
    },
  },
  {
    id: "celestrak",
    name: "Satellites",
    about:
      "CelesTrak orbits for space stations. This check reads that small group only, not the larger catalogs.",
    cadence:
      "A few times a day. This page asks no more than once every two hours.",
    freshness: { mode: "age", healthyWithinMs: 36 * HOUR },
    uncheckedOnBrowserBlock: true,
    minAttemptMs: CELESTRAK_MIN_ATTEMPT_MS,
    probe: { type: "celestrak", url: celestrakGroupUrl("stations") },
    copy: {
      healthy:
        "The space-station list answered, and the orbits are recent enough to draw.",
      delayed:
        "The space-station list answered, but the orbits are older than usual.",
      missed: "The space-station list did not answer in time.",
      replied: "The space-station list replied with an error.",
      unchecked:
        "This satellite list cannot be checked from the browser. That is a block on the check, not proof the list is empty or broken.",
    },
  },
  {
    id: "nominatim",
    name: "Place search",
    about:
      "OpenStreetMap place search. This page sends one short lookup, the same kind the search box uses, and never faster than one request a second. The status clock on that service cannot be read from the browser.",
    cadence: "Continuous. This page asks at most once every few minutes.",
    freshness: { mode: "reachable" },
    probe: { type: "nominatim-search", url: NOMINATIM_SEARCH },
    copy: {
      healthy: "Place search answered.",
      delayed:
        "Place search answered, but not with a place this page could use.",
      missed:
        "Place search did not answer. Finding a city by name may fail until it does.",
      replied:
        "Place search replied with an error. Finding a city by name may fail.",
    },
  },
  {
    id: "terrain",
    name: "Elevation tiles",
    about: "The elevation picture used for 3D ground.",
    cadence: "Static. These tiles are not refreshed on a schedule.",
    freshness: { mode: "reachable" },
    // The AWS bucket answers CORS for GET only. A HEAD is blocked in the
    // browser and read as Down whenever the tile is not already cached. The
    // globe has usually fetched this same tile, so the GET is often a cache hit.
    probe: {
      type: "tile",
      url: TERRAIN_TILE,
      useLastModified: true,
      getOnly: true,
    },
    copy: {
      healthy:
        "An elevation tile answered. An old file date is normal for this dataset.",
      delayed:
        "An elevation tile answered, but its file date could not be read.",
      missed:
        "An elevation tile did not answer. Hills and valleys may look flat until it does.",
      replied:
        "An elevation tile replied with an error. Hills and valleys may look flat.",
    },
  },
  {
    id: "basemap",
    name: "Base map tiles",
    about: "Esri satellite pictures under the data layers.",
    cadence:
      "Updated in patches. There is no single clock time for the whole world.",
    freshness: { mode: "reachable" },
    probe: { type: "tile", url: BASEMAP_TILE, useLastModified: false },
    copy: {
      healthy:
        "A base map tile answered. Esri updates this picture in patches.",
      delayed:
        "A base map tile answered, but not in a way this page could time.",
      missed:
        "A base map tile did not answer. The ground picture may be missing.",
      replied:
        "A base map tile replied with an error. The ground picture may be missing.",
    },
  },
];

export function feedById(id: string): FeedDefinition | undefined {
  return FEEDS.find((feed) => feed.id === id);
}

export const USGS_HOUR_URL = USGS_HOUR;
export const OPEN_METEO_POINT_URL = OPEN_METEO_POINT;
export const NOMINATIM_SEARCH_URL = NOMINATIM_SEARCH;

export function siteDataUrl(baseUrl: string, path: string): string {
  const prefix = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
  return `${prefix}${path}`;
}
