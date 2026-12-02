# Data Sources

RoamingEye uses **only open, freely-redistributable data**. This document
catalogues every source, its scientific characteristics, and how it's accessed,
so observations made in the tool are reproducible and citable.

## Imagery — NASA GIBS

All imagery is served by **NASA's Global Imagery Browse Services (GIBS)** via its
WMS endpoint (`https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi`). GIBS
imagery is in the **public domain**, and the service is CORS-open, so it streams
straight into the browser with no backend or API key.

| Layer (GIBS identifier)                          | Instrument         | Variable          | Native res. | Temporal         | Notes                                                            |
| ------------------------------------------------ | ------------------ | ----------------- | ----------- | ---------------- | ---------------------------------------------------------------- |
| `MODIS_Terra_L3_NDVI_Monthly`                    | MODIS / Terra      | Vegetation (NDVI) | 1 km        | Monthly, 2000→   | Cloud-free monthly composite; the workhorse phenology signal.    |
| `MODIS_Terra_L3_EVI_Monthly`                     | MODIS / Terra      | Vegetation (EVI)  | 1 km        | Monthly, 2000→   | Enhanced index; less saturated over dense canopy.                |
| `MODIS_Terra_L3_Land_Surface_Temp_Monthly_Day`   | MODIS / Terra      | Land surface temp | 1 km        | Monthly, 2000→   | Daytime LST.                                                     |
| `MERRA2_2m_Air_Temperature_Monthly`              | MERRA-2 reanalysis | 2 m air temp      | ~50 km      | Monthly, 1980→   | Near-surface air temperature.                                    |
| `MODIS_Aqua_L3_SST_Thermal_9km_Day_Monthly`      | MODIS / Aqua       | Sea surface temp  | 9 km        | Monthly, 2002→   | Ocean thermal SST.                                               |
| `GLDAS_Surface_Total_Precipitation_Rate_Monthly` | GLDAS land model   | Precipitation     | ~25 km      | Monthly, 2000→   | Total precipitation rate.                                        |
| `GLDAS_Underground_Soil_Moisture_Monthly`        | GLDAS land model   | Soil moisture     | ~25 km      | Monthly, 2000→   | Surface 0–10 cm column, not root zone.                           |
| `MODIS_Terra_L3_Snow_Cover_Monthly_Average_Pct`  | MODIS / Terra      | Snow cover %      | 2 km        | Monthly, 2000→   | Average snow-covered fraction.                                   |
| `MERRA2_..._Aerosol_Optical_Thickness_550nm...`  | MERRA-2 reanalysis | Aerosols (AOD)    | ~50 km      | Monthly, 1980→   | Whole-column optical thickness; dust and smoke, not surface air. |
| `MODIS_Combined_L3_IGBP_Land_Cover_Type_Annual`  | MODIS / combined   | Land cover (IGBP) | 500 m       | Annual, 2001→    | MCD12Q1 classification, 17 IGBP classes; timeline steps by year. |
| `HLS_S30_Nadir_BRDF_Adjusted_Reflectance`        | Sentinel-2 (HLS)   | True colour       | ~30 m       | Per-scene, 2015→ | High-res; per-orbit, so coverage is date-specific.               |
| `HLS_L30_Nadir_BRDF_Adjusted_Reflectance`        | Landsat 8/9 (HLS)  | True colour       | ~30 m       | Per-scene, 2013→ | High-res fallback for the study patch.                           |
| `ASTER_GDEM_Color_Shaded_Relief`                 | ASTER GDEM         | Terrain relief    | ~30 m       | Static           | Color shaded relief; no time dimension.                          |

### How the layers are used

- **Global base & timeline** — the monthly MODIS composites (NDVI/EVI/snow). They
  are cloud-free and gap-free, which is exactly what's needed to scrub smoothly
  across years. Native 1 km caps the achievable sharpness of the base globe.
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
250 m matrix and JPEG format).

Cite NASA GIBS. The footer names NASA GIBS for imagery, including this
daily true-colour view.

## Vector data — Natural Earth

[Natural Earth](https://www.naturalearthdata.com/) (public domain), slimmed
into `public/data/` by `scripts/prepare-data.mjs`:

- `ne_110m_admin_0_countries` → national borders and coastlines drawn on top of science layers, the large country names on those layers, and the hover country lookup. The five ocean names on a wide view are a short list in the app, not a separate download. On a wide view the app simplifies those coastlines in the browser (a bend or an island only a few pixels across is left out) and fades the full line back in as you zoom closer. A state or province line that repeats the country shore is left out, so the coast is drawn once.
- `ne_110m_populated_places_simple` → cities overlay.
- `ne_10m_admin_1_states_provinces` → hover province/state lookup ("Ontario,
  Canada"). Lookup-only (never drawn), so the linework is snapped to a 0.05°
  (~5 km) grid to keep the lazy-loaded file small; within ~5 km of a boundary
  the hover may name the neighbouring region.

## Geocoding — OpenStreetMap Nominatim

Place search uses [OpenStreetMap Nominatim](https://nominatim.org/) (data ©
OpenStreetMap contributors, **ODbL**). It returns coordinates **and the actual
administrative boundary polygon**, which is highlighted on the globe.

> The public Nominatim endpoint is rate-limited (~1 request/second) and is meant
> for light use. A production deployment should self-host Nominatim or use a
> commercial geocoding provider, and must display OpenStreetMap attribution.

## 3D buildings: OpenStreetMap via OpenFreeMap

Close tilted views extrude building footprints from
[OpenFreeMap](https://openfreemap.org/) vector tiles
(`https://tiles.openfreemap.org/planet/latest/{z}/{x}/{y}.pbf`, keyless,
CORS-open). The schema is OpenMapTiles: the `building` layer carries the
footprint plus `render_height` and `render_min_height`. The same tile's
`transportation` layer supplies road centerlines. When the sun is down in
that close view, the satellite photo under the buildings is darkened and
tinted, and those roads carry a street-light glow. NASA Black Marble is the
globe's night-lights image, but one pixel of it covers tens of kilometres, so
it is not stretched over a single street. The data is OpenStreetMap
(**ODbL**). The tiles are © OpenFreeMap. The attribution footer credits both.
No API key is used. Window grids, the brick, concrete, and glass
wall tones, and the warm windows after sunset are drawn in the shader from the
footprint. No facade image is downloaded.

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
GeoJSON summary feed (M4.5+, last 30 days — ~400 kB, CORS-open, public domain,
no key):

`https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_month.geojson`

Markers are sized by magnitude and colored by hypocenter depth using the
seismological convention — shallow (< 70 km) red, intermediate (70–300 km)
amber, deep (> 300 km) blue — so plate boundaries and subduction zones read
directly off the globe.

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

The Weather now overlay draws animated wind from a 2.5 degree global grid of
10 m wind and 2 m temperature. A nightly GitHub Action
(`.github/workflows/wind-field.yml`, `scripts/build-wind-field.mjs`) fetches the
[Open-Meteo](https://open-meteo.com/) forecast API in batched multi-coordinate
requests and commits `public/data/wind/latest.bin` plus a JSON header. The
browser loads that pair in one visit. Open-Meteo is only called from the
browser when the file is missing, and then only for a coarser grid.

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

Wind direction in the file is the meteorological convention (the direction the
wind comes from). The components are eastward `u` and northward `v`, in metres
per second, derived from `wind_speed_10m` and `wind_direction_10m`. Temperature
is `temperature_2m` in degrees Celsius. The centre readout samples this grid
with bilinear interpolation, so it matches the Open-Meteo point at a grid node
within the 0.01 storage step, and between nodes it follows the grid.

## Live radar: RainViewer

The same Weather now entry loops global radar for the past two hours and the
nowcast. The browser reads
[https://api.rainviewer.com/public/weather-maps.json](https://api.rainviewer.com/public/weather-maps.json)
(keyless, CORS-open) and drapes the XYZ tiles up to RainViewer's maximum zoom
of 7. The play/pause chip is separate from the monthly timeline and does not
change the selected month.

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
login). Track and cone linework come from NOAA's Active Hurricanes ArcGIS
FeatureServer (layers 2 and 4), which is also keyless.

NHC does **not** send `Access-Control-Allow-Origin` on `CurrentStorms.json`,
so browsers cannot call it directly. A hourly GitHub Action
(`.github/workflows/cyclones-snapshot.yml`, `scripts/build-cyclones-snapshot.mjs`)
fetches the live NHC index and the ArcGIS layers server-side and commits
`public/data/cyclones.json`. The app reads that snapshot path on first enable.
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
1 December 2026:

- `VIIRS_NOAA20_Thermal_Anomalies_375m_All`
- `VIIRS_NOAA21_Thermal_Anomalies_375m_All`
- `VIIRS_SNPP_Thermal_Anomalies_375m_All`

Each title in that document is "Thermal Anomalies and Fires (375m, All,
VIIRS, ...)" for NOAA-20, NOAA-21, and Suomi NPP. The format is
`application/vnd.mapbox-vector-tile` on the `500m` matrix. "All" is the day
and night composite for one UTC day, so the separate Day and Night layer
ids are not requested. Level 0 of that matrix is two tiles and carries the
day's points (latitude, longitude, fire radiative power, confidence,
acquisition time, satellite). The app asks for today and, if that day has
not published yet, yesterday. Suomi NPP tiles were HTTP 404 on
1 December 2026, and that error response does not send
`Access-Control-Allow-Origin`, so the browser reports a network failure.
A failed tile is skipped. NOAA-20 and NOAA-21 still draw.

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

## Cinematic tours

The story flights (`src/lib/scenes.ts`) are camera paths authored in the
app. Each shot points at a month of a layer already listed above (MODIS
NDVI, MODIS snow, MERRA-2 aerosol). There is no extra feed, no account, and
no API key. The pictures are the same NASA GIBS imagery the footer credits.

Recording a tour saves that same flight as a video in the browser. It does
not fetch any new imagery.
