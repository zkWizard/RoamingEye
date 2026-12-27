# Adding a data layer or overlay

RoamingEye is designed so new data is easy to add. There are two common kinds of
contribution. Both are great first PRs.

The switchable science layers live in one catalog. The picker, search, and
timeline read that catalog, so a new layer has to land in every exhaustive
`LayerId` map the typechecker already knows about. Follow the steps below in
order; `npm run typecheck` will name any map you missed.

---

## A) Add a new timeline imagery layer (e.g. land-surface temperature)

1. **Find the GIBS layer.** Browse [NASA Worldview](https://worldview.earthdata.nasa.gov/)
   or the [GIBS layer list](https://nasa-gibs.github.io/gibs-api-docs/available-visualizations/)
   and note the exact WMTS/WMS layer identifier, tile-matrix set, image format,
   and temporal coverage. Confirm the published start and latest dates against
   live GetCapabilities or DescribeDomains. Do not invent a year or month GIBS
   does not serve.

2. **Add a `LayerId`.** In [`src/lib/timeline.ts`](../src/lib/timeline.ts), add
   the new id to the `LayerId` union. If the layer needs a new picker group,
   also add that name to `LayerCategory` and to `CATEGORY_ORDER`.

3. **Add the `LAYERS` entry** in the same file. Every current layer fills
   `id`, `label`, `category`, `wmsLayer`, `sourcePlain`, `dataset`, `wmts`,
   `start`, and `description`. Model a monthly science layer on `lst`:

   ```ts
   lst: {
     id: "lst",
     label: "Land surface temp",
     category: "Temperature",
     wmsLayer: "MODIS_Terra_L3_Land_Surface_Temp_Monthly_Day",
     sourcePlain: "NASA Terra satellite, monthly",
     dataset: {
       shortName: "MOD11C3",
       version: "061",
       doi: "10.5067/MODIS/MOD11C3.061",
       title: "MODIS/Terra LST/Emissivity Monthly L3 Global 0.05Deg CMG",
     },
     wmts: { set: "2km", maxLevel: 5, ext: "png", cellDegrees: 0.05 },
     start: { year: 2000, month: 3 },
     latest: { year: 2026, month: 7 },
     description: "Daytime clear-sky land-surface temperature (MODIS/Terra).",
   },
   ```

   Field notes:

   - `label` is the scientific name used in citations and probe CSVs. The
     everyday picker name lives in `PLAIN_LAYER_NAMES` (step 6).
   - `sourcePlain` is the short source line under the timeline. Keep product
     codes out of it.
   - `dataset` is the cited product: short name, version, DOI, and CMR title.
     Resolve those from GIBS layer metadata and CMR. Do not guess a DOI.
   - `wmts` is the tile-matrix set (`set`), finest published level
     (`maxLevel`), and image extension (`png` or `jpg`). Set `cellDegrees`
     when the source grid is coarser than the published pyramid, so zooming
     stops at one cell per texel. See [`src/lib/tiles.ts`](../src/lib/tiles.ts).
   - `latest` is the compiled newest month. Boot can extend a rolling product
     from this pin (step 11).
   - `unpublished` lists months inside `[start, latest]` that the product
     skipped. Use land cover's annual gaps the same way if GIBS omits years.

   Cadence and special layers:

   - Annual products set `cadence: "annual"`. Land cover (`landcover`) is the
     example: one timeline entry per year, addressed as January 1st.
   - A yearly map with only a few published years still uses annual cadence.
     Night lights (`nightlights`) is the example: set `closed: true`, list the
     unpublished years in `unpublished`, and the timeline offers 2012 and 2016
     only. See the `nightlights` entry in
     [`src/lib/timeline.ts`](../src/lib/timeline.ts) and the
     "annual cadence (night lights)" tests in
     [`src/lib/timeline.test.ts`](../src/lib/timeline.test.ts). Prefetch warms
     the other published year, not 2013, 2014, or 2015.
   - A daily product keeps the catalog dates on the month and puts the day
     rule in a helper. Rain and snow (`precip`) is the example: the last 60
     days step day by day in
     [`src/lib/rainTimeline.ts`](../src/lib/rainTimeline.ts). Older dates stay
     the first day of that month.
   - A monthly timeline over a daily class map also keeps catalog dates on
     the month and puts the day rule in a helper. Surface water (`water`) is
     the example: each offered month asks for one real day near mid-month,
     falls back to another usable day in that month when the 15th is blank,
     and omits months whose maps are empty. See
     [`src/lib/waterTimeline.ts`](../src/lib/waterTimeline.ts) and
     [`src/lib/waterTimeline.test.ts`](../src/lib/waterTimeline.test.ts).
   - Static products set `static: true`. Terrain (`terrain`) is the example:
     one image, no TIME parameter.
   - Class-coded products set `categorical: true`. Land cover is the annual
     example. Surface water is the monthly example: the legend uses the
     official GIBS classes (Open Water, Partial Surface Water, Snow/Ice,
     Cloud, and Not Water), and the probe has no numeric series.

4. **Register it** in `LAYER_ORDER` (same file) so the selector shows it.
   Keep `LAYER_ORDER` grouped in `CATEGORY_ORDER`.

5. **Add the About copy** in [`src/lib/layerAboutCopy.ts`](../src/lib/layerAboutCopy.ts).
   `LAYER_ABOUT` is a `Record<LayerId, AboutCopy>`, so typecheck fails until
   the new id has a title, lead, body, and source line.

6. **Add the everyday names** in [`src/lib/plainLanguage.ts`](../src/lib/plainLanguage.ts):
   `PLAIN_LAYER_NAMES` and `PLAIN_LAYER_SUBTITLES`. Put the id in either
   `FRONT_LAYERS` or `MORE_LAYERS`. The unit test requires those two lists
   together to cover every `LAYER_ORDER` id exactly once.

   Optional: **Make it easy to find.** Many visitors open a layer from the
   "What do you want to see?" picture cards or from an everyday search,
   without using the picker. To put the new layer on that card list, add an
   entry to `VIEW_CARDS` in [`src/ui/viewCards.ts`](../src/ui/viewCards.ts).
   `VIEW_CARDS` order matters. Only the first `FRONT_VIEW_COUNT` cards show
   on a laptop before More views, so most new layers should be appended
   after the lead cards: Satellite photo, Greenery, Rain & snow, and Night
   lights. Give it a `thumbnailLayer` and a short plain `blurb` of two to
   four words, like "Where it fell today". `thumbnailTime` in that
   file picks the GetMap date: most layers use June 2024, and a layer with
   only a few published years needs its own date (night lights uses 2016).
   A daily swath map such as surface water needs a close preview and a day
   that actually paints the showcase lake, because a world picture of that
   layer is mostly empty strips.
   Cover the card in
   [`src/ui/viewCards.test.ts`](../src/ui/viewCards.test.ts). Add everyday
   phrases to `LAYER_PHRASES` in
   [`src/lib/search/intents.ts`](../src/lib/search/intents.ts), for example
   "earth at night" or "where is it raining today", and add the matching
   cases to
   [`src/lib/search/intents.test.ts`](../src/lib/search/intents.test.ts).
   Helpful fly-to views live in
   [`src/lib/search/topicFly.ts`](../src/lib/search/topicFly.ts). Empty-field
   suggestions live in
   [`src/lib/search/smartSuggest.ts`](../src/lib/search/smartSuggest.ts).
   `FRONT_LAYERS` order controls which layers lead the phone layer list.
   Night lights now comes before surface water. The rest sit behind More.

7. **Add the legend** in [`src/lib/legend.ts`](../src/lib/legend.ts). Continuous
   layers use a gradient sampled from the GIBS colormap. Categorical layers
   use `kind: "classes"` swatches, following land cover or surface water.
   Surface water uses the official GIBS class names and colours. Terrain's
   legend is a relative dark-to-bright ramp with no physical units.

8. **Add the probe scale** in [`src/lib/probe.ts`](../src/lib/probe.ts).
   `PROBE_SCALES` is exhaustive. A calibrated layer records the physical
   `min`, `max`, and `unit` from the GIBS colormap. A relative or categorical
   layer can follow terrain or land cover (`calibrated: false`). If the layer
   is calibrated, also add its colormap document name to `COLORMAP_DOCS` in
   [`src/lib/colormap.ts`](../src/lib/colormap.ts) and refresh the pinned ramp
   with `node scripts/snapshot-colormaps.mjs` so
   [`src/lib/gibsColormaps.json`](../src/lib/gibsColormaps.json) stays in
   step.

9. **State how the citation is read** in
   [`src/lib/citedDatasetReadout.ts`](../src/lib/citedDatasetReadout.ts).
   `LAYER_READOUT` is exhaustive. Use `"ramp-inverted"` for a physical
   colormap inversion, `"relative-ramp"` for a fraction of scale (terrain),
   `"classes"` for a classification (land cover), or `"imagery-only"` when
   no value is read.

10. **Add the compare one-liners.** `npm run typecheck` requires a speech
    entry in [`src/lib/placeCompare.ts`](../src/lib/placeCompare.ts) (`SPEECH`
    is `Record<LayerId, Speech>`). Add the one-liner and otherwise leave that
    feature alone. [`src/lib/compareClimate.ts`](../src/lib/compareClimate.ts)
    keeps `SCALED_SPEECH` as a partial map and falls back to "value" /
    "higher" / "lower"; add a noun line when the layer has a natural
    comparison sentence.

11. **Add a freshness family** in [`src/lib/freshness.ts`](../src/lib/freshness.ts)
    when the product publishes new months on its own schedule. Land cover and
    terrain stay out of that list: the annual pin is cheaper to bump by hand,
    and a static map has no rolling end. A daily product that does not fit
    the monthly helper should pin `latest` honestly rather than forcing a
    family.

12. **Document the source** in [`DATA_SOURCES.md`](../DATA_SOURCES.md) and in
    the README citation table. `src/lib/citing-docs.test.ts` fails if a cited
    DOI is missing from the README.

13. **Add a unit test** in `src/lib/timeline.test.ts` if the layer has special
    handling (annual cadence, a closed record with only a few published years,
    a static map, unpublished gaps, a daily TIME rule, or a monthly pick from
    a daily class map). Night lights is covered in the "annual cadence (night
    lights)" tests. A daily layer keeps its day list in a helper and tests
    that helper, the way [`src/lib/rainTimeline.ts`](../src/lib/rainTimeline.ts)
    and `src/lib/rainTimeline.test.ts` do. Surface water keeps its mid-month
    day, fallbacks, and omitted blank months in
    [`src/lib/waterTimeline.ts`](../src/lib/waterTimeline.ts) and
    `src/lib/waterTimeline.test.ts`. Keep that logic pure.

14. Run `npm run typecheck`, then `npm run dev`, pick the new layer, and
    scrub. The selector, prefetch, and scrubbing follow the catalog.

The weekly contract suite (`npm run test:contract`) is network-touching and
is not part of `npm run verify`. After a calibrated layer lands, that suite
re-checks live GIBS colormaps, citations, and catalog metadata. A first PR
still needs the offline checks in the list below.

> Tip: if the layer needs a non-default resolution or date convention, keep
> that logic next to the catalog and cover it with a unit test. Rain's
> day-by-day stretch lives in [`src/lib/rainTimeline.ts`](../src/lib/rainTimeline.ts).
> Surface water's mid-month day lives in
> [`src/lib/waterTimeline.ts`](../src/lib/waterTimeline.ts).

---

## B) Add a new map overlay (e.g. tectonic plates, protected areas)

Overlays are self-contained classes implementing the `MapOverlay` interface in
[`src/overlays/types.ts`](../src/overlays/types.ts):

```ts
export interface MapOverlay {
  readonly id: string;
  readonly label: string;
  readonly icon: string; // inline SVG (see src/ui/icons.ts)
  readonly object: THREE.Object3D;
  readonly defaultOn?: boolean;
  ensureLoaded?(): Promise<void>; // lazy data fetch on first enable
}
```

Steps:

1. **Create `src/overlays/MyOverlay.ts`.** Build a Three.js object (lines, points,
   a mesh). Use `latLngToVector3(lat, lon, radius)` from `src/lib/geo.ts` to place
   things on the globe — pick a radius just above the base (≈1.001–1.004) to layer
   cleanly. If it loads remote data, fetch it via `fetchJson` from `src/lib/net.ts`
   inside `ensureLoaded()`.
2. **Add an icon** to `src/ui/icons.ts` (a small inline SVG).
3. **Register it** in the `overlays` array in [`src/main.ts`](../src/main.ts).
   The toolbar, lazy-loading, and toggling are wired automatically. Overlays
   without a `group` land in **Map details**. Live feeds use `group: "live"`.
4. **Bundle data** if needed: drop a slimmed file in `public/data/` (and, ideally,
   extend `scripts/prepare-data.mjs` so it's reproducible). Keep files small.
5. **Attribute the source** in [`DATA_SOURCES.md`](../DATA_SOURCES.md) and the
   in-app footer if it's a new provider.

Look at `BordersOverlay` (fetched GeoJSON → lines), `CitiesOverlay` (points),
and `OceanCurrentsOverlay` (named flows) as references. `GraticuleOverlay` is
pure geometry in the tree; it is not registered in the toolbar today.

---

## Checklist before opening the PR

- [ ] `npm run lint && npm run typecheck && npm run test && npm run build` pass.
- [ ] Data source is open and attributed in `DATA_SOURCES.md` and the README
      citation table.
- [ ] Commits are signed off (`git commit -s`).

Thank you for widening what RoamingEye can show the world. 🌍
