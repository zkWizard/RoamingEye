# Data Sources

RoamingEye uses **only open, freely-redistributable data**. This document
catalogues every source, its scientific characteristics, and how it's accessed,
so observations made in the tool are reproducible and citable.

## Imagery — NASA GIBS

The monthly science layers, the study patch, and Today's Earth come from
**NASA's Global Imagery Browse Services (GIBS)** via its WMS endpoint
(`https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi`). GIBS imagery
is in the **public domain**, and the service is CORS-open, so it streams
straight into the browser with no backend or API key. The photographic
base map under those layers is Esri World Imagery, not a GIBS mosaic.
Terrain height and city lights are separate sources, listed under
[Base map, terrain, and night lights](#base-map-terrain-and-night-lights).

| Layer (GIBS identifier)                         | Instrument             | Variable          | Native res. | Temporal                    | Notes                                                                                                                                |
| ----------------------------------------------- | ---------------------- | ----------------- | ----------- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `MODIS_Terra_L3_NDVI_Monthly`                   | MODIS / Terra          | Vegetation (NDVI) | 1 km        | Monthly, 2000→              | Cloud-free monthly composite; the workhorse phenology signal.                                                                        |
| `MODIS_Terra_L3_EVI_Monthly`                    | MODIS / Terra          | Vegetation (EVI)  | 1 km        | Monthly, 2000→              | Enhanced index; less saturated over dense canopy.                                                                                    |
| `MODIS_Terra_L3_Land_Surface_Temp_Monthly_Day`  | MODIS / Terra          | Land surface temp | 1 km        | Monthly, 2000→              | Daytime LST.                                                                                                                         |
| `MERRA2_2m_Air_Temperature_Monthly`             | MERRA-2 reanalysis     | 2 m air temp      | ~50 km      | Monthly, 1980→              | Near-surface air temperature.                                                                                                        |
| `MODIS_Aqua_L3_SST_Thermal_9km_Day_Monthly`     | MODIS / Aqua           | Sea surface temp  | 9 km        | Monthly, 2002→              | Ocean thermal SST.                                                                                                                   |
| `IMERG_Precipitation_Rate`                      | GPM IMERG              | Rain and snow     | ~10 km      | Daily, 2000→                | Daily precipitation rate. Recent weeks step day by day.                                                                              |
| `GLDAS_Underground_Soil_Moisture_Monthly`       | GLDAS land model       | Soil moisture     | ~25 km      | Monthly, 2000→              | Surface 0–10 cm column, not root zone.                                                                                               |
| `OPERA_L3_Dynamic_Surface_Water_Extent-HLS`     | HLS Landsat/Sentinel-2 | Surface water     | 30 m        | Daily, 2016→                | One day near mid-month. Snow and ice stay painted. Cloud is keyed out.                                                               |
| `MODIS_Terra_L3_Snow_Cover_Monthly_Average_Pct` | MODIS / Terra          | Snow cover %      | 2 km        | Monthly, 2000→              | Average snow-covered fraction.                                                                                                       |
| `AMSRU2_Snow_Water_Equivalent_Monthly`          | AMSR2 / GCOM-W1        | Snow water eq.    | 25 km       | Monthly, 2012-08 to 2025-08 | Microwave SWE in mm. 0 mm is no snow or no retrieval. AU_MoSno v1, DOI [10.5067/43NH9LHM9YRK](https://doi.org/10.5067/43NH9LHM9YRK). |
| `MERRA2_..._Aerosol_Optical_Thickness_550nm...` | MERRA-2 reanalysis     | Aerosols (AOD)    | ~50 km      | Monthly, 1980→              | Whole-column optical thickness; dust and smoke, not surface air.                                                                     |
| `MODIS_Combined_L3_IGBP_Land_Cover_Type_Annual` | MODIS / combined       | Land cover (IGBP) | 500 m       | Annual, 2001→               | MCD12Q1 classification, 17 IGBP classes; timeline steps by year.                                                                     |
| `VIIRS_Black_Marble`                            | VIIRS / Suomi NPP      | Night lights      | 500 m       | 2012 and 2016               | NASA Earth Observatory mosaic. 2013, 2014, and 2015 were not published.                                                              |
| `HLS_S30_Nadir_BRDF_Adjusted_Reflectance`       | Sentinel-2 (HLS)       | True colour       | ~30 m       | Per-scene, 2015→            | High-res; per-orbit, so coverage is date-specific.                                                                                   |
| `HLS_L30_Nadir_BRDF_Adjusted_Reflectance`       | Landsat 8/9 (HLS)      | True colour       | ~30 m       | Per-scene, 2013→            | High-res fallback for the study patch.                                                                                               |
| `ASTER_GDEM_Color_Shaded_Relief`                | ASTER GDEM             | Terrain relief    | ~30 m       | Static                      | Color shaded relief; no time dimension.                                                                                              |

### How the layers are used

- **Timeline.** The monthly MODIS vegetation and snow composites (NDVI,
  EVI, and snow cover) are cloud-free, which is what makes a multi-year
  scrub readable. Native 1 km caps the achievable sharpness of that science
  layer. The photograph underneath is the Esri base map. A product can skip
  a month of its own record. GIBS advertises those holes as disjoint time
  ranges, and RoamingEye lists them as `unpublished` on `LayerConfig` in
  `src/lib/timeline.ts` so the timeline intentionally omits them rather than
  offering a 404 as data. Current pins skip April 2025 on NDVI and EVI, six
  snow-cover months, and five daytime sea-surface-temperature months. The
  2 m air temperature record is contiguous, so that layer has no
  `unpublished` list. Snow water equivalent starts in August 2012 and is
  pinned to August 2025, the newest month with WMTS tiles and a CMR
  granule on 26 December 2026. GIBS still advertises September 2025, but
  that month is unpublished here because the tile request fails and the
  WMS picture is empty. The colormap is
  `AMSR_Snow_Water_Equivalent` in millimetres, with 120 mm to 240 mm
  sharing the top colour.
- **Rain and snow.** The Water rain layer is the daily GPM IMERG
  precipitation rate (`IMERG_Precipitation_Rate`), not a monthly total.
  Recent weeks step one published day at a time. Older dates show the
  first day of that month. Checked on 26 December 2026, DescribeDomains
  ended at 25 December 2026, and that day's tile answered HTTP 200. The
  next calendar day answered 404. If the newest named day is missing, the
  timeline walks back to the latest published day. GIBS also skipped
  23 to 29 October 2025, 3 February 2026, 10 to 11 February 2026, and
  25 to 26 May 2026. Those dates answer 404 with no CORS header, so the
  scrubber leaves them out. Cite GPM IMERG Final Half Hourly v07,
  DOI 10.5067/GPM/IMERG/3B-HH/07.
- **Surface water.** The Water surface-water layer is the daily OPERA
  Dynamic Surface Water Extent classification from HLS
  (`OPERA_L3_Dynamic_Surface_Water_Extent-HLS`), 30 m, PNG, tile matrix
  `31.25m` through level 11. It is a single-day class map, not a monthly
  water mask. Each offered month asks for the 15th when that day has a
  usable map. January 2024, March 2024, and April 2024 fall back to
  14 January, 10 March, and 16 April, because the 15th of those months is
  empty or nearly empty. Checked on 26 December 2026, GetCapabilities and
  DescribeDomains advertised 2016-01-07 through 2024-06-02 and 2024-06-04
  through 2026-12-24. Capabilities still list June 2021 through December
  2022, but every day in that span paints only a few leftover pixels, so
  the timeline omits those months. Dry land is keyed out on the globe so
  the satellite photo shows through the orbital strips. Cloud is keyed out
  with dry land so grey boxes do not cover the photo. Each day's pass only
  scans some strips, so not every lake appears on every date. Cite
  OPERA_L3_DSWX-HLS_V1 v1.0,
  DOI 10.5067/OPDSW-PL3V1.
- **High-resolution study patch** — HLS (Harmonized Landsat-Sentinel), ~30 m. HLS
  is per-scene daily imagery, so a given day may be cloudy or off-swath.
  RoamingEye probes ~10 candidate acquisition dates per month, scores each
  thumbnail for usable coverage (rejecting no-data and saturated cloud), and
  drapes the **clearest** pass — preferring Sentinel-2, falling back to Landsat.

### Why not photographic true colour over the whole globe, across years?

There is **no open, cloud-free, monthly true-colour global composite spanning
multiple years.** Daily true-colour mosaics (e.g. MODIS Corrected Reflectance)
are cloudy and riddled with orbital-swath gaps. Vegetation and snow indices are
the standard, purpose-built way to observe seasonal and multi-year change at
global scale — which is why they drive the timeline.

## Today's Earth: one day of true colour

The Today's Earth toggle drapes a single recent day of photographic true
colour on the globe. It is separate from the monthly timeline. The timeline
stays on the cloud-free monthly composites above, because a daily mosaic is
one weather day, not a record you can scrub across years.

The day is yesterday in UTC. That day's orbits have finished; the calendar
day still in progress has not. The label reads in plain words, for example
"Satellite view from Nov 30". If yesterday has not been published, the app
tries each older day up to three further days. If none of those days can be
read, the globe keeps the usual monthly imagery and the label says the
satellite view is unavailable. A tile that never arrives is left undrawn,
so the monthly map shows through that gap.

The JPEG has no alpha. Ground the satellite did not image is black. In a
northern winter that is a wide cap, about everywhere north of 57°N on the
1 December 2026 NOAA-20 mosaic, because the sun stays too low for a
true-colour photo. Narrow swath gaps are black the same way. Those pixels
are drawn see-through, so the usual monthly map shows through them. The
three days before that one carry the same cap and fill about 1% of it, so
the app does not download extra days to chase a photo that is not there.
When a tile still has unimaged ground, the date label adds "Some areas
not imaged".

Imagery is NASA GIBS WMTS, keyless and CORS-open, in the public domain.
No API key.

The first request is `VIIRS_NOAA20_CorrectedReflectance_TrueColor` (VIIRS
on NOAA-20, corrected reflectance, true colour). It is served as JPEG on
the `250m` geographic tile matrix, levels 0 through 8. Checked against the
EPSG:4326 GetCapabilities document on 2 December 2026, that layer's time
range runs through the current day. Suomi NPP's
`VIIRS_SNPP_CorrectedReflectance_TrueColor` stops at 2 November 2026 in the
same document, so it is not used for the latest complete day.

When the NOAA-20 day is missing, the fallback is
`MODIS_Terra_CorrectedReflectance_TrueColor` (MODIS on Terra, the same
250 m matrix and JPEG format). Checked against the same GetCapabilities
document on 25 December 2026, NOAA-20 true colour still runs through the
current day, and the MODIS Terra true colour fallback ends on
2 December 2026. A Terra tile after that date answers HTTP 404.

Cite NASA GIBS. The footer names NASA GIBS for imagery, including this
daily true-colour view.

### GIBS colormaps and the boot probe

The place probe does not invent a colour scale. It reads the colormap
document GIBS renders with,
`https://gibs.earthdata.nasa.gov/colormaps/v1.3/<doc>.xml`
(`colormapUrl` in `src/lib/colormap.ts`). A weekly contract test compares
those documents with the pinned scales.

At boot, `src/lib/freshness.ts` asks GIBS WMTS **DescribeDomains** (one
small XML request per product family: MOD13A3, MOD11C3, MOD10CM, AU_MoSno,
MERRA-2 air temperature, MERRA-2 aerosol, GPM IMERG rain, GLDAS soil moisture,
and MODIS Aqua SST) so the timeline can move forward when a new month
or rain day is published. A failed probe stays on that family's compiled
latest. It does not guess from another product.

## Base map, terrain, and night lights

The globe the visitor sees before a science layer is draped is not a GIBS
mosaic.

**Esri World Imagery** is the photographic base
(`src/scene/TerrainGlobe.ts`). The tile template is
`https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}`.
It is keyless. Esri publishes zooms 0 through 19. Credit Esri, Maxar,
Earthstar Geographics, and the GIS User Community. The licence is Esri's,
and attribution is required.

**AWS Open Data Terrarium** supplies the terrain height in the same file.
The template is
`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png`
(zoom 0 through 15). The encoding is Terrarium, originally Mapzen, hosted
as AWS Open Data. No API key.

**GIBS Black Marble** is the city-lights image on the night side
(`src/scene/nightLights.ts`). One WMS GetMap of
`VIIRS_Black_Marble` at `TIME=2016-01-01`, a 1024 by 512 JPEG. Public
domain, keyless. If it fails to load, the terminator still draws without
the cities.

The same GIBS layer is also a picker map, **Night lights**. The timeline
offers 2012 and 2016 only. DescribeDomains on 26 December 2026 listed
`2012-01-01/2012-01-01/P1Y` and `2016-01-01/2016-01-01/P1Y`. A 2013 tile
answers HTTP 404. The tiles are PNG on the `500m` matrix, levels 0 to 7.
Worldview describes the picture as a NASA Earth Observatory composite of
Suomi NPP VIIRS, showing human lights and leaving out aurora and moonlight.
GIBS layer metadata names that mosaic and does not list a CMR concept.
The yearly science product behind Black Marble night lights is VNP46A4
version 2, DOI
[10.5067/VIIRS/VNP46A4.002](https://doi.org/10.5067/VIIRS/VNP46A4.002).
The legend is dark to bright. It does not claim radiance units.

## Vector data — Natural Earth

[Natural Earth](https://www.naturalearthdata.com/) (public domain), slimmed
into `public/data/` by `scripts/prepare-data.mjs`:

- `ne_110m_admin_0_countries` → national borders and coastlines drawn on top of science layers, the large country names on those layers, and the hover country lookup. The five ocean names on a wide view are a short list in the app, not a separate download.
- `ne_110m_populated_places_simple` → cities overlay.
- `ne_10m_admin_1_states_provinces` → state and province lines drawn on science
  layers, and the hover province/state lookup ("Ontario, Canada"). The hover
  file (`admin1.geojson`) is snapped to a 0.05° (~5 km) grid and is
  lookup-only; within ~5 km of a boundary the hover may name the neighbouring
  region. The drawn lines (`admin1-lines.json` when a country fills the view,
  `admin1-detail.json` up close) are simplified from the real boundaries of
  that theme. They keep only the border shared by two provinces of one
  country, so a coastline or a national border is not drawn a second time.

## US counties: Census Bureau via us-atlas

Close views of the borders overlay draw US county lines from the Census
Bureau's 2017 cartographic county boundaries. The geometry is the
unprojected `counties-10m.json` topology in **us-atlas 3.0.1**, fetched by
`scripts/prepare-data.mjs` from
`https://cdn.jsdelivr.net/npm/us-atlas@3.0.1/counties-10m.json` and written
to `public/data/us-counties.json`. The provenance constants live in
`src/lib/censusCountiesSource.ts`. No API key. The browser reads the
prepared file, not the Census site.

## Geocoding — OpenStreetMap Nominatim

Place search uses [OpenStreetMap Nominatim](https://nominatim.org/) (data ©
OpenStreetMap contributors, **ODbL**). It returns coordinates **and the actual
administrative boundary polygon**, which is highlighted on the globe.

> The public Nominatim endpoint is rate-limited (~1 request/second) and is meant
> for light use. A production deployment should self-host Nominatim or use a
> commercial geocoding provider, and must display OpenStreetMap attribution.

## 3D buildings: Overture Maps, with OpenFreeMap as the fallback

Close tilted views extrude building footprints from the
[Overture Maps](https://overturemaps.org/) buildings theme, a public PMTiles
file (`https://tiles.overturemaps.org/{release}/buildings.pmtiles`). The
current release name comes from the catalogue at
`https://stac.overturemaps.org/catalog.json`. The file is keyless and
CORS-open, and the browser reads only the tiles it needs. The theme is mostly
OpenStreetMap footprints, plus Microsoft, Esri Community Maps, Google Open
Buildings, and a few regional sets. Heights come from `height` or
`num_floors`. A low simple block grows a hip roof. Taller blocks keep a flat
top with a darker roof shade, still tinted from the satellite photo.

If that archive does not answer, the same square falls back to
[OpenFreeMap](https://openfreemap.org/) vector tiles
(`https://tiles.openfreemap.org/planet/latest/{z}/{x}/{y}.pbf`). Those tiles
also supply road centerlines. Street lights stay off, so the photo under the
buildings keeps its colour. NASA Black Marble is the globe's night-lights
image, but one pixel of it covers tens of kilometres, so it is not stretched
over a single street.

The buildings theme is **ODbL** for OpenStreetMap and Microsoft footprints.
Esri Community Maps, Google Open Buildings, and some regional sets are
**CC BY 4.0**. The footer credits OpenStreetMap, Overture Maps, and
OpenFreeMap. The full list is on the
[Overture attribution page](https://docs.overturemaps.org/attribution/).
No API key is used. Window grids, the brick, concrete, and glass wall tones,
and the warm windows after sunset are drawn in the shader from the footprint.
No facade image is downloaded.

The same tiles supply the city-zoom labels: neighbourhoods, major roads,
parks, rivers, lakes, and bays. Those names are OpenStreetMap data in the
OpenMapTiles `place`, `transportation_name`, `poi`, `water_name`, and
`waterway` layers. No extra key and no extra provider.

## Resolution ceiling (open data)

| Tier                          | Best open source                     | Resolution |
| ----------------------------- | ------------------------------------ | ---------- |
| Multi-decade monthly seasonal | MODIS composites                     | 1–2 km     |
| Recent high-res true colour   | HLS (Sentinel-2 / Landsat)           | ~30 m      |
| Finest open optical           | Sentinel-2 (direct)                  | ~10 m      |
| Sub-metre "street level"      | _commercial only_ (Maxar, Planet, …) | <1 m       |

RoamingEye targets the open tiers. Reaching native resolution _everywhere_ (not
just in a focused study patch) requires tiled streaming — see
[RFC-001](docs/rfcs/RFC-001-tiled-imagery-streaming.md).

## Seismicity — USGS

The live earthquakes overlay streams the **USGS Earthquake Hazards Program**
GeoJSON summary feed (M4.5+, last 30 days, CORS-open, public domain,
no key). On 2 December 2026 the body was 334,992 bytes (about 335 KB):

`https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_month.geojson`

Markers are sized by magnitude and colored by hypocenter depth using the
seismological convention — shallow (< 70 km) red, intermediate (70–300 km)
amber, deep (> 300 km) blue — so plate boundaries and subduction zones read
directly off the globe.

A place's quake count over a year range does not use that summary file.
`quakeQueryUrl` in `src/lib/placeChange.ts` calls the USGS FDSN event
service, `https://earthquake.usgs.gov/fdsnws/event/1/query`, as text
(not GeoJSON), magnitude 4.5 and up, inside the place's bounding box.
Keyless and CORS-open. The bundled event index uses the same FDSN URL
for a different query: magnitude 7.5 and up since 1980, GeoJSON, at most
200 rows (`scripts/build-events-index.mjs`).

## Plate boundaries — Bird (2003)

The plate-boundaries overlay draws the standard digital plate model:

> Bird, P. (2003). An updated digital model of plate boundaries. _Geochemistry,
> Geophysics, Geosystems_, 4(3), 1027. doi:[10.1029/2001GC000252](https://doi.org/10.1029/2001GC000252)

accessed via the open [tectonicplates](https://github.com/fraxen/tectonicplates)
GeoJSON digitization (Open Data Commons Attribution licence), slimmed by
`scripts/prepare-data.mjs` into `public/data/plate-boundaries.geojson`
(241 boundary segments, name + geometry only).

## Volcanoes — Smithsonian Global Volcanism Program

The volcanoes overlay shows every Holocene volcano in the Smithsonian
Institution's **Volcanoes of the World** database (open data, attribution
required), fetched from the GVP WFS endpoint
(`https://webservices.volcano.si.edu/geoserver/GVP-VOTW/ows`) and slimmed by
`scripts/prepare-data.mjs` into `public/data/volcanoes.json` (~1,200 volcanoes:
name, coordinates, type, elevation, last eruption year, country).

Markers are colored by how recently each volcano erupted: since 1900 (hot
orange), 1 CE–1899 (amber), or Holocene-evidence only (violet). Cite as:

> Global Volcanism Program. Volcanoes of the World. Smithsonian Institution.
> https://volcano.si.edu/

Together, **earthquakes + volcanoes + plate boundaries** (plus the shaded-relief
terrain layer) put the whole plate-tectonics narrative on one globe.

## Live wind: Open-Meteo

The Weather now overlay draws animated wind from a global grid of 10 m wind
and 2 m temperature. `GLOBAL_WIND_GRID` in `src/live/wind/field.ts` is a
4 degree grid (46 by 90, 4,140 cells). The file visitors load is
`public/data/wind/latest.bin` plus `latest.json`. The committed header,
and the header the live site serves, is the 2026-12-02T15:45:00Z field
(`dLat` 4, `nLat` 46, `nLon` 90).

`.github/workflows/wind-field.yml` builds a fresh 4 degree grid nightly
with `scripts/build-wind-field.mjs`, commits it on `bot/wind-field`, and
force-pushes that branch. As of 25 December 2026 the latest scheduled
run,
[51797050145](https://github.com/zkWizard/RoamingEye/actions/runs/51797050145),
wrote `2026-12-25T14:15:00Z` and pushed `bot/wind-field`, then failed
when opening a pull request. GitHub Actions is not permitted to create
or approve pull requests (`createPullRequest`; see
[#1326](https://github.com/zkWizard/RoamingEye/issues/1326)). Until a
run lands on `main`, the browser keeps the 2026-12-02 file. Open-Meteo
is only called from the browser when that file is missing, and then only
for a coarser 10 degree grid.

Open-Meteo is keyless and CORS-open. The forecast data is
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Credit: Weather data
by [Open-Meteo](https://open-meteo.com/). The same credit is in the footer,
and the licence link is on the Open-Meteo card in Data providers. This grid
uses the forecast API (`wind_speed_10m`, `wind_direction_10m`,
`temperature_2m`). It does not use the ERA5 historical archive, so it does
not carry a Copernicus credit.

Near here asks the same forecast API for one coordinate when a place is in
view: `temperature_2m`, `weather_code`, and `timezone=auto` (the local clock).
That call is keyless and CORS-open. The panel credits Open-Meteo, and the
footer link covers it. It is a current forecast for that point, not a climate
normal and not the wind grid.

A searched place card, and a tapped What's here card, ask Open-Meteo for the
current sky, temperature, and wind at that point
(`src/lib/placeWeather.ts`). The request is keyless and CORS-open. The card
shows a short everyday line such as the sky, both Celsius and Fahrenheit, and
a wind note when the wind is up. A failed lookup stays blank. Credit is
Weather data by Open-Meteo, CC BY 4.0, and the footer weather link covers it.

Wind direction in the file is the meteorological convention (the direction the
wind comes from). The components are eastward `u` and northward `v`, in metres
per second, derived from `wind_speed_10m` and `wind_direction_10m`. Temperature
is `temperature_2m` in degrees Celsius. The centre readout samples this grid
with bilinear interpolation, so it matches the Open-Meteo point at a grid node
within the 0.01 storage step, and between nodes it follows the grid.

## Then and now: Open-Meteo archive

The Then & now comparison (the card action in `src/ui/Toolbar.ts`, opened
from `src/lib/openComparisons.ts`) does call the Open-Meteo historical
archive. `era5DailyUrl` in `src/lib/compareClimate.ts` builds
`https://archive-api.open-meteo.com/v1/archive` with `models=era5` and
daily `precipitation_sum` and `temperature_2m_mean`. `src/lib/openMeteoClimate.ts`
fetches that URL from the browser. It is keyless and CORS-open. Results
are cached for the session. The comparison labels the numbers "ERA5
reanalysis via Open-Meteo" (`src/lib/openComparisons.ts`). It is separate
from the forecast grid above, which does not call the archive.

## Live radar: RainViewer

The same Weather now entry loops global radar for the past two hours and the
nowcast. The browser reads
[https://api.rainviewer.com/public/weather-maps.json](https://api.rainviewer.com/public/weather-maps.json)
(keyless, CORS-open) and drapes the XYZ tiles up to RainViewer's maximum zoom
of 7. The play/pause chip is separate from the monthly timeline and does not
change the selected month.

On 2 December 2026 the manifest's `radar.nowcast` list was empty and
`radar.past` had 13 frames. The app still reads both lists
(`parseRainViewerMaps` in `src/live/radar/manifest.ts`). An empty nowcast
means the loop is the recent past only, until RainViewer publishes
nowcast frames again.

RainViewer requires attribution wherever the tiles are shown. The chip links
to [RainViewer](https://www.rainviewer.com/), and the Data providers panel
lists the same credit.

## Satellites: CelesTrak

The live satellites layer reads [CelesTrak](https://celestrak.org/) GP
(general perturbations) elements as JSON, one group at a time:

`https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=json`

Groups: `stations`, `starlink`, `gps-ops`, `weather`, `resource`, `visual`.
The service is keyless and sends `Access-Control-Allow-Origin: *`, so the
browser calls it directly. CelesTrak asks callers not to fetch a group more
than once every two hours. Each group is cached in IndexedDB for two hours,
and a second request inside that window is served from the cache. Positions
are propagated in the browser with SGP4 (`satellite.js`) inside a Web Worker.
No account and no API key. Cite CelesTrak, and the footer does.

## Tropical cyclones: NOAA NHC

The Cyclones overlay shows active Atlantic and East Pacific tropical cyclones:
names, current position, 1-minute sustained wind, forecast track, and the
official error cone when NHC publishes them. The status index is the NHC
Tropical Cyclone Status JSON at
`https://www.nhc.noaa.gov/CurrentStorms.json` (public domain, keyless, no
login). Track and cone linework come from NOAA's ArcGIS FeatureServer
`Active_Hurricanes_v1` on `services9.arcgis.com` (layer 2 is the forecast
track, layer 4 is the error cone). The service is keyless and CORS-open.
The browser calls `Active_Hurricanes_v1` first
(`src/live/cyclones/fallback.ts`). `/data/cyclones.json` is the fallback
when that map does not answer. `scripts/build-cyclones-snapshot.mjs`
also reads those ArcGIS layers, server-side, to write the snapshot.

NHC does **not** send `Access-Control-Allow-Origin` on `CurrentStorms.json`,
so browsers cannot call that status index directly.
`.github/workflows/cyclones-snapshot.yml` fetches the live NHC index and
those ArcGIS layers, commits `public/data/cyclones.json` on
`bot/cyclones-snapshot`, and force-pushes that branch. The cron is
`15 * * * *`. As of 25 December 2026 the latest run,
[51823718752](https://github.com/zkWizard/RoamingEye/actions/runs/51823718752),
wrote a snapshot with 0 active storms and pushed
`bot/cyclones-snapshot`, then failed when opening a pull request.
GitHub Actions is not permitted to create or approve pull requests
(`createPullRequest`; see
[#1326](https://github.com/zkWizard/RoamingEye/issues/1326)). The file
in the repo was generated `2026-11-30T03:31:47.802Z` and lists no
storms. The app uses that snapshot only if the live hurricane map does
not answer.
When no storms are active the file lists an empty `storms` array and the layer
shows a friendly idle message instead of an error.

Cite the National Hurricane Center and link
[https://www.nhc.noaa.gov/](https://www.nhc.noaa.gov/). The footer carries the
same credit.

## Active fires: NASA GIBS VIIRS and NIFC WFIGS

The Active fires overlay draws two things.

**Hot spots, worldwide.** NASA GIBS publishes VIIRS thermal anomalies as
Mapbox vector tiles (keyless, `Access-Control-Allow-Origin: *`). The layer
identifiers were read from the EPSG:4326 WMTS GetCapabilities document on
25 December 2026:

- `VIIRS_NOAA20_Thermal_Anomalies_375m_All` (time domain through 2026-12-25)
- `VIIRS_NOAA21_Thermal_Anomalies_375m_All` (time domain through 2026-12-25)
- `VIIRS_SNPP_Thermal_Anomalies_375m_All` (time domain ends 2026-11-02)

Each title in that document is "Thermal Anomalies and Fires (375m, All,
VIIRS, ...)" for NOAA-20, NOAA-21, and Suomi NPP. The format is
`application/vnd.mapbox-vector-tile` on the `500m` matrix. "All" is the day
and night composite for one UTC day, so the separate Day and Night layer
ids are not requested. Level 0 of that matrix is two tiles and carries the
day's points (latitude, longitude, fire radiative power, confidence,
acquisition time, satellite). The app asks for today and, if that day has
not published yet, yesterday. Suomi NPP's time domain ends 2026-11-02.
That is the layer ending, not a temporary 404. A tile after that date is
HTTP 404, and the error response does not send
`Access-Control-Allow-Origin`, so the browser reports a network failure
if the layer is requested. NOAA-20 and NOAA-21 still have current days.

The FIRMS global CSV mirror of the same detections does **not** send
`Access-Control-Allow-Origin`, so the browser does not call it.

**Outlines, United States.** Current wildfire perimeters come from NIFC
WFIGS, the open ArcGIS feature service
`WFIGS_Interagency_Perimeters_Current` (keyless,
`Access-Control-Allow-Origin: *`). A different NIFC service,
`Current_WildlandFire_Perimeters`, answers with "Token Required" and is not
used. Each outline keeps the incident name, acres, discovery time, and
containment when the feed includes them.

Cite NASA GIBS / FIRMS VIIRS and the National Interagency Fire Center. The
footer names NASA GIBS and links NIFC. A hot spot is a satellite pixel, not
a named wildfire, and the card says so.

## Named events: bundled EONET index

Search for a named hurricane, fire season, eruption, or large earthquake
reads `public/data/events.json` (`loadEventIndex` in `src/lib/events.ts`).
The browser does not call EONET at search time. The file is built by
`scripts/build-events-index.mjs`. Its `generated` field is `2026-10-26`.
The sources recorded in the file are:

- NASA EONET v3, `https://eonet.gsfc.nasa.gov/api/v3/events`
- USGS FDSN event query, magnitude 7.5 and above since 1980 (see Seismicity)
- Curated stories in `src/lib/stories.ts`

On 2 December 2026 a GET of EONET `/events` returned HTTP 500, so the live
API was not serving the catalogue. The app keeps using the bundled index
from 2026-10-26.

## When a live feed fails

Every live feed keeps the last response that parsed, with the time it was
saved. If the live URL fails, the globe draws that copy and marks the feed
delayed. `lastGoodStatus` exposes that timestamp for a data-delayed UI. It
does not have to know how each feed is fetched.

The footer Data status page is separate. It probes the live URLs on its own
schedule (`src/live/feedHealth`) and does not read this cache. The page says
whether a feed answers right now. This cache is the copy the globe draws
when that request fails.

The feed ids are fixed strings:

| Feed id            | What it covers                                                                                                                                      |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `usgs-earthquakes` | USGS M4.5+ summary, then the FDSN event query for the same 30 days                                                                                  |
| `gibs-true-color`  | Today's Earth day and product id. Tiles also try `gibs-a.earthdata.nasa.gov`                                                                        |
| `gibs-fires`       | NOAA-20 and NOAA-21 detections. Suomi NPP is not requested. Tile hosts follow the same swap                                                         |
| `wfigs-perimeters` | NIFC current perimeters, then the year-to-date service                                                                                              |
| `nhc-cyclones`     | NOAA Active Hurricanes on ArcGIS, then the same-origin snapshot                                                                                     |
| `open-meteo`       | Wind field and the place forecast. The nightly file is the 4 degree grid. A missing file uses the 10 degree grid, then a stale copy                 |
| `rainviewer`       | RainViewer map manifest. There is one public API, so the stored manifest is the fallback                                                            |
| `celestrak`        | Two-hour element cache, then `public/data/tle`. Starlink in that snapshot is a sample of 800                                                        |
| `nominatim`        | Stored search or lookup, then Photon (`photon.komoot.io`) for an unrestricted search. Search still waits on the shared one-request-per-second queue |
| `terrain-basemap`  | Esri `services.arcgisonline.com`, Terrarium virtual-hosted S3, and GIBS `gibs-a`. Zoom 0 to 2 tile bytes are stored                                 |

Import the helpers from `src/lib/lastGood.ts`.

- `lastGoodStatus(feed)` returns `{ feed, savedAt, delayed }` or null.
- `listLastGood()` returns every feed that has a timestamp, sorted by id.
- `savedAt` is epoch milliseconds of the stored copy, not the current clock.
- `delayed` is true when that copy is on screen because the live sources failed. RainViewer is also marked delayed when its own newest frame is stale.
- The window event `roamingeye:last-good` carries the same object on `detail`.
- The timestamp index is JSON in localStorage under `roamingeye:last-good`.
- Payloads at or under 80,000 characters stay in localStorage under `roamingeye:last-good:v1:` plus the feed id. Larger payloads go to IndexedDB database `roamingeye-last-good`, object store `entries`.
- `loadJsonWithLastGood({ feed, urls, fetchJson, accept })` tries each URL, stores the first body `accept` keeps, and returns `{ data, savedAt, delayed, source }`. Pass `cacheAfter` to prefer a stored copy over a weaker later URL. An aborted request is rethrown and does not read the cache.
- `rememberLastGood` and `recallLastGood` are the same store for feeds that are not a single JSON document (true colour, fires, wind, satellites).

Photon is queried only after Nominatim fails and only when the search has no layer filter. Its results are points. The existing OpenStreetMap credit covers that geocoder. The bundled satellite elements are a CelesTrak GP snapshot taken 2026-12-02T08:45:42Z and are public domain.

## Cinematic tours

The story flights (`src/lib/scenes.ts`) are camera paths authored in the
app. Each shot points at a month of a layer already listed above (MODIS
NDVI, MODIS snow, MERRA-2 aerosol). There is no extra feed, no account, and
no API key. The pictures are the same NASA GIBS imagery the footer credits.

Recording a tour saves that same flight as a video in the browser. It does
not fetch any new imagery.

## Interface icons

The small pictures beside layer groups, nearby events, Draw region, Save
video, Record this tour, the wind card, a late-data note, and an empty
nearby list are from [Cute Icons](https://github.com/goodnight000/cute-icons)
by [goodnight000](https://github.com/goodnight000). The repository has no
license file. The creator published it publicly, and the owner of RoamingEye
approved using these pictures here with credit.

Only the pictures on screen are copied, under `src/vendor/cute-icons/`.
They are outline drawings in the text colour. They do not play sounds.
When a reader prefers reduced motion, the pictures stay still. The copy
is pinned at commit `4a01218bbacdad68208678db9bd5e12143f1897c`.
