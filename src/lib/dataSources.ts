import {
  SATELLITE_GROUPS,
  satelliteOverlayId,
} from "../live/satellites/groups";

/**
 * One registry for the Data sources page.
 *
 * Science layers and live feeds keep their own catalogs (timeline.ts,
 * feedHealth/config.ts). This file is the page's copy of who they are, in
 * plain words. dataSources.test.ts fails if a layer, feed, or map overlay
 * is missing here, so the page cannot drift from the app.
 */

export type SourceGroup =
  "photos" | "science" | "events" | "weather" | "places";

export const SOURCE_GROUPS: readonly {
  id: SourceGroup;
  label: string;
}[] = [
  { id: "photos", label: "Satellite photos" },
  { id: "science", label: "Science maps" },
  { id: "events", label: "Live events" },
  { id: "weather", label: "Weather" },
  { id: "places", label: "Map and places" },
];

export type SatelliteStatus = "active" | "ended" | "not-used";

export interface SatelliteInstrument {
  name: string;
  measures: string;
  resolution: string;
}

export interface LocateTarget {
  /** NORAD catalog number on the CelesTrak list the globe already reads. */
  noradId: number;
  label: string;
}

export interface SatelliteImage {
  file: string;
  alt: string;
  credit: string;
  creditUrl: string;
}

export interface SatelliteFact {
  id: string;
  name: string;
  operator: string;
  /** Operator page this card's facts are taken from. */
  citeUrl: string;
  citeLabel: string;
  /** Extra pages for a number the operator page does not print. */
  alsoCite?: { url: string; label: string }[];
  launchIso: string;
  launchLabel: string;
  status: SatelliteStatus;
  statusLabel: string;
  orbit: string;
  /** Sourced height sentence. The card shows {@link heightKm}. */
  altitude: string;
  /** Short height for the card, in kilometres. */
  heightKm: string;
  /** Sourced revisit sentence. The card shows {@link sees}. */
  revisit: string;
  /** Short line for how often a place is seen. */
  sees: string;
  equator: string;
  instruments: SatelliteInstrument[];
  /** Source-entry ids this satellite feeds. */
  entryIds: string[];
  /**
   * One sentence on the card: what this satellite gives us.
   * The longer note is {@link summary}.
   */
  gives: string;
  /** Longer note, shown under "More about this satellite". */
  summary: string;
  /**
   * Short launch line for the card, when {@link launchLabel} names several dates.
   */
  launched?: string;
  /**
   * Short operator line for the card, when {@link operator} is a long list.
   */
  operatorShort?: string;
  image: SatelliteImage;
  locate?: LocateTarget[];
}

export interface OtherSource {
  id: string;
  name: string;
  org: string;
  url: string;
  licence: string;
  licenceUrl?: string;
  summary: string;
}

export interface SourceEntry {
  id: string;
  name: string;
  shows: string;
  group: SourceGroup;
  provider: string;
  providerUrl: string;
  /** Satellite ids from {@link SATELLITES}, when a spacecraft took the data. */
  satelliteIds: string[];
  instrument: string;
  /**
   * Exact product id the app requests. For a science layer this is the GIBS
   * layer name, checked against timeline.ts by the unit test.
   */
  productId: string;
  /** Dataset short name and version, when there is one. */
  dataset: string;
  resolution: string;
  update: string;
  licence: string;
  licenceUrl: string;
  citation: string;
  citationUrl: string;
  /** Plain note, including when a product is known to lag. */
  note?: string;
  /** Timeline layer id, when this entry is a science map. */
  layerId?: string;
  /** True for the high-res study patch, which is not in the layer menu. */
  hls?: boolean;
  /** Feed ids from live/feedHealth/config.ts. */
  feedIds: string[];
  /** Overlay ids (`readonly id` on a map overlay, or `sat-<group>`). */
  overlayIds: string[];
  /** Live menu ids (`id` on a live toolbar entry). */
  menuIds: string[];
}

/** Whole years since launch, for the satellite cards. */
export function yearsInOrbit(launchIso: string, now: Date): number {
  const start = Date.parse(launchIso);
  if (!Number.isFinite(start)) return 0;
  const years = (now.getTime() - start) / (365.25 * 24 * 60 * 60 * 1000);
  return Math.max(0, Math.floor(years));
}

const NOAA_STATUS = "https://www.ospo.noaa.gov/operations/jpss/status.html";

export const SATELLITES: readonly SatelliteFact[] = [
  {
    id: "noaa-20",
    name: "NOAA-20",
    operator: "NOAA, with NASA",
    citeUrl: NOAA_STATUS,
    citeLabel: "NOAA status page",
    alsoCite: [
      {
        url: "https://www.earthdata.nasa.gov/data/platforms/space-based-platforms/noaa-20",
        label: "NASA Earthdata",
      },
    ],
    launchIso: "2017-11-18",
    launchLabel: "18 November 2017",
    status: "active",
    statusLabel: "Still working",
    orbit:
      "Sun-synchronous. The orbit stays in step with the Sun, so it crosses a given latitude at about the same local time. Tilt about 98.8 degrees. One lap takes about 101 minutes. The ground track repeats about every 16 days.",
    altitude:
      "NOAA's status page (5 November 2026) lists the height at 833 km.",
    heightKm: "833 km",
    revisit:
      "The camera is wide, so most places are seen every day. The same viewing angle comes around about every 16 days.",
    sees: "Most places, every day",
    equator:
      "Northbound around 1:25 in the afternoon, local time, on NOAA's status page.",
    instruments: [
      {
        name: "VIIRS",
        measures:
          "Reflected sunlight and heat: the daily colour photo of Earth, and hot spots we draw as fires.",
        resolution:
          "Sharpest bands about 375 metres. The daily colour photo is served at about 250 metres. Fire detections use the 375 metre product.",
      },
    ],
    entryIds: ["today", "fires"],
    gives:
      "Today's colour photo of Earth, and one of the two satellites we use for fires.",
    summary: "It was called JPSS-1 before launch.",
    image: {
      file: "noaa-20.webp",
      alt: "Illustration of the NOAA-20 satellite above Earth, with a long solar panel.",
      credit: "NASA and NOAA illustration, public domain.",
      creditUrl: "https://commons.wikimedia.org/wiki/File:JPSS-1.jpg",
    },
    locate: [{ noradId: 43013, label: "Where is it now" }],
  },
  {
    id: "noaa-21",
    name: "NOAA-21",
    operator: "NOAA, with NASA",
    citeUrl: "https://space.oscar.wmo.int/satellites/view/noaa_21",
    citeLabel: "WMO OSCAR",
    alsoCite: [
      {
        url: "https://database.eohandbook.com/database/missionsummary.aspx?missionID=668",
        label: "CEOS handbook",
      },
      { url: NOAA_STATUS, label: "NOAA status page" },
    ],
    launchIso: "2022-11-10",
    launchLabel: "10 November 2022",
    status: "active",
    statusLabel: "Still working",
    orbit:
      "Sun-synchronous, same afternoon family as NOAA-20. Tilt about 98.8 degrees. One lap takes about 101 minutes. The ground track repeats about every 16 days (CEOS).",
    altitude: "CEOS lists the height at 833 km.",
    heightKm: "833 km",
    revisit:
      "Most places are seen every day. NOAA has listed this as the primary afternoon satellite since 20 March 2024 (WMO OSCAR, updated 9 November 2026).",
    sees: "Most places, every day",
    equator:
      "Northbound around 1:30 in the afternoon, local time (CEOS and WMO OSCAR).",
    instruments: [
      {
        name: "VIIRS",
        measures:
          "The same kind of camera as NOAA-20. We use it for fire detections, not for the daily colour photo.",
        resolution: "Fire detections are the 375 metre heat product.",
      },
    ],
    entryIds: ["fires"],
    gives: "The other satellite we use for fire detections.",
    summary:
      "The newer afternoon satellite. It was called JPSS-2 before launch.",
    image: {
      file: "noaa-21.webp",
      alt: "Illustration of the NOAA-21 satellite above the night side of Earth.",
      credit: "NOAA illustration, public domain.",
      creditUrl:
        "https://commons.wikimedia.org/wiki/File:Artist%27s_rendering_of_NOAA-21.png",
    },
    locate: [{ noradId: 54234, label: "Where is it now" }],
  },
  {
    id: "suomi-npp",
    name: "Suomi NPP",
    operator: "NOAA and NASA",
    citeUrl: NOAA_STATUS,
    citeLabel: "NOAA status page",
    launchIso: "2011-10-28",
    launchLabel: "28 October 2011",
    status: "active",
    statusLabel: "Night lights on file",
    orbit:
      "Sun-synchronous, with NOAA-20 and NOAA-21. Tilt about 98.8 degrees. One lap takes about 101 minutes.",
    altitude:
      "NOAA's status page (5 November 2026) lists the height at 833 km.",
    heightKm: "833 km",
    revisit:
      "Daily colour and fire pictures stopped. The night lights map still uses this satellite.",
    sees: "Most places, every day",
    equator:
      "Northbound around 1:25 in the afternoon, local time, on NOAA's status page.",
    instruments: [
      {
        name: "VIIRS",
        measures:
          "The first VIIRS camera. NOAA still lists the instrument as working. The daily colour layer and the fire layer we used to read from it stopped on 2 November 2026. The night lights map still uses its 2012 and 2016 pictures.",
        resolution: "Same family as NOAA-20: about 375 metres at the sharpest.",
      },
    ],
    entryIds: ["nightlights"],
    gives: "Night lights from 2012 and 2016 still come from this satellite.",
    summary:
      "The satellite that proved the VIIRS camera. Daily colour and fire pictures stopped, and the night lights map still uses its two yearly pictures.",
    image: {
      file: "suomi-npp.webp",
      alt: "Illustration of the Suomi NPP satellite against a star field.",
      credit: "NASA illustration, public domain.",
      creditUrl:
        "https://commons.wikimedia.org/wiki/File:Suomi_NPP_satellite.jpg",
    },
    locate: [{ noradId: 37849, label: "Where is it now" }],
  },
  {
    id: "terra",
    name: "Terra",
    operator: "NASA",
    citeUrl: "https://terra.nasa.gov/",
    citeLabel: "Terra mission site",
    alsoCite: [
      {
        url: "https://celestrak.org/NORAD/elements/gp.php?NAME=TERRA&FORMAT=json",
        label: "CelesTrak catalog",
      },
    ],
    launchIso: "1999-12-18",
    launchLabel: "18 December 1999",
    status: "ended",
    statusLabel: "No new data",
    orbit:
      "Was sun-synchronous, crossing each morning. After 2022 it was left to drift: lower, and earlier in the day. One design lap was about 99 minutes, and the ground track repeated about every 16 days.",
    altitude:
      "It flew for years at 705 km. In November 2026 the Terra site listed 693 km.",
    heightKm: "693 km",
    revisit:
      "While it was collecting, MODIS saw most of the Earth every day. NASA says collection of new science data stopped on 1 December 2026. The maps already made stay available. Power-off is planned for January 2027.",
    sees: "Most of Earth, every day",
    equator:
      "The design crossing was about 10:30 in the morning, heading south. In November 2026 the Terra site listed about 8:32 in the morning.",
    instruments: [
      {
        name: "MODIS",
        measures:
          "Greenness (NDVI and EVI), daytime land temperature, snow cover, and a backup daily colour photo when NOAA-20's day is missing.",
        resolution:
          "Colour bands 250 metres. Monthly greenness is 1 kilometre. Land temperature and snow are about 0.05 degrees (around 5 kilometres).",
      },
      {
        name: "ASTER",
        measures:
          "The elevation model behind the land-shape map, made with Japan's METI. It is a finished picture, not a new pass each month.",
        resolution: "About 30 metres.",
      },
    ],
    entryIds: ["ndvi", "evi", "lst", "snow", "today", "terrain"],
    gives: "The plant, heat, and snow maps, from the record it already made.",
    summary:
      "The long-running morning satellite. It has stopped taking new science data.",
    image: {
      file: "terra.webp",
      alt: "Model of the Terra satellite, gold body and a blue solar panel, on a black background.",
      credit: "NASA model image, public domain.",
      creditUrl:
        "https://commons.wikimedia.org/wiki/File:Terra_spacecraft_model.png",
    },
    locate: [{ noradId: 25994, label: "Where is it now" }],
  },
  {
    id: "aqua",
    name: "Aqua",
    operator: "NASA",
    citeUrl: "https://science.nasa.gov/mission/aqua/",
    citeLabel: "NASA Aqua mission",
    alsoCite: [
      {
        url: "https://space.oscar.wmo.int/satellites/view/aqua",
        label: "WMO OSCAR",
      },
    ],
    launchIso: "2002-05-04",
    launchLabel: "4 May 2002",
    status: "active",
    statusLabel: "Orbit drifting",
    orbit:
      "Sun-synchronous, now in free drift. The last orbit burn was in December 2021, so the height and the crossing time are slowly changing. A design lap was about 99 minutes, repeating about every 16 days.",
    altitude:
      "Designed for 705 km. NASA says it is now lower than that. The WMO catalog still prints 705 km (updated 9 November 2026) while noting the crossing time is drifting.",
    heightKm: "Under 705 km",
    revisit:
      "MODIS still sees most of the ocean every day, on the days it can see through cloud. NASA's 2026 review recommended keeping Aqua into 2027.",
    sees: "Most of the ocean, every day",
    equator:
      "Designed to head north around 1:30 in the afternoon. The WMO catalog (9 November 2026) lists a northbound crossing near 3:05 in the afternoon.",
    instruments: [
      {
        name: "MODIS",
        measures:
          "Daytime sea-surface temperature from thermal infrared, only where the sky is clear.",
        resolution: "The monthly map we show is 9 kilometres.",
      },
    ],
    entryIds: ["sst"],
    gives: "The ocean-temperature map.",
    summary:
      "The afternoon sister of Terra. The monthly ocean maps still end earlier in 2026 than the land maps.",
    image: {
      file: "aqua.webp",
      alt: "Model of the Aqua satellite, gold instruments and a long blue solar wing.",
      credit: "NASA model image, public domain.",
      creditUrl:
        "https://commons.wikimedia.org/wiki/File:Aqua_spacecraft_model.png",
    },
    locate: [{ noradId: 27424, label: "Where is it now" }],
  },
  {
    id: "sentinel-2",
    name: "Sentinel-2",
    operator: "European Space Agency, for Copernicus",
    citeUrl:
      "https://www.esa.int/Applications/Observing_the_Earth/Copernicus/Sentinel-2/Facts_and_figures",
    citeLabel: "ESA facts and figures",
    alsoCite: [
      {
        url: "https://sentiwiki.copernicus.eu/web/s2-mission",
        label: "Copernicus Sentinel-2",
      },
    ],
    launchIso: "2015-06-23",
    launchLabel:
      "Sentinel-2A on 23 June 2015. 2B on 7 March 2017. 2C on 5 September 2024.",
    launched: "2015, 2017, and 2024",
    status: "active",
    statusLabel: "Still working",
    orbit:
      "Sun-synchronous, about 786 km up, tilted about 98.6 degrees. One lap takes about 101 minutes. Each satellite repeats its track about every 10 days.",
    altitude: "About 786 km (ESA).",
    heightKm: "786 km",
    revisit:
      "With two satellites flying opposite each other, the same place is seen about every 5 days. Sentinel-2A is also still flying and adds extra passes over some regions.",
    sees: "About every 5 days",
    equator: "Southbound around 10:30 in the morning, local time (ESA).",
    instruments: [
      {
        name: "MSI",
        measures:
          "Colour and infrared of the land. We show the Sentinel-2 half of NASA's Harmonized Landsat and Sentinel-2 product (HLS S30), not the Landsat half.",
        resolution:
          "The camera's own pixels are 10, 20, and 60 metres. The study pictures we drape are resampled to 30 metres.",
      },
    ],
    entryIds: ["hls", "water"],
    gives: "The sharp close-up pictures, at about 30 metres.",
    summary:
      "Three European land satellites. A study patch is one Sentinel-2 scene, matched to 30 metres.",
    image: {
      file: "sentinel-2.webp",
      alt: "Model of a Sentinel-2 satellite, gold body and three blue solar panels.",
      credit:
        "Illustration via Wikimedia Commons, CC BY-SA 2.0 FR. White background removed.",
      creditUrl:
        "https://commons.wikimedia.org/wiki/File:Sentinel_2-IMG_5873-white_(crop).jpg",
    },
    locate: [
      { noradId: 60989, label: "Where is 2C now" },
      { noradId: 42063, label: "Where is 2B now" },
      { noradId: 40697, label: "Where is 2A now" },
    ],
  },
  {
    id: "gpm",
    name: "GPM",
    operator: "NASA and JAXA",
    citeUrl: "https://gpm.nasa.gov/missions/GPM/core-observatory",
    citeLabel: "GPM Core Observatory page",
    alsoCite: [
      {
        url: "https://celestrak.org/NORAD/elements/gp.php?NAME=GPM&FORMAT=json",
        label: "CelesTrak catalog",
      },
    ],
    launchIso: "2014-02-27",
    launchLabel: "27 February 2014",
    status: "active",
    statusLabel: "Still working",
    orbit:
      "Not sun-synchronous. Tilted about 65 degrees, so it crosses the orbits of the other rain satellites and covers the latitudes where almost all rain falls. CelesTrak listed the tilt at 64.97 degrees on 8 December 2026. About 16 laps a day.",
    altitude:
      "The GPM mission page lists the orbit height as 408 km, give or take 11 km.",
    heightKm: "408 km",
    revisit:
      "About 16 laps a day, so a place is seen at different times of day. The rain map blends this satellite with others. Recent weeks are one day each. Older dates are the first day of the month.",
    sees: "About 16 times a day",
    equator:
      "It crosses the equator on every lap. The local time shifts. The mission page says the crossing time cycles in about 81 days.",
    instruments: [
      {
        name: "GMI",
        measures:
          "Microwave brightness that the rain and snow map turns into a rate, from light rain through heavy rain.",
        resolution:
          "The IMERG rain and snow map is 0.1 degrees, about 10 kilometres.",
      },
      {
        name: "DPR",
        measures:
          "A two-frequency radar that measures rain and snow down through the cloud. It also calibrates the other satellites in the blend.",
        resolution: "A swath about 245 kilometres wide.",
      },
    ],
    entryIds: ["precip"],
    gives: "The rain and snow map, blended with other satellites.",
    summary:
      "The reference satellite for NASA's IMERG rain and snow map. Recent weeks show each day's rain and snow. Older dates are the first day of the month, not a monthly total. The newest days are an early estimate until the final one replaces them.",
    image: {
      file: "gpm.webp",
      alt: "Artist concept of the GPM Core Observatory satellite above Earth.",
      credit: "NASA illustration, public domain.",
      creditUrl:
        "https://commons.wikimedia.org/wiki/File:Artist_concept_of_the_GPM_Core_Observatory_satellite.jpg",
    },
    locate: [{ noradId: 39574, label: "Where is it now" }],
  },
  {
    id: "iss",
    name: "International Space Station",
    operator: "NASA, Roscosmos, ESA, JAXA, and the Canadian Space Agency",
    citeUrl: "https://www.nasa.gov/international-space-station/",
    citeLabel: "NASA station page",
    alsoCite: [
      {
        url: "https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=json",
        label: "CelesTrak stations",
      },
    ],
    launchIso: "1998-11-20",
    launchLabel: "First module, Zarya, on 20 November 1998",
    launched: "20 November 1998",
    operatorShort: "NASA, Roscosmos, ESA, JAXA,\u00A0CSA",
    status: "active",
    statusLabel: "Still crewed",
    orbit:
      "Not sun-synchronous. Tilted about 51.6 degrees, so it never flies over the high Arctic or Antarctic. A lap takes about an hour and a half. It does not pass over the same city every lap.",
    altitude:
      "Kept near 400 km. The height changes a little whenever the station is boosted.",
    heightKm: "About 400 km",
    revisit:
      "A given place usually gets a few passes in a row, then a gap. We do not take measurements from the station. We only show where it is.",
    sees: "A few passes, then a gap",
    equator:
      "It crosses the equator on every lap, at a local time that shifts.",
    instruments: [
      {
        name: "None we read",
        measures:
          "The globe draws the station as a point from CelesTrak. The same list can also draw weather satellites, imaging satellites, GPS, Starlink, and bright objects. Those points are positions, not the science maps.",
        resolution: "A position, not a picture.",
      },
    ],
    entryIds: ["satellites"],
    gives: "Where the station is, not a measurement from it.",
    summary:
      "Catalog number 25544 is Zarya, the module the position list uses for the station.",
    image: {
      file: "iss.webp",
      alt: "The International Space Station above Earth, photographed from a departing shuttle.",
      credit:
        "NASA photo, May 2011 (STS-134), public domain. The station has been added to since.",
      creditUrl:
        "https://commons.wikimedia.org/wiki/File:STS-134_International_Space_Station_after_undocking.jpg",
    },
    locate: [{ noradId: 25544, label: "Where is it now" }],
  },
];

const GIBS =
  "https://www.earthdata.nasa.gov/about/science-system-description/eosdis-components/gibs";
const GIBS_LICENCE = "Public domain (US government work)";
const NASA_USE =
  "https://www.earthdata.nasa.gov/engage/open-data-services-software-policies/data-use-guidance";

export const DATA_ENTRIES: readonly SourceEntry[] = [
  {
    id: "today",
    name: "Today's satellite photo",
    shows: "A daily colour photo of the Earth, draped over the monthly map.",
    group: "photos",
    provider: "NASA GIBS",
    providerUrl: GIBS,
    satelliteIds: ["noaa-20", "terra"],
    instrument: "VIIRS on NOAA-20, then MODIS on Terra if that day is missing",
    productId:
      "VIIRS_NOAA20_CorrectedReflectance_TrueColor, then MODIS_Terra_CorrectedReflectance_TrueColor",
    dataset: "Corrected reflectance true color",
    resolution: "About 250 metres",
    update:
      "Once a day, for a finished UTC day. Today itself is skipped because the orbits are still flying.",
    licence: GIBS_LICENCE,
    licenceUrl: NASA_USE,
    citation:
      "We acknowledge the use of imagery provided by services from NASA's Global Imagery Browse Services (GIBS).",
    citationUrl:
      "https://www.earthdata.nasa.gov/eosdis/science-system-description/eosdis-components/gibs",
    note: "Suomi NPP's colour layer is not requested. Its published days stopped on 2 November 2026.",
    feedIds: ["gibs-true-color"],
    overlayIds: [],
    menuIds: ["today-earth"],
  },
  {
    id: "hls",
    name: "High-res study patch",
    shows:
      "A sharp colour patch for a small area, when you open a study region.",
    group: "photos",
    provider: "NASA HLS, from ESA Sentinel-2",
    providerUrl: "https://hls.gsfc.nasa.gov/products-description/s30/",
    satelliteIds: ["sentinel-2"],
    instrument: "MSI on Sentinel-2, harmonized as HLS S30",
    productId: "HLS_S30_Nadir_BRDF_Adjusted_Reflectance",
    dataset: "HLSS30 v2.0",
    resolution: "30 metres",
    update:
      "A new scene when a Sentinel-2 pass is clear. Not every day, and not the whole Earth at once.",
    licence: GIBS_LICENCE,
    licenceUrl: "https://doi.org/10.5067/HLS/HLSS30.002",
    citation: "Cite HLSS30 v2.0. DOI 10.5067/HLS/HLSS30.002.",
    citationUrl: "https://doi.org/10.5067/HLS/HLSS30.002",
    hls: true,
    feedIds: [],
    overlayIds: [],
    menuIds: [],
  },
  {
    id: "basemap",
    name: "Base satellite picture",
    shows: "The satellite picture under the science colours, from Esri.",
    group: "photos",
    provider: "Esri World Imagery",
    providerUrl:
      "https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9",
    satelliteIds: [],
    instrument:
      "A mix of commercial and agency pictures. Esri does not name one satellite for the whole world.",
    productId: "World_Imagery",
    dataset: "Esri World Imagery",
    resolution:
      "Sharper in cities than in open country. There is no single pixel size.",
    update:
      "Updated in patches. There is no single clock time for the whole Earth.",
    licence: "Esri terms. Attribution required.",
    licenceUrl: "https://www.esri.com/en-us/legal/terms/data-attributions",
    citation: "Esri, Maxar, Earthstar Geographics, and the GIS User Community.",
    citationUrl:
      "https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9",
    feedIds: ["basemap"],
    overlayIds: [],
    menuIds: [],
  },
  {
    id: "ndvi",
    name: "Greenery",
    shows: "Where plants are thriving.",
    group: "science",
    provider: "NASA, via GIBS",
    providerUrl: GIBS,
    satelliteIds: ["terra"],
    instrument: "MODIS on Terra",
    productId: "MODIS_Terra_L3_NDVI_Monthly",
    dataset: "MOD13A3 v061",
    resolution: "1 kilometre",
    update:
      "Monthly. Each month is a clear-sky composite, not an average of every day.",
    licence: GIBS_LICENCE,
    licenceUrl: "https://doi.org/10.5067/MODIS/MOD13A3.061",
    citation: "Cite MOD13A3 v061. DOI 10.5067/MODIS/MOD13A3.061.",
    citationUrl: "https://doi.org/10.5067/MODIS/MOD13A3.061",
    layerId: "ndvi",
    feedIds: [],
    overlayIds: [],
    menuIds: [],
  },
  {
    id: "evi",
    name: "Lush vegetation",
    shows:
      "Where the plant cover is dense. Less likely to max out over thick forest than greenery.",
    group: "science",
    provider: "NASA, via GIBS",
    providerUrl: GIBS,
    satelliteIds: ["terra"],
    instrument: "MODIS on Terra",
    productId: "MODIS_Terra_L3_EVI_Monthly",
    dataset: "MOD13A3 v061",
    resolution: "1 kilometre",
    update: "Monthly, from the same granule as greenery.",
    licence: GIBS_LICENCE,
    licenceUrl: "https://doi.org/10.5067/MODIS/MOD13A3.061",
    citation: "Cite MOD13A3 v061. DOI 10.5067/MODIS/MOD13A3.061.",
    citationUrl: "https://doi.org/10.5067/MODIS/MOD13A3.061",
    layerId: "evi",
    feedIds: [],
    overlayIds: [],
    menuIds: [],
  },
  {
    id: "lst",
    name: "Land temperature",
    shows: "How warm the ground is on a clear day.",
    group: "science",
    provider: "NASA, via GIBS",
    providerUrl: GIBS,
    satelliteIds: ["terra"],
    instrument: "MODIS on Terra",
    productId: "MODIS_Terra_L3_Land_Surface_Temp_Monthly_Day",
    dataset: "MOD11C3 v061",
    resolution: "0.05 degrees, about 5 kilometres",
    update:
      "Monthly. Cloudy days are left out, so this is not the average of every afternoon.",
    licence: GIBS_LICENCE,
    licenceUrl: "https://doi.org/10.5067/MODIS/MOD11C3.061",
    citation: "Cite MOD11C3 v061. DOI 10.5067/MODIS/MOD11C3.061.",
    citationUrl: "https://doi.org/10.5067/MODIS/MOD11C3.061",
    layerId: "lst",
    feedIds: [],
    overlayIds: [],
    menuIds: [],
  },
  {
    id: "airtemp",
    name: "Air temperature",
    shows: "How warm the air is about 2 metres above the ground.",
    group: "science",
    provider: "NASA MERRA-2, via GIBS",
    providerUrl: "https://gmao.gsfc.nasa.gov/reanalysis/MERRA-2/",
    satelliteIds: [],
    instrument:
      "Not one satellite. MERRA-2 is a reanalysis: a weather model that blends many observations.",
    productId: "MERRA2_2m_Air_Temperature_Monthly",
    dataset: "M2TMNXSLV v5.12.4",
    resolution: "About half a degree",
    update: "Monthly. It usually trails the calendar by a few months.",
    licence: GIBS_LICENCE,
    licenceUrl: "https://doi.org/10.5067/AP1B0BA5PD2K",
    citation: "Cite M2TMNXSLV v5.12.4. DOI 10.5067/AP1B0BA5PD2K.",
    citationUrl: "https://doi.org/10.5067/AP1B0BA5PD2K",
    layerId: "airtemp",
    feedIds: [],
    overlayIds: [],
    menuIds: [],
  },
  {
    id: "sst",
    name: "Ocean temperature",
    shows: "How warm the sea surface is on a clear day.",
    group: "science",
    provider: "NASA, via GIBS",
    providerUrl: GIBS,
    satelliteIds: ["aqua"],
    instrument: "MODIS on Aqua, thermal infrared",
    productId: "MODIS_Aqua_L3_SST_Thermal_9km_Day_Monthly",
    dataset: "MODIS_AQUA_L3_SST_THERMAL_MONTHLY_9KM_DAYTIME_V2019.0 v2019.0",
    resolution: "9 kilometres",
    update:
      "Monthly, and only where cloud, ice, or sun glint did not block the view.",
    licence: GIBS_LICENCE,
    licenceUrl: "https://doi.org/10.5067/MODSA-MO9D9",
    citation:
      "Cite MODIS Aqua L3 SST Thermal Monthly 9km Daytime v2019.0. DOI 10.5067/MODSA-MO9D9.",
    citationUrl: "https://doi.org/10.5067/MODSA-MO9D9",
    note: "This monthly ocean record publishes later than the land maps. A check on 22 November 2026 still ended at April 2026.",
    layerId: "sst",
    feedIds: [],
    overlayIds: [],
    menuIds: [],
  },
  {
    id: "precip",
    name: "Rain & snow",
    shows: "How hard rain and snow fell that day, on land and ocean.",
    group: "science",
    provider: "NASA GPM, via GIBS",
    providerUrl: "https://gpm.nasa.gov/",
    satelliteIds: ["gpm"],
    instrument:
      "GPM Microwave Imager and Dual-frequency Precipitation Radar, blended with other satellites.",
    productId: "IMERG_Precipitation_Rate",
    dataset: "GPM_3IMERGHH v07",
    resolution: "0.1 degrees, about 10 kilometres",
    update:
      "The daily map arrives within a few days. Recent weeks step one day at a time. Older dates are the first day of the month. If the newest day is missing, the globe uses the latest published day. The newest days are an early estimate until the final one replaces them.",
    licence: GIBS_LICENCE,
    licenceUrl: "https://doi.org/10.5067/GPM/IMERG/3B-HH/07",
    citation:
      "Cite GPM IMERG Final Half Hourly v07. DOI 10.5067/GPM/IMERG/3B-HH/07.",
    citationUrl: "https://doi.org/10.5067/GPM/IMERG/3B-HH/07",
    note: "Older months use the final IMERG run. The newest days use the early run until the final one is ready. A date before the recent daily stretch is the first day of that month, not a monthly total. Days GIBS skipped are left off the timeline.",
    layerId: "precip",
    feedIds: [],
    overlayIds: [],
    menuIds: [],
  },
  {
    id: "soil",
    name: "Ground moisture",
    shows:
      "How wet the top of the soil is, from the surface down to about 10 centimetres. Not the deep root zone.",
    group: "science",
    provider: "NASA GLDAS, via GIBS",
    providerUrl: "https://ldas.gsfc.nasa.gov/gldas",
    satelliteIds: [],
    instrument:
      "Not one satellite. GLDAS is a land model (Noah) forced by weather data.",
    productId: "GLDAS_Underground_Soil_Moisture_Monthly",
    dataset: "GLDAS_NOAH025_M v2.1",
    resolution: "0.25 degrees, about 25 kilometres",
    update:
      "Monthly. This is one of the slower products, often a few months behind.",
    licence: GIBS_LICENCE,
    licenceUrl: "https://doi.org/10.5067/SXAVCZFAQLNO",
    citation: "Cite GLDAS Noah v2.1. DOI 10.5067/SXAVCZFAQLNO.",
    citationUrl: "https://doi.org/10.5067/SXAVCZFAQLNO",
    layerId: "soil",
    feedIds: [],
    overlayIds: [],
    menuIds: [],
  },
  {
    id: "water",
    name: "Surface water",
    shows:
      "Where lakes, rivers, and floods show on one day near the middle of the month.",
    group: "science",
    provider: "NASA OPERA, via GIBS",
    providerUrl: "https://www.jpl.nasa.gov/go/opera",
    satelliteIds: ["sentinel-2"],
    instrument:
      "Landsat 8 and Sentinel-2, harmonized as HLS, then classed for surface water",
    productId: "OPERA_L3_Dynamic_Surface_Water_Extent-HLS",
    dataset: "OPERA_L3_DSWX-HLS_V1 v1.0",
    resolution: "30 metres",
    update:
      "Daily maps. The timeline offers one day near the middle of each month. June 2021 through December 2022 is left out because those maps are blank.",
    licence: GIBS_LICENCE,
    licenceUrl: "https://doi.org/10.5067/OPDSW-PL3V1",
    citation: "Cite OPERA_L3_DSWX-HLS_V1 v1.0. DOI 10.5067/OPDSW-PL3V1.",
    citationUrl: "https://doi.org/10.5067/OPDSW-PL3V1",
    note: "Each day's satellite pass scans specific strips of land, so not every lake appears on every date. Dry land stays clear so the photo can show. Cloud is a light grey veil. Snow or ice is its own colour.",
    layerId: "water",
    feedIds: [],
    overlayIds: [],
    menuIds: [],
  },
  {
    id: "snow",
    name: "Snow cover",
    shows: "How much of the ground is under snow.",
    group: "science",
    provider: "NASA, via GIBS",
    providerUrl: GIBS,
    satelliteIds: ["terra"],
    instrument: "MODIS on Terra",
    productId: "MODIS_Terra_L3_Snow_Cover_Monthly_Average_Pct",
    dataset: "MOD10CM v61",
    resolution: "0.05 degrees, about 5 kilometres",
    update:
      "Monthly. Cloud and polar night hide some days, so the percent is from the days the camera could see.",
    licence: GIBS_LICENCE,
    licenceUrl: "https://doi.org/10.5067/MODIS/MOD10CM.061",
    citation: "Cite MOD10CM v61. DOI 10.5067/MODIS/MOD10CM.061.",
    citationUrl: "https://doi.org/10.5067/MODIS/MOD10CM.061",
    layerId: "snow",
    feedIds: [],
    overlayIds: [],
    menuIds: [],
  },
  {
    id: "swe",
    name: "Snow water",
    shows:
      "How much water the snowpack holds. Squares are about 25 km across, so this is not a close-up snow map.",
    group: "science",
    provider: "NASA NSIDC, via GIBS",
    providerUrl: GIBS,
    satelliteIds: [],
    instrument: "AMSR2 microwave on GCOM-W1",
    productId: "AMSRU2_Snow_Water_Equivalent_Monthly",
    dataset: "AU_MoSno v1",
    resolution: "About 25 kilometres",
    update:
      "Monthly. A blank square is no snow, or a place the microwave could not read.",
    licence: GIBS_LICENCE,
    licenceUrl: "https://doi.org/10.5067/43NH9LHM9YRK",
    citation: "Cite AU_MoSno v1. DOI 10.5067/43NH9LHM9YRK.",
    citationUrl: "https://doi.org/10.5067/43NH9LHM9YRK",
    layerId: "swe",
    feedIds: [],
    overlayIds: [],
    menuIds: [],
  },
  {
    id: "aerosol",
    name: "Smoke & dust",
    shows:
      "Where dust and smoke thicken the whole column of air. Not a street-level air-quality reading.",
    group: "science",
    provider: "NASA MERRA-2, via GIBS",
    providerUrl: "https://gmao.gsfc.nasa.gov/reanalysis/MERRA-2/",
    satelliteIds: [],
    instrument: "MERRA-2 reanalysis, not one satellite camera.",
    productId:
      "MERRA2_Total_Aerosol_Optical_Thickness_550nm_Extinction_Monthly",
    dataset: "M2TMNXAER v5.12.4",
    resolution: "About half a degree",
    update: "Monthly, on a similar lag to the air-temperature reanalysis.",
    licence: GIBS_LICENCE,
    licenceUrl: "https://doi.org/10.5067/FH9A0MLJPC7N",
    citation: "Cite M2TMNXAER v5.12.4. DOI 10.5067/FH9A0MLJPC7N.",
    citationUrl: "https://doi.org/10.5067/FH9A0MLJPC7N",
    layerId: "aerosol",
    feedIds: [],
    overlayIds: [],
    menuIds: [],
  },
  {
    id: "landcover",
    name: "Land cover",
    shows: "What covers the land, from forest to city, in 17 classes.",
    group: "science",
    provider: "NASA, via GIBS",
    providerUrl: GIBS,
    satelliteIds: ["terra", "aqua"],
    instrument: "MODIS on Terra and Aqua together (the combined product)",
    productId: "MODIS_Combined_L3_IGBP_Land_Cover_Type_Annual",
    dataset: "MCD12Q1 v061",
    resolution: "500 metres",
    update: "Once a year. The newest year on file is 2024.",
    licence: GIBS_LICENCE,
    licenceUrl: "https://doi.org/10.5067/MODIS/MCD12Q1.061",
    citation: "Cite MCD12Q1 v061. DOI 10.5067/MODIS/MCD12Q1.061.",
    citationUrl: "https://doi.org/10.5067/MODIS/MCD12Q1.061",
    layerId: "landcover",
    feedIds: [],
    overlayIds: [],
    menuIds: [],
  },
  {
    id: "terrain",
    name: "Land shape",
    shows: "The shape of the land, shaded so mountains and basins stand out.",
    group: "science",
    provider: "NASA and Japan's METI, via GIBS",
    providerUrl: "https://asterweb.jpl.nasa.gov/gdem.asp",
    satelliteIds: ["terra"],
    instrument: "ASTER on Terra",
    productId: "ASTER_GDEM_Color_Shaded_Relief",
    dataset: "ASTGTM v003",
    resolution: "About 30 metres",
    update: "A finished model. The month slider does not change it.",
    licence: GIBS_LICENCE,
    licenceUrl: "https://doi.org/10.5067/ASTER/ASTGTM.003",
    citation: "Cite ASTER GDEM v003. DOI 10.5067/ASTER/ASTGTM.003.",
    citationUrl: "https://doi.org/10.5067/ASTER/ASTGTM.003",
    note: "The 3D hills you can tilt into use a different elevation file. See 3D ground.",
    layerId: "terrain",
    feedIds: [],
    overlayIds: [],
    menuIds: [],
  },
  {
    id: "nightlights",
    name: "Night lights",
    shows: "Where towns and cities glow after dark.",
    group: "science",
    provider: "NASA Earth Observatory, via GIBS",
    providerUrl: GIBS,
    satelliteIds: ["suomi-npp"],
    instrument: "VIIRS on Suomi NPP",
    productId: "VIIRS_Black_Marble",
    dataset: "VNP46A4 v2",
    resolution: "About 500 metres",
    update:
      "Two yearly pictures, 2012 and 2016. Later years are not on this map.",
    licence: GIBS_LICENCE,
    licenceUrl: "https://doi.org/10.5067/VIIRS/VNP46A4.002",
    citation: "Cite VNP46A4 v2. DOI 10.5067/VIIRS/VNP46A4.002.",
    citationUrl: "https://doi.org/10.5067/VIIRS/VNP46A4.002",
    note: "NASA's picture service lists 2012 and 2016 only. The years between them were never published.",
    layerId: "nightlights",
    feedIds: [],
    overlayIds: [],
    menuIds: [],
  },
  {
    id: "fires",
    name: "Active fires",
    shows: "Hot spots detected from space, worldwide.",
    group: "events",
    provider: "NASA GIBS, from NOAA VIIRS",
    providerUrl: GIBS,
    satelliteIds: ["noaa-20", "noaa-21"],
    instrument: "VIIRS on NOAA-20 and NOAA-21",
    productId:
      "VIIRS_NOAA20_Thermal_Anomalies_375m_All and VIIRS_NOAA21_Thermal_Anomalies_375m_All",
    dataset: "VIIRS thermal anomalies, day and night",
    resolution: "375 metres",
    update:
      "Once a day, including the current UTC day when it has been published.",
    licence: GIBS_LICENCE,
    licenceUrl: NASA_USE,
    citation:
      "Imagery from NASA GIBS. The detections are VIIRS thermal anomalies.",
    citationUrl: GIBS,
    note: "Suomi NPP's fire layer is not requested. Its published days stopped on 2 November 2026.",
    feedIds: ["fires-noaa20", "fires-noaa21"],
    overlayIds: ["fires"],
    menuIds: ["fires"],
  },
  {
    id: "perimeters",
    name: "US fire outlines",
    shows: "The mapped edge of wildfires in the United States.",
    group: "events",
    provider: "National Interagency Fire Center (NIFC WFIGS)",
    providerUrl: "https://data-nifc.opendata.arcgis.com/",
    satelliteIds: [],
    instrument: "Mapped by fire crews and agencies, not by one satellite.",
    productId: "WFIGS_Interagency_Perimeters_Current",
    dataset: "WFIGS current interagency perimeters",
    resolution: "A line around each fire, simplified for the globe.",
    update:
      "Several times a day while fires are being mapped. Quiet days can be normal.",
    licence: "Public domain (US government work)",
    licenceUrl: "https://data-nifc.opendata.arcgis.com/",
    citation: "NIFC WFIGS interagency fire perimeters.",
    citationUrl: "https://data-nifc.opendata.arcgis.com/",
    feedIds: ["wfigs"],
    overlayIds: [],
    menuIds: ["fires"],
  },
  {
    id: "quakes",
    name: "Earthquakes",
    shows: "Quakes of magnitude 4.5 and above, for about the past month.",
    group: "events",
    provider: "U.S. Geological Survey",
    providerUrl:
      "https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php",
    satelliteIds: [],
    instrument: "Seismometers on the ground, summarized by USGS.",
    productId: "4.5_month.geojson",
    dataset: "USGS GeoJSON summary feed",
    resolution: "A point at the reported epicenter.",
    update:
      "The list is rebuilt about every minute. The globe loads the past month.",
    licence: "Public domain (US government work)",
    licenceUrl: "https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php",
    citation:
      "USGS Earthquake Hazards Program. The feed has no DOI. Cite it with the date you retrieved the events.",
    citationUrl:
      "https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php",
    feedIds: ["usgs"],
    overlayIds: ["quakes"],
    menuIds: [],
  },
  {
    id: "volcanoes",
    name: "Volcanoes",
    shows:
      "Volcanoes from the Smithsonian record, including ones that have erupted in the past 12,000 years.",
    group: "events",
    provider: "Smithsonian Global Volcanism Program",
    providerUrl: "https://volcano.si.edu/",
    satelliteIds: [],
    instrument: "A curated database, not a live satellite feed.",
    productId: "Volcanoes of the World",
    dataset: "Volcanoes of the World v5.3.6",
    resolution: "A point at each volcano.",
    update:
      "The globe ships a copy retrieved 28 July 2026. The live database moves on.",
    licence: "Cite the database. See the DOI.",
    licenceUrl: "https://doi.org/10.5479/si.GVP.VOTW5-2025.5.3",
    citation:
      "Global Volcanism Program, Volcanoes of the World, v5.3.6. DOI 10.5479/si.GVP.VOTW5-2025.5.3.",
    citationUrl: "https://doi.org/10.5479/si.GVP.VOTW5-2025.5.3",
    feedIds: [],
    overlayIds: ["volcanoes"],
    menuIds: [],
  },
  {
    id: "plates",
    name: "Tectonic plates",
    shows: "The boundaries between tectonic plates.",
    group: "events",
    provider: "Peter Bird, 2003, drawn from a community digitization",
    providerUrl: "https://doi.org/10.1029/2001GC000252",
    satelliteIds: [],
    instrument: "A published model, not a live feed.",
    productId: "Bird 2003 plate boundaries",
    dataset: "An updated digital model of plate boundaries",
    resolution: "Lines, not a grid.",
    update:
      "Static. The paper is from 2003. The lines we draw come from the fraxen/tectonicplates digitization.",
    licence: "Cite the paper. The digitization is a community file.",
    licenceUrl: "https://github.com/fraxen/tectonicplates",
    citation:
      "Bird, P. (2003), An updated digital model of plate boundaries, Geochemistry, Geophysics, Geosystems 4(3). DOI 10.1029/2001GC000252.",
    citationUrl: "https://doi.org/10.1029/2001GC000252",
    feedIds: [],
    overlayIds: ["plates"],
    menuIds: [],
  },
  {
    id: "cyclones",
    name: "Tropical cyclones",
    shows: "Storm tracks and the forecast cone while a storm is active.",
    group: "events",
    provider:
      "NOAA National Hurricane Center, drawn from an Esri map of that data",
    providerUrl: "https://www.nhc.noaa.gov/",
    satelliteIds: [],
    instrument:
      "NHC forecasts. The browser cannot read the hurricane center's own file, so the globe uses their public map and a snapshot saved on this site.",
    productId: "Active_Hurricanes_v1",
    dataset: "NHC active hurricanes, via the Esri feature service",
    resolution: "A track and a cone, not a photo.",
    update:
      "Every few hours while a storm is active. No storms is a normal answer. The file saved on this site refreshes about hourly.",
    licence: "Public domain (US government work)",
    licenceUrl: "https://www.nhc.noaa.gov/",
    citation: "NOAA National Hurricane Center.",
    citationUrl: "https://www.nhc.noaa.gov/",
    feedIds: ["cyclones-noaa", "snapshot-cyclones"],
    overlayIds: ["cyclones"],
    menuIds: ["cyclones"],
  },
  {
    id: "satellites",
    name: "Satellites and the space station",
    shows:
      "Where satellites are right now: the station, weather and imaging satellites, GPS, Starlink, and bright objects.",
    group: "events",
    provider: "CelesTrak",
    providerUrl: "https://celestrak.org/",
    satelliteIds: ["iss"],
    instrument: "Orbital elements (two-line sets), not a camera.",
    productId:
      "CelesTrak GP groups: stations, weather, resource, gps-ops, starlink, visual",
    dataset: "CelesTrak GP data",
    resolution: "A point per satellite.",
    update:
      "The lists change a few times a day. This app asks for a group at most once every two hours, which is what CelesTrak requests.",
    licence: "Open, with attribution to CelesTrak.",
    licenceUrl: "https://celestrak.org/",
    citation: "CelesTrak orbital elements.",
    citationUrl: "https://celestrak.org/",
    feedIds: ["celestrak"],
    overlayIds: SATELLITE_GROUPS.map((group) => satelliteOverlayId(group.id)),
    menuIds: [],
  },
  {
    id: "wind",
    name: "Weather now",
    shows: "Animated wind, coloured by speed.",
    group: "weather",
    provider: "Open-Meteo",
    providerUrl: "https://open-meteo.com/",
    satelliteIds: [],
    instrument: "A forecast grid, not a single satellite.",
    productId: "Open-Meteo forecast, 10 m wind",
    dataset:
      "Nightly wind file on this site, then a live Open-Meteo request if that file is missing",
    resolution: "About 4 degrees in the saved grid.",
    update:
      "The saved file is rebuilt about once a night. Open-Meteo's own forecast updates about every 15 minutes.",
    licence: "CC BY 4.0",
    licenceUrl: "https://creativecommons.org/licenses/by/4.0/",
    citation: "Weather data by Open-Meteo, CC BY 4.0.",
    citationUrl: "https://open-meteo.com/",
    feedIds: ["snapshot-wind"],
    overlayIds: [],
    menuIds: ["weather"],
  },
  {
    id: "radar",
    name: "Rain radar",
    shows: "Where rain is falling, as a short loop, inside Weather now.",
    group: "weather",
    provider: "RainViewer",
    providerUrl: "https://www.rainviewer.com/",
    satelliteIds: [],
    instrument: "Ground radar mosaics assembled by RainViewer.",
    productId: "RainViewer weather maps",
    dataset: "public/weather-maps.json",
    resolution: "Tiles stop at zoom level 7.",
    update:
      "About every 10 minutes, covering the past two hours and a short forecast.",
    licence: "RainViewer terms. Attribution required.",
    licenceUrl: "https://www.rainviewer.com/",
    citation: "Radar from RainViewer.",
    citationUrl: "https://www.rainviewer.com/",
    feedIds: ["rainviewer"],
    overlayIds: [],
    menuIds: ["weather"],
  },
  {
    id: "near-here",
    name: "Near here weather",
    shows: "The temperature, the sky, and the local time at a place you pick.",
    group: "weather",
    provider: "Open-Meteo",
    providerUrl: "https://open-meteo.com/",
    satelliteIds: [],
    instrument: "A forecast for one point.",
    productId: "Open-Meteo forecast, temperature_2m and weather_code",
    dataset: "Open-Meteo current weather",
    resolution: "One point, not a map.",
    update:
      "When you open a place. The service itself updates about every 15 minutes.",
    licence: "CC BY 4.0",
    licenceUrl: "https://creativecommons.org/licenses/by/4.0/",
    citation: "Weather data by Open-Meteo, CC BY 4.0.",
    citationUrl: "https://open-meteo.com/",
    feedIds: ["open-meteo"],
    overlayIds: [],
    menuIds: [],
  },
  {
    id: "elevation",
    name: "3D ground",
    shows: "Hills and valleys when you tilt the globe close to the ground.",
    group: "places",
    provider: "AWS Terrain Tiles (originally Mapzen)",
    providerUrl: "https://registry.opendata.aws/terrain-tiles/",
    satelliteIds: [],
    instrument: "A stored elevation picture, not a live satellite.",
    productId: "Terrarium tiles",
    dataset: "elevation-tiles-prod",
    resolution:
      "Finer as you zoom in. The source mix includes several elevation models.",
    update: "Static. An old file date is normal.",
    licence: "Public domain. Attribution appreciated.",
    licenceUrl:
      "https://github.com/tilezen/joerd/blob/master/docs/attribution.md",
    citation: "Mapzen and AWS Open Data terrain tiles.",
    citationUrl: "https://registry.opendata.aws/terrain-tiles/",
    note: "This is not the Land shape map. That one is the ASTER picture.",
    feedIds: ["terrain"],
    overlayIds: [],
    menuIds: [],
  },
  {
    id: "buildings",
    name: "3D buildings",
    shows:
      "Building blocks when you zoom into a city, plus street lights after dark.",
    group: "places",
    provider: "Overture Maps Foundation",
    providerUrl: "https://overturemaps.org/",
    satelliteIds: [],
    instrument: "Mapped footprints, not a satellite.",
    productId: "Overture buildings PMTiles",
    dataset: "Overture buildings theme",
    resolution: "City zoom (about tile zoom 14).",
    update:
      "A monthly release. If that file does not answer, the same view uses OpenFreeMap.",
    licence:
      "ODbL for OpenStreetMap and Microsoft footprints. CC BY 4.0 for Esri Community Maps, Google Open Buildings, and some regional sets.",
    licenceUrl: "https://docs.overturemaps.org/attribution/",
    citation:
      "© OpenStreetMap contributors, Overture Maps Foundation. Also Esri Community Maps, Microsoft, and Google Open Buildings.",
    citationUrl: "https://docs.overturemaps.org/attribution/",
    feedIds: [],
    overlayIds: [],
    menuIds: [],
  },
  {
    id: "labels",
    name: "City labels",
    shows:
      "Neighbourhoods, major roads, parks, and water names when you are zoomed in.",
    group: "places",
    provider: "OpenStreetMap, served by OpenFreeMap",
    providerUrl: "https://openfreemap.org/",
    satelliteIds: [],
    instrument: "Mapped names, not a satellite.",
    productId: "OpenFreeMap planet vector tiles",
    dataset: "OpenStreetMap place and road names",
    resolution: "Labels appear at city zoom.",
    update: "Follows OpenStreetMap.",
    licence: "ODbL for the data. BSD for the tiles.",
    licenceUrl: "https://www.openstreetmap.org/copyright",
    citation: "© OpenStreetMap contributors. Tiles © OpenFreeMap.",
    citationUrl: "https://www.openstreetmap.org/copyright",
    feedIds: [],
    overlayIds: [],
    menuIds: [],
  },
  {
    id: "borders",
    name: "Borders",
    shows: "Country borders, and state or province lines as you zoom in.",
    group: "places",
    provider: "Natural Earth, plus US Census counties up close",
    providerUrl: "https://www.naturalearthdata.com/",
    satelliteIds: [],
    instrument: "A public-domain map, not a satellite.",
    productId: "ne_110m_admin_0_countries and ne_10m_admin_1_states_provinces",
    dataset: "Natural Earth vector",
    resolution: "A simplified world map. Fine for a globe, not a survey.",
    update:
      "A copy bundled with the app. The Natural Earth version was not pinned, so no edition number is claimed.",
    licence: "Public domain",
    licenceUrl: "https://www.naturalearthdata.com/about/terms-of-use/",
    citation: "Made with Natural Earth.",
    citationUrl: "https://www.naturalearthdata.com/",
    feedIds: [],
    overlayIds: ["borders"],
    menuIds: [],
  },
  {
    id: "coastlines",
    name: "Coastlines",
    shows: "The line where land meets sea, drawn with the borders layer.",
    group: "places",
    provider: "Natural Earth",
    providerUrl: "https://www.naturalearthdata.com/",
    satelliteIds: [],
    instrument: "The same Natural Earth country shapes as the borders.",
    productId: "ne_110m_admin_0_countries",
    dataset: "Natural Earth vector",
    resolution:
      "Simplified. Small islands and inlets are dropped at globe scale.",
    update: "Bundled with the app. It does not change with the day.",
    licence: "Public domain",
    licenceUrl: "https://www.naturalearthdata.com/about/terms-of-use/",
    citation: "Made with Natural Earth.",
    citationUrl: "https://www.naturalearthdata.com/",
    feedIds: [],
    overlayIds: ["borders"],
    menuIds: [],
  },
  {
    id: "counties",
    name: "US counties",
    shows:
      "County lines in the United States when you zoom in with borders on.",
    group: "places",
    provider: "U.S. Census Bureau, via the us-atlas redistribution",
    providerUrl:
      "https://www.census.gov/geographies/mapping-files/time-series/geo/carto-boundary-file.html",
    satelliteIds: [],
    instrument: "Cartographic boundary files.",
    productId: "2017 cartographic counties, us-atlas 3.0.1 counties-10m",
    dataset: "Census cartographic boundary files, 2017 edition",
    resolution:
      "A simplified county map (10 metre topology in the source file's name, not a 10 metre survey).",
    update: "The 2017 edition. It does not track county changes after that.",
    licence: "Public domain (US government work)",
    licenceUrl:
      "https://www.census.gov/geographies/mapping-files/time-series/geo/carto-boundary-file.html",
    citation:
      "U.S. Census Bureau cartographic county boundaries, 2017 edition, redistributed by us-atlas 3.0.1.",
    citationUrl:
      "https://cdn.jsdelivr.net/npm/us-atlas@3.0.1/counties-10m.json",
    feedIds: [],
    overlayIds: ["borders"],
    menuIds: [],
  },
  {
    id: "cities",
    name: "Cities",
    shows: "Major cities as dots you can point at.",
    group: "places",
    provider: "Natural Earth",
    providerUrl: "https://www.naturalearthdata.com/",
    satelliteIds: [],
    instrument: "A public-domain places list.",
    productId: "ne_110m_populated_places_simple",
    dataset: "Natural Earth populated places",
    resolution:
      "A point for each listed city. Small towns are not in this list.",
    update: "Bundled with the app.",
    licence: "Public domain",
    licenceUrl: "https://www.naturalearthdata.com/about/terms-of-use/",
    citation: "Made with Natural Earth.",
    citationUrl: "https://www.naturalearthdata.com/",
    feedIds: [],
    overlayIds: ["cities"],
    menuIds: [],
  },
  {
    id: "timezones",
    name: "Time zones",
    shows: "The UTC offset of each region.",
    group: "places",
    provider: "Natural Earth",
    providerUrl: "https://www.naturalearthdata.com/",
    satelliteIds: [],
    instrument: "A time-zone map, not a clock from a satellite.",
    productId: "ne_10m_time_zones",
    dataset: "Natural Earth time zones",
    resolution: "Regional polygons.",
    update:
      "Bundled with the app. It will not show a zone change made after the copy was taken.",
    licence: "Public domain",
    licenceUrl: "https://www.naturalearthdata.com/about/terms-of-use/",
    citation: "Made with Natural Earth.",
    citationUrl: "https://www.naturalearthdata.com/",
    feedIds: [],
    overlayIds: ["timezones"],
    menuIds: [],
  },
  {
    id: "currents",
    name: "Ocean currents",
    shows: "Major warm and cool flows on the sea.",
    group: "places",
    provider: "Schematic paths drawn for this globe",
    providerUrl: "https://oceanservice.noaa.gov/education/tutorial_currents/",
    satelliteIds: [],
    instrument: "A teaching map of named currents, not a live speed chart.",
    productId: "Major ocean current paths",
    dataset: "Named warm and cool ocean currents",
    resolution: "Lines that follow each current's usual path.",
    update:
      "Bundled with the app. The lines show the usual path, not today's speed.",
    licence: "Public domain teaching summary, with NOAA as a reference.",
    licenceUrl: "https://oceanservice.noaa.gov/education/tutorial_currents/",
    citation:
      "NOAA Ocean Service, ocean currents tutorial. Paths on this globe are a simplified drawing.",
    citationUrl: "https://oceanservice.noaa.gov/education/tutorial_currents/",
    feedIds: [],
    overlayIds: ["currents"],
    menuIds: [],
  },
  {
    id: "search",
    name: "Place search",
    shows:
      "Finding a city, a park, or a region by name, and drawing its outline.",
    group: "places",
    provider: "OpenStreetMap Nominatim, with Photon as a backup",
    providerUrl: "https://nominatim.openstreetmap.org/",
    satelliteIds: [],
    instrument: "A search index of OpenStreetMap.",
    productId: "Nominatim search and lookup",
    dataset: "OpenStreetMap, via Nominatim and Photon",
    resolution: "The outline OpenStreetMap has for that place.",
    update:
      "Live. The app sends at most one request a second, which is Nominatim's rule.",
    licence: "ODbL. © OpenStreetMap contributors.",
    licenceUrl: "https://www.openstreetmap.org/copyright",
    citation:
      "© OpenStreetMap contributors, via Nominatim. Backup search: Photon (Komoot), also OpenStreetMap.",
    citationUrl: "https://operations.osmfoundation.org/policies/nominatim/",
    note: "Photon is https://photon.komoot.io/. It is only used when the main search needs a second try.",
    feedIds: ["nominatim"],
    overlayIds: [],
    menuIds: [],
  },
];

/**
 * Surfaces the app draws that are not a downloaded dataset.
 * The unit test requires every overlay id to be either an entry or one of these.
 */
export const NON_DATA_SURFACES: readonly { id: string; why: string }[] = [
  {
    id: "atmosphere",
    why: "A glow drawn by the app. It is not a measurement.",
  },
  {
    id: "graticule",
    why: "A latitude and longitude grid drawn by the app.",
  },
  {
    id: "you-are-here",
    why: "Your device's location. Nothing is downloaded.",
  },
  {
    id: "hd",
    why: "The same science maps, cut into tiles as you zoom in.",
  },
];

export const OTHER_SOURCES: readonly OtherSource[] = [
  {
    id: "gibs",
    name: "NASA GIBS",
    org: "NASA",
    url: GIBS,
    licence: "Public domain",
    summary:
      "The picture service. Monthly maps, the daily colour photo, and the fire detections are streamed from here.",
  },
  {
    id: "usgs",
    name: "USGS",
    org: "U.S. Geological Survey",
    url: "https://earthquake.usgs.gov/",
    licence: "Public domain",
    summary: "The earthquake list.",
  },
  {
    id: "nhc",
    name: "National Hurricane Center",
    org: "NOAA",
    url: "https://www.nhc.noaa.gov/",
    licence: "Public domain",
    summary: "Storm tracks and forecast cones.",
  },
  {
    id: "nifc",
    name: "NIFC",
    org: "National Interagency Fire Center",
    url: "https://data-nifc.opendata.arcgis.com/",
    licence: "Public domain",
    summary: "Outlines of wildfires in the United States.",
  },
  {
    id: "open-meteo",
    name: "Open-Meteo",
    org: "Open-Meteo",
    url: "https://open-meteo.com/",
    licence: "CC BY 4.0",
    licenceUrl: "https://creativecommons.org/licenses/by/4.0/",
    summary: "Wind, and the temperature and sky in Near here.",
  },
  {
    id: "rainviewer",
    name: "RainViewer",
    org: "RainViewer",
    url: "https://www.rainviewer.com/",
    licence: "Attribution required",
    summary: "The rain-radar loop inside Weather now.",
  },
  {
    id: "celestrak",
    name: "CelesTrak",
    org: "CelesTrak",
    url: "https://celestrak.org/",
    licence: "Open, with attribution",
    summary: "Where the station and other satellites are.",
  },
  {
    id: "osm",
    name: "OpenStreetMap",
    org: "OpenStreetMap contributors",
    url: "https://www.openstreetmap.org/copyright",
    licence: "ODbL",
    summary: "Place search and city labels.",
  },
  {
    id: "overture",
    name: "Overture Maps",
    org: "Overture Maps Foundation",
    url: "https://docs.overturemaps.org/attribution/",
    licence: "ODbL, plus CC BY 4.0 for some footprints",
    summary: "Building shapes and heights in a city.",
  },
  {
    id: "natural-earth",
    name: "Natural Earth",
    org: "NACIS",
    url: "https://www.naturalearthdata.com/",
    licence: "Public domain",
    summary: "Coastlines, borders, cities, and time zones.",
  },
  {
    id: "census",
    name: "US Census Bureau",
    org: "U.S. Census Bureau",
    url: "https://www.census.gov/geographies/mapping-files/time-series/geo/carto-boundary-file.html",
    licence: "Public domain",
    summary: "County lines in the United States.",
  },
  {
    id: "esri",
    name: "Esri",
    org: "Esri",
    url: "https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9",
    licence: "Esri terms, attribution required",
    summary: "The satellite picture under the science colours.",
  },
  {
    id: "aws-terrain",
    name: "AWS terrain tiles",
    org: "Mapzen and AWS Open Data",
    url: "https://registry.opendata.aws/terrain-tiles/",
    licence: "Public domain",
    summary: "Heights for the 3D ground.",
  },
  {
    id: "gvp",
    name: "Smithsonian volcanoes",
    org: "Global Volcanism Program",
    url: "https://volcano.si.edu/",
    licence: "Cite the database",
    summary: "The volcano points.",
  },
  {
    id: "merra",
    name: "MERRA-2",
    org: "NASA Global Modeling and Assimilation Office",
    url: "https://gmao.gsfc.nasa.gov/reanalysis/MERRA-2/",
    licence: "Public domain",
    summary:
      "Air temperature and the smoke-and-dust map. A reanalysis, not one satellite.",
  },
  {
    id: "gldas",
    name: "GLDAS",
    org: "NASA Goddard",
    url: "https://ldas.gsfc.nasa.gov/gldas",
    licence: "Public domain",
    summary: "Soil moisture. A land model, not one satellite.",
  },
];

export function entryById(id: string): SourceEntry | undefined {
  return DATA_ENTRIES.find((entry) => entry.id === id);
}

export function satelliteById(id: string): SatelliteFact | undefined {
  return SATELLITES.find((satellite) => satellite.id === id);
}

export function entryForLayer(layerId: string): SourceEntry | undefined {
  return DATA_ENTRIES.find((entry) => entry.layerId === layerId);
}
