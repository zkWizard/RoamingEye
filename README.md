<p align="center">
  <img src="docs/banner.svg" alt="RoamingEye — open, global satellite imaging for every scientist on Earth" width="100%" />
</p>

<p align="center">
  <a href="https://github.com/zkWizard/RoamingEye/actions/workflows/ci.yml"><img src="https://github.com/zkWizard/RoamingEye/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="https://scorecard.dev/viewer/?uri=github.com/zkWizard/RoamingEye"><img src="https://api.scorecard.dev/projects/github.com/zkWizard/RoamingEye/badge" alt="OpenSSF Scorecard" /></a>
  <img src="https://img.shields.io/badge/license-MIT-4ea1ff.svg" alt="MIT License" />
  <img src="https://img.shields.io/badge/data-100%25%20open-2ea043.svg" alt="100% open data" />
  <img src="https://img.shields.io/badge/PRs-welcome-2ea043.svg" alt="PRs welcome" />
  <img src="https://img.shields.io/badge/built%20with-Three.js%20%2B%20TypeScript-8b97ab.svg" alt="Built with Three.js + TypeScript" />
</p>

# RoamingEye 🛰️🌍

**Earth's time machine.** Scrub decades of NASA satellite data on a 3D globe and watch the planet change month by month: forests green and brown, oceans warm and cool, snow come and go. Click anywhere for that spot's full time series, and zoom into any region at 30-metre detail. All of it open data, free for anyone, anywhere.

<p align="center"><strong>🌐 Live: <a href="https://roamingeye.org/">roamingeye.org</a></strong> — no account, no install, no fee.</p>

<p align="center">
  <img src="docs/demo.gif" alt="Scrubbing two years of monthly NDVI composites on the RoamingEye globe" width="720" />
  <br />
  <em>Two years of monthly vegetation composites, scrubbed live. Every month since 2000 is one keypress away.</em>
</p>

RoamingEye is an open-source research instrument for planetary-scale observation. It turns the public satellite archives that humanity has already paid for — NASA's MODIS and Harmonized Landsat-Sentinel collections — into a fast, intuitive, browser-based globe that any researcher, educator, journalist, or curious person can use without an account, a license, or a fee.

> **Our thesis:** the ability to _watch the Earth change over time_ should not be locked behind expensive commercial platforms. The data is open. The tooling should be too.

---

## 🔭 Why this matters

Decades of Earth observation sit in open archives, but most of it is reached through specialist GIS software, API keys, and data-wrangling pipelines that exclude all but a handful of trained users. RoamingEye is an attempt to collapse that barrier: **point, drag, and scrub** — and the planet's recorded history is in front of you.

**Statement of need.** Researchers, educators, and students need a way to _look at_ multi-decadal satellite records — to form hypotheses, check a site before pulling L3 granules, or teach a seasonal cycle — without a login, an SDK, or a GIS seat. Worldview is NASA-hosted and 2D; Google Earth Engine requires accounts and code. RoamingEye fills the gap in between: a zero-install, fully open-source, provenance-first 3D globe that runs in the browser, cites every dataset it renders, and exports reproducible, uncertainty-labelled time series.

It is built for, and by, the research community: every data source is open and cited, every imagery selection is provenance-tagged with the instrument and acquisition date, and the whole stack is MIT-licensed so any lab, classroom, or newsroom can fork and extend it.

---

## ✨ What it does

- 🌍 **A real 3D Earth** rendered with WebGL — grab to rotate, scroll to zoom from orbit down to the surface.
- 🔬 **Native-resolution tile streaming, on by default** — zoom in and the visible globe re-drapes itself with WMTS tiles chosen by screen-space error, up to each layer's native resolution (terrain reaches ~31 m), with parent-tile fallback so detail refines instead of popping.
- ⏳ **A temporal scrubber**: a ruler-style timeline across each layer's **full published record**, so you can _watch the seasons turn_ and trends emerge. Most science layers step month by month: MODIS from 2000, sea surface temperature from 2002, and the MERRA-2 reanalysis layers (2 m air temperature, aerosols) from **1980**. Land cover steps by year from 2001. Night lights offers 2012 and 2016. Terrain is a static shaded-relief map. Rain and snow uses daily GPM IMERG rates: the last 60 days step day by day, older dates show the first day of that month, and a missing newest day falls back to the latest published day.
- 🌱❄️🌡️ **Fourteen scientific layers**: **vegetation** (NDVI, EVI), **temperature** (land surface, 2 m air, sea surface), **water** (precipitation, soil moisture, surface water), **cryosphere** (snow cover, snow water), **atmosphere** (aerosols), **land cover** (IGBP classes), **terrain** (shaded relief), and **night lights** (2012 and 2016), grouped in a clean picker.
- 📚 **An open-data Providers page** — a built-in catalogue of the 47 agencies, archives, and platforms whose open data powers the project.
- 🧰 **A reviewed open-software finder** — browse Earth-science tools by domain, platform, and access path; every public recommendation links to its repository, documentation, SPDX evidence, and verification date.
- 🔎 **Search any place** — geocoded via OpenStreetMap; the globe traces the returned postcode, city, state, or country boundary and surfaces its latest month-over-month vegetation, rainfall, soil-moisture, and air-temperature signals. The same box also answers **Ask the planet** questions.
- 🖼️ **Picture cards and everyday search**: the "What do you want to see?" picker leads with Satellite photo, Greenery, Rain & snow, and Night lights. More views opens the rest. The view that is on wears an On badge, and This view under the cards offers Then & now, Share, and Save video. Plain searches such as "earth at night", "where is it raining today", "snowpack", and "lakes and rivers" open the matching layer.
- 📈 **A point time-series probe**: click anywhere on the globe and chart that layer's value at that point across its full record, with a provenance-stamped CSV download. Most monthly layers span 26 to 46 years. Night lights charts the two published years, 2012 and 2016, as a relative dark-to-bright reading. Approximate by design (colormap inversion), honest about it everywhere. Land cover reports a class name. Surface water is a class map, not a percentage. Terrain is a relative relief reading.
- 📍 **What's here?** — tap the globe for a card with the place name, local time, weather, and sun, plus Look closer, Compare over time, and See history chart.
- 🌋 **A plate-tectonics context pack** — Bird (2003) plate boundaries, ~1,200 Smithsonian GVP Holocene volcanoes colored by eruption recency, and live USGS seismicity (M4.5+, last 30 days, colored by depth) on one globe.
- 🧭 **A live coordinate readout** — hover anywhere to read latitude/longitude and the country/territory under the cursor.
- 🗺️ **Map details, live layers, and settings** — **Map details:** Borders, Cities, Earth's plates, Volcanoes, Earthquakes, Time zones, and Ocean currents. **Live:** Today's Earth, Weather now, Cyclones, and Active fires. **Settings:** Sky glow and Clearer close-up (tile streaming, on by default).
- ⚖️ **Compare places** — two cities side by side, with local time, weather, sunrise and sunset, population, and a short difference line.
- 📌 **My Places** and **Measure**: Save this view, try starter spots for Grand Canyon, Nile Delta at night, and Lake Mead, copy a share link, and measure distance and flight time between two places. Open Measure for sample routes, or tap two spots on the globe.
- **Draw region**: open Draw region, drag a box, or tap Amazon rainforest, Lake Mead, or Houston. The history card shows a short size line, such as About 55,000 sq mi (142,000 km²), plus one sentence about what the map shows there and how it changed.
- 🏳️ **Countries** — a fact card with the flag, region, capital, local time, population, languages, currency, and what the country is known for.
- 🌞 **Day and night**: live sunlight on the globe, with a 24 hour sun bar, Play the day, and city chips for sunrise, midday, and sunset. Close returns you to the view you had.
- **Space Station live** (ISS Live): fly to the station, see where it is in plain words, and follow it.
- 🔗 **Share this view**: Share view opens a compact sheet with a live globe preview, the place name, the Earth view, and the date. A zoomed-out globe is titled Earth. Copy link flashes Link copied! Save postcard saves a labeled PNG, Share on X opens a prefilled post with a short caption and the roamingeye.org view link, and Share with your phone appears on devices with a system share sheet. If copying is blocked, the real URL field appears. The Space Station Share this view button opens the same sheet.
- ↔️ **Then vs now**: tap Then vs now for a chip strip with This spot, Lake Mead (2001 vs 2024), Las Vegas lights (2012 vs 2016), Amazon forest (2000 vs 2026), and Rockies snow (2015 vs 2023). This spot compares the current view with an earlier month. Lake Mead opens Land cover, Las Vegas lights opens Night lights, Amazon forest opens Greenery, and Rockies snow opens Snow cover. A chip flies to that place, switches the map and dates, parks the swipe line across the change, and shows a one-sentence caption. The chips stay up so you can switch places or tap Close.
- 🏔️ **Earth's Extremes**: tap Discover, then Earth's Extremes, or open More and tap Earth's Extremes. Search Earth's Extremes to open the showcase, or search a record such as hottest place or highest mountain to open that stop. You visit 16 record places. Each stop shows a NASA Blue Marble picture, or an ASTER shaded relief picture when the shape of the land is the story, plus a short card in everyday words. Previous, Next, and Any place move through the list.
- ✨ **Discover**: opens on featured Earth views: See Earth in one minute, Night lights, Lakes and rivers up close, Rain & snow today, Mountain snowpack, 20 years of change, and Happening now. Each card opens the matching tour, map, Then vs Now story, or live feed in one tap and closes Discover. Discover also offers Surprise me, Tours, Wonders, Northern Lights, Guess Where, Day and night, Countries, Space Station, Earth's Extremes, Where should I go, and World clocks.

---

## 🧪 Built for research

RoamingEye is designed around real scientific workflows — see
[**docs/research-recipes.md**](docs/research-recipes.md) for five step-by-step
walkthroughs (drought signals, LST trends, the plate-tectonics lecture view,
snowpack tracking, deforestation figures). For **how the tool computes what it
shows and where it stops being trustworthy** — the probe pipeline, area
weighting, uncertainty, the seasonal Mann-Kendall / Sen's slope trend test, and
the measured per-layer inversion accuracy — read [**METHODS.md**](METHODS.md).

**Teaching with it?**
[**docs/teaching/ndvi-phenology-lab.md**](docs/teaching/ndvi-phenology-lab.md)
is a ready-to-run 60–75 minute classroom lab — "when does the Earth turn
green?" — with learning objectives, a student worksheet, an assessment rubric,
instructor answer notes, and the honest limits written up as teachable
material. No accounts, no install, works on a Chromebook. Free to adapt (MIT).

A few examples it already supports:

| Field                               | What you can observe                                                                                                                                  |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Vegetation phenology**            | Green-up and senescence cycles via monthly NDVI/EVI across years.                                                                                     |
| **Deforestation & land-use change** | Step a 30 m study patch over a forest frontier across consecutive years.                                                                              |
| **Urban expansion**                 | Watch a city's footprint grow in high-resolution true colour.                                                                                         |
| **Night lights**                    | Where towns and cities glow after dark, 2012 vs 2016.                                                                                                 |
| **Drought & agriculture**           | Compare vegetation vigour between wet and dry years over a region.                                                                                    |
| **Snow & cryosphere**               | Track seasonal snow advance and retreat with monthly snow-cover composites, and how much water the snowpack holds with monthly snow water equivalent. |
| **Disaster & event assessment**     | Pull the clearest pre/post imagery for a study area after a fire or flood.                                                                            |
| **Surface water**                   | Track floods, reservoirs, and lake levels with the 30 m OPERA surface water classes.                                                                  |
| **Point time series**               | Click a site for a full-record chart and CSV. Monthly layers often span 26 years. Night lights has 2012 and 2016. Surface water reports a class name. |
| **Plate tectonics & geohazards**    | Plate boundaries + Holocene volcanoes + live seismicity on the terrain.                                                                               |

Every high-resolution scene is labelled with its **instrument and acquisition date** (e.g. _Sentinel-2 · HLS S30 · 30 m · 2024-08-05_) so observations are reproducible and citable.

---

## 🛰️ Data & provenance

100% open, public-domain or open-licensed data:

| Source                         | Product                                             | Native resolution | Coverage                  | License       |
| ------------------------------ | --------------------------------------------------- | ----------------- | ------------------------- | ------------- |
| **NASA GIBS** (MODIS/Terra)    | Monthly vegetation (NDVI, EVI)                      | 1 km              | 2000 → present            | Public domain |
| **NASA GIBS** (MODIS/Terra)    | Monthly land surface temp                           | 1 km              | 2000 → present            | Public domain |
| **NASA GIBS** (MERRA-2)        | Monthly 2 m air temperature                         | ~50 km            | 1980 → present            | Public domain |
| **NASA GIBS** (MODIS/Aqua)     | Monthly sea surface temp                            | 9 km              | 2002 → present            | Public domain |
| **NASA GIBS** (GPM IMERG)      | Daily rain and snow                                 | ~10 km            | 2000 → present            | Public domain |
| **NASA GIBS** (GLDAS)          | Monthly soil moisture                               | ~25 km            | 2000 → present            | Public domain |
| **NASA GIBS** (OPERA DSWx-HLS) | Surface water classes (single-day, mid-month pick)  | 30 m              | 2016 → present, with gaps | Public domain |
| **NASA GIBS** (MODIS/Terra)    | Monthly snow cover                                  | 2 km              | 2000 → present            | Public domain |
| **NASA GIBS** (AMSR2/GCOM-W1)  | Monthly snow water equivalent                       | 25 km             | 2012-08 → 2025-08         | Public domain |
| **NASA GIBS** (MERRA-2)        | Monthly aerosols (AOD)                              | ~50 km            | 1980 → present            | Public domain |
| **NASA GIBS** (MODIS)          | Annual land cover (IGBP)                            | 500 m             | 2001 → 2024               | Public domain |
| **NASA GIBS** (VIIRS)          | Night lights (Black Marble, 2012 and 2016)          | 500 m             | 2012 and 2016             | Public domain |
| **NASA GIBS** (ASTER GDEM)     | Terrain shaded relief                               | ~31 m             | Static                    | Public domain |
| **NASA GIBS** (HLS)            | High-res true colour (Sentinel-2 S30 / Landsat L30) | ~30 m             | 2013/2015 → present       | Public domain |
| **Natural Earth**              | National borders, populated places                  | 1:110m            | —                         | Public domain |
| **OpenStreetMap** (Nominatim)  | Geocoding & administrative boundaries               | —                 | —                         | ODbL          |

See [`DATA_SOURCES.md`](DATA_SOURCES.md) for the full catalogue, layer identifiers, and scientific notes.

> **An honest note on resolution.** Open data tops out at roughly **10 m** (Sentinel-2) to **30 m** (Landsat/HLS) for recent, frequently-revisited imagery. True sub-metre "street-level" imagery only exists in commercial archives, which are neither free nor global. RoamingEye deliberately stays within the open ecosystem — and its [tiled-streaming engine](docs/rfcs/RFC-001-tiled-imagery-streaming.md) renders each layer's full native resolution wherever you zoom, by default.

---

## 🚀 Quickstart

**Requirements:** [Node.js](https://nodejs.org/) 20.19+ (or 22.12+) and npm.

```bash
git clone https://github.com/zkWizard/RoamingEye.git
cd RoamingEye
npm install
npm run dev          # → http://localhost:5173
```

The dev server is also exposed on your local network, so you can open the printed `http://<your-ip>:5173` address on a phone or tablet.

```bash
npm run build        # type-check + production build
npm run test         # unit tests (Vitest)
npm run test:e2e:smoke  # required critical-path smoke (Playwright)
npm run test:e2e        # full browser suite (Playwright)
```

---

## 🏗️ How it works

A lightweight, dependency-honest stack — no heavy GIS frameworks:

- **[Three.js](https://threejs.org/)** for WebGL rendering, with [3DTilesRendererJS](https://github.com/NASA-AMMOS/3DTilesRendererJS) streaming a satellite-imagery and terrain globe (Esri World Imagery over AWS Terrarium elevation) beneath the NASA layers, and draping those layers on the terrain up close.
- **NASA GIBS WMS** for imagery, streamed straight into GPU textures (the service is CORS-open, so there's no backend).
- Pure, unit-tested logic for the geodesy, timeline, scene selection, and geocoding; rendering and DOM kept separate from it.
- **TypeScript**, **Vite**, **Vitest**, **Playwright**, **ESLint/Prettier**, and **GitHub Actions** CI.

For a contributor's tour of the codebase, see [`ARCHITECTURE.md`](ARCHITECTURE.md).

## Privacy

RoamingEye ships with analytics off. There is no account and no cookie. A
Cloudflare Web Analytics beacon can be turned on with one line in
[`src/analytics/config.ts`](src/analytics/config.ts). That beacon counts
pageviews. The event names, the other adapters, and the privacy rules are in
[`docs/analytics.md`](docs/analytics.md).

---

## 🤝 Contributing

**We are actively looking for collaborators** — Earth scientists, remote-sensing specialists, graphics engineers, designers, and data wranglers all have a place here.

- 💬 **Just want to ask something?** [**Start a discussion**](https://github.com/zkWizard/RoamingEye/discussions) — [Q&A](https://github.com/zkWizard/RoamingEye/discussions/categories/q-a) for "how do I…?" and "is this layer trustworthy for…?", [Ideas](https://github.com/zkWizard/RoamingEye/discussions/categories/ideas) for anything you wish it did. No bug report required, and you don't need to have contributed anything first.
- 🗣️ **Used RoamingEye in your research or teaching? [Give feedback](https://github.com/zkWizard/RoamingEye/issues/new?template=feedback.yml)** — three questions, two minutes, rough notes welcome. Open to a 15-minute chat about your workflow? Say so in the form; what researchers tell us directly shapes the [roadmap](ROADMAP.md).
- 📘 Read [`.github/CONTRIBUTING.md`](.github/CONTRIBUTING.md) — setup, workflow, and the (one-line, no-CLA) DCO sign-off.
- 🏛️ [`GOVERNANCE.md`](GOVERNANCE.md) explains the trust ladder and how decisions get made.
- 🌱 New to the project? Browse [**good first issues**](https://github.com/zkWizard/RoamingEye/labels/good%20first%20issue) or [**help wanted**](https://github.com/zkWizard/RoamingEye/labels/help%20wanted).
- ➕ Want to add a dataset? [`docs/adding-a-data-layer.md`](docs/adding-a-data-layer.md) walks through it.
- 🧰 Want to improve the software finder? [`docs/agent-fleet.md`](docs/agent-fleet.md) explains the six review-gated catalog agents and the editorial approval flow. The footer Data status page checks the live map feeds.
- 🚩 **The flagship engine:** [**RFC-001 — Tiled imagery streaming**](docs/rfcs/RFC-001-tiled-imagery-streaming.md) shipped — and its follow-ons (tile-edge skirts, polar handling, Sentinel-2 at 10 m) are great graphics projects. See the [roadmap](ROADMAP.md).

Every change lands through a reviewed, CI-gated pull request. Be kind — see the [Code of Conduct](.github/CODE_OF_CONDUCT.md).

### 👀 Why are there so many open pull requests?

Because most of them are opened automatically — and none of them are in your way.

Alongside the catalog agents above, RoamingEye runs a fleet of scheduled Earth-science specialists — **Geologist, Biologist, Meteorologist, Marine Biologist, Environmental Scientist, and Geospatial & Remote-Sensing Engineer**. Each one opens small, self-contained pull requests from a `codex/<lane>-<task>` branch, and Dependabot opens the rest. [`docs/fleet-expansion-program.md`](docs/fleet-expansion-program.md) documents that program — what each lane owns, what a specialist must produce to complete a cycle, and how its work is validated and integrated.

If you're here to contribute, the queue length is not something you need to read or work around:

- 🎯 **The work we want help with lives in issues, not in that queue**: start with [good first issues](https://github.com/zkWizard/RoamingEye/labels/good%20first%20issue), [help wanted](https://github.com/zkWizard/RoamingEye/labels/help%20wanted), the [roadmap](ROADMAP.md), or the RFC-001 graphics follow-ons above.
- 👤 **Your pull request is reviewed by a person**, under the rules in [`GOVERNANCE.md`](GOVERNANCE.md) — human contributions are not triaged by the fleet.
- 🔍 To read the pull-request queue without the automated ones, filter it with [`is:pr is:open -head:codex -author:app/dependabot`](https://github.com/zkWizard/RoamingEye/pulls?q=is%3Apr+is%3Aopen+-head%3Acodex+-author%3Aapp%2Fdependabot).

---

## 🗺️ Roadmap

### 🎯 Goals — 2026

_Last updated: **2026-07-11**._ Tracked daily as work lands; full detail and
the feature-level Now / Next / Later live in [`ROADMAP.md`](ROADMAP.md).

- [ ] 🚩 **Accurate absolute probe values** ([#170](https://github.com/zkWizard/RoamingEye/issues/170)) — invert against GIBS's real colormaps so the probe is citable for absolute measurements, not just trends.
- [ ] **Research partnerships** — working contact with ≥2 PhD-level remote-sensing / Earth-observation groups steering build direction.
- [ ] **NASA engagement** — contact the GIBS / ESDIS / Worldview teams; validate our inversion approach and pursue an ecosystem listing.
- [ ] **Citable software** — v1.1.0 GitHub release → Zenodo DOI → JOSS paper _(in progress: release notes drafted, `CITATION.cff` shipped)_.
- [ ] **Teaching adoption** — used in ≥3 university courses or classrooms, with instructor feedback folded back in.
- [ ] **Grow the layer catalogue**: fire/thermal anomalies.
- [ ] **Sentinel-2 at 10 m** — direct integration for the study patch.
- [ ] **A real contributor community** — ≥5 merged PRs from external contributors.
- [ ] **Verified on real devices** — hands-on phone/tablet pass.

### Now / Next / Later at a glance

- **Now** — 🚩 absolute probe accuracy (#170), release & DOI residuals, research/NASA outreach.
- **Next**: more scientific layers (fire/thermal), tile-edge polish for HD streaming, Sentinel-2 at 10 m.
- **Later** — true 3D elevation terrain (GEBCO/SRTM), change-point detection & region comparison, annotation & collaboration, offline field mode.

---

## 🎓 Citing RoamingEye and its data

Work made with RoamingEye involves **three citable objects** — the tool, the
imagery service, and the datasets. Doing all three right takes two minutes:

**1. The tool.** The repository ships a [`CITATION.cff`](CITATION.cff) that
GitHub renders as a ready-made citation (**"Cite this repository"** in the
sidebar, APA and BibTeX). When citing a **specific observation**, include the
**view URL** from the address bar — it encodes the layer, month, and camera
position, so readers reproduce exactly what you saw — and the acquisition
details shown in the app (e.g. the study-region chip's
`Sentinel-2 · HLS S30 · 30 m · 2026-05-11`). CSV exports already carry all of
this in their `#` provenance headers, including `# view_url` and
`# tool_version`.

**2. The imagery service.** NASA asks users of GIBS to include this
acknowledgment verbatim:

> We acknowledge the use of imagery provided by services from NASA's Global
> Imagery Browse Services (GIBS), part of NASA's Earth Science Data and
> Information System (ESDIS).

**3. The data.** GIBS renders _datasets_ that carry their own DOIs and
citations — [NASA's data-use guidance](https://www.earthdata.nasa.gov/engage/open-data-services-software-policies/data-use-guidance)
asks publications to cite them directly (each DOI resolves to a landing page
with the full citation; CSV exports name theirs in `# data_product` /
`# data_doi`):

| Layer(s)                | Dataset                                       | DOI                                                                      |
| ----------------------- | --------------------------------------------- | ------------------------------------------------------------------------ |
| Vegetation (NDVI, EVI)  | MOD13A3 v061                                  | [10.5067/MODIS/MOD13A3.061](https://doi.org/10.5067/MODIS/MOD13A3.061)   |
| Land surface temp       | MOD11C3 v061                                  | [10.5067/MODIS/MOD11C3.061](https://doi.org/10.5067/MODIS/MOD11C3.061)   |
| Air temperature (2 m)   | MERRA-2 M2TMNXSLV v5.12.4                     | [10.5067/AP1B0BA5PD2K](https://doi.org/10.5067/AP1B0BA5PD2K)             |
| Sea surface temp        | MODIS Aqua L3 SST Thermal Monthly 9km v2019.0 | [10.5067/MODSA-MO9D9](https://doi.org/10.5067/MODSA-MO9D9)               |
| Precipitation           | GPM_3IMERGHH v07                              | [10.5067/GPM/IMERG/3B-HH/07](https://doi.org/10.5067/GPM/IMERG/3B-HH/07) |
| Soil moisture           | GLDAS_NOAH025_M v2.1                          | [10.5067/SXAVCZFAQLNO](https://doi.org/10.5067/SXAVCZFAQLNO)             |
| Surface water           | OPERA_L3_DSWX-HLS_V1 v1.0                     | [10.5067/OPDSW-PL3V1](https://doi.org/10.5067/OPDSW-PL3V1)               |
| Snow cover              | MOD10CM v61                                   | [10.5067/MODIS/MOD10CM.061](https://doi.org/10.5067/MODIS/MOD10CM.061)   |
| Snow water              | AU_MoSno v1                                   | [10.5067/43NH9LHM9YRK](https://doi.org/10.5067/43NH9LHM9YRK)             |
| Aerosols (AOD)          | MERRA-2 M2TMNXAER v5.12.4                     | [10.5067/FH9A0MLJPC7N](https://doi.org/10.5067/FH9A0MLJPC7N)             |
| Land cover (IGBP)       | MCD12Q1 v061                                  | [10.5067/MODIS/MCD12Q1.061](https://doi.org/10.5067/MODIS/MCD12Q1.061)   |
| Terrain (shaded relief) | ASTGTM v003                                   | [10.5067/ASTER/ASTGTM.003](https://doi.org/10.5067/ASTER/ASTGTM.003)     |
| Night lights            | VNP46A4 v2                                    | [10.5067/VIIRS/VNP46A4.002](https://doi.org/10.5067/VIIRS/VNP46A4.002)   |
| High-res study patch    | HLSS30 v2.0                                   | [10.5067/HLS/HLSS30.002](https://doi.org/10.5067/HLS/HLSS30.002)         |

This table is generated from the same layer configuration the app runs on and
is drift-guarded by a unit test — if a layer's source product changes, CI
fails until the docs follow. The in-app **Data sources** page (footer link, and `#sources`)
shows where each layer comes from, including the satellites.

> A Zenodo DOI (for stable, versioned citations) is planned — maintainers: mint
> one by connecting the repo at [zenodo.org](https://zenodo.org/account/settings/github/)
> and cutting a release; the DOI badge then goes here.

## 📄 License & attribution

- **Code:** [MIT](LICENSE).
- **Imagery & data:** retain their own licenses (see the table above). Imagery courtesy of **NASA EOSDIS GIBS**; vector data **© Natural Earth**; geocoding **© OpenStreetMap contributors**.

## 🙏 Acknowledgements

RoamingEye stands entirely on the shoulders of the open Earth-observation community — the scientists and engineers at **NASA**, **ESA**, **USGS**, the **OpenStreetMap** project, and **Natural Earth**, who put planetary-scale data in the public domain. This project is simply a friendlier window onto their work.

<p align="center"><em>Built in the open, for the planet. ⭐ Star the repo to follow along.</em></p>
