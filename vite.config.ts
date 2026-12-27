/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import pkg from "./package.json";
import { ANALYTICS_ENABLED } from "./src/analytics/config.ts";
import { chunkReloadSource } from "./src/boot/chunkReload.ts";

// 3d-tiles-renderer resolves to its ES sources rather than its prebuilt bundles,
// so the fixes in patches/ (applied by patch-package on install) take effect.
// Its sources self-import package subpaths, so every export is aliased; each
// export's .d.ts sits beside its .js source.
const tilesPkg = resolve(import.meta.dirname, "node_modules/3d-tiles-renderer");
const tilesExports = JSON.parse(
  readFileSync(`${tilesPkg}/package.json`, "utf8")
).exports as Record<string, { types?: string }>;
const tilesAliases = Object.entries(tilesExports)
  .filter(([, e]) => typeof e?.types === "string")
  .map(([key, e]) => ({
    // Anchor an exact export. Backslash is escaped too: a key must not be
    // able to widen the pattern (CodeQL js/incomplete-sanitization).
    find: new RegExp(
      `^3d-tiles-renderer${key.slice(1).replace(/[\\/.]/g, "\\$&")}$`
    ),
    replacement: resolve(tilesPkg, e.types!.replace(/\.d\.ts$/, ".js")),
  }))
  .filter(({ replacement }) => existsSync(replacement));

export default defineConfig({
  // Serve from a subpath when deploying (e.g. GitHub Pages project sites live
  // at /<repo>/). Dev and tests keep the root default.
  base: process.env.DEPLOY_BASE || "/",
  // The running app knows its own version — stamped into CSV/PNG exports so
  // research artifacts stay traceable to the software that produced them
  // (FAIR4RS R1.2). Single source of truth: package.json.
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    // Inlined from src/analytics/config.ts so the entry chunk can skip the
    // analytics chunk while the beacon token is empty, without a shared file
    // that every visit would download.
    __ANALYTICS_ENABLED__: JSON.stringify(ANALYTICS_ENABLED),
  },
  plugins: [
    {
      // Classic script in the head, before the module graph. A stale lazy
      // chunk asks Vite to fire vite:preloadError; this reloads once.
      name: "chunk-reload",
      transformIndexHtml: {
        order: "pre",
        handler() {
          return [
            {
              tag: "script",
              injectTo: "head-prepend",
              children: chunkReloadSource(),
            },
          ];
        },
      },
    },
    {
      // A classic script, not a module: Vite would otherwise fold it into the
      // main graph, which cannot run until three.js has downloaded.
      name: "globe-image-preload",
      transformIndexHtml: {
        order: "pre",
        async handler() {
          // Loaded here, not at the top of the config, so test runs do not
          // pull the layer catalog through the config loader.
          const { globePreloadSource } =
            await import("./src/boot/globePreloadScript.ts");
          return [
            {
              tag: "script",
              injectTo: "head-prepend",
              children: globePreloadSource(),
            },
          ];
        },
      },
    },
  ],
  resolve: { alias: tilesAliases },
  // Pre-bundling would read the prebuilt bundles and skip the patched sources.
  // three is excluded too, or the patched sources would import a second copy.
  optimizeDeps: { exclude: ["3d-tiles-renderer", "three"] },
  server: {
    host: true, // expose on the local network so you can test on a phone
    port: 5173,
  },
  build: {
    // Science notes, the chart panel, the hover readout, and the freshness
    // probe are not part of the first picture. Dynamic import still lists
    // them as dependencies Vite would otherwise preload.
    modulePreload: {
      resolveDependencies(_filename, deps) {
        // Chunks the first globe does not evaluate. A static dependency of
        // the entry must stay in this list's complement: dropping its
        // preload makes the entry wait a round trip before it can run.
        const later = [
          "science-",
          "probeChart-",
          "HoverInspector-",
          "freshness-",
          "EarthquakesOverlay-",
          "earthquakeCard-",
          "quakeGlow-",
          "DataDelayNotice-",
          "quakeMarkers-",
          "markerPick-",
          "nearestCity-",
          "TiledImageryOverlay-",
          "tiles-",
          "CompareControls-",
          "CompareController-",
          "ShareButton-",
          "StudyChip-",
          "terrainContext-",
          "countryIndex-",
          "panelFocus-",
          "myPlaces",
          "surprise-",
          "openTours-",
          "haloLines-",
          "happeningNow",
          "cinema",
          "postcard",
          "shareBoot",
          "shareSheet",
          "countries",
          "whereToGo",
          "features/wonders",
          "wonders-",
          "worldClocks",
          "extremes",
          "aurora",
          "guessWhere",
          "comparePlaces",
          "ComparePlacesCard",
          "discoverFeatures",
          "discoverBoot",
          "discoverViews",
          "dayNightBoot",
          "dayNightPanel",
        ];
        return deps.filter((dep) => {
          if (later.some((name) => dep.includes(name))) return false;
          // Storms, fires, and the ocean name are fetched after the picture.
          // Listing them on the first script is what grew that file.
          // "load-" would also match preload-helper, so the slash stays.
          return !/\/(?:fallback|ocean|load)-[^/]+\.js$/.test(dep);
        });
      },
    },
    // three.js alone minifies past vite's 500 kB default; 600 keeps the
    // warning meaningful (it fires again if the vendor chunk keeps growing).
    chunkSizeWarningLimit: 600,
    rolldownOptions: {
      // rolldown >=1.2.5 defaults chunk optimization on, which hoists modules
      // shared by lazy panels into the entry chunk (+35 kB gzip, past the app
      // budget). Keep lazy-only code in lazy chunks so first paint stays lean.
      experimental: {
        chunkOptimization: false,
      },
      output: {
        // Isolate three.js (the bulk of the bundle) into its own long-cached
        // chunk, so app-code changes don't re-download the renderer.
        // Budgets enforced post-build by scripts/check-bundle-size.mjs.
        advancedChunks: {
          groups: [
            // three's core, plus OrbitControls, which the first frame uses.
            // A higher priority than tiles-extras so OrbitControls is not
            // swept into the lazy addon chunk.
            {
              name: "three",
              priority: 30,
              test: /node_modules[\\/]three[\\/](?:(?!examples[\\/]).*|examples[\\/]jsm[\\/]controls[\\/]OrbitControls\.js$)/,
            },
            // GLTFLoader and the other three addons are imported only by the
            // lazy terrain globe. Captured before the terrain group, whose
            // default is to swallow dependencies, so they stay out of both
            // the eager three chunk and the terrain budget.
            {
              name: "tiles-extras",
              priority: 20,
              includeDependenciesRecursively: false,
              test: /node_modules[\\/]three[\\/]examples[\\/]/,
            },
            // The streamed terrain/imagery globe: vendor code, cached like three.
            // Named apart from src/lib/tiles.ts, which Vite also emits as a
            // chunk whose filename starts with "tiles-".
            {
              name: "terrain",
              priority: 10,
              test: /node_modules[\\/]3d-tiles-renderer[\\/]/,
            },
            {
              name: "buildings",
              priority: 12,
              // Street meshes only. Leaving this on pulled the WGS84 ellipsoid
              // into the same file, and the preload helper then rode along, so
              // the first frame downloaded building code it never draws.
              includeDependenciesRecursively: false,
              test: /src[\\/]scene[\\/]osmBuildings[\\/]/,
            },
            // Libraries the first frame reads (timeline, legend, quakes).
            // One file, and it is preloaded. They used to travel inside the
            // science chunk, which the entry had to finish before it could run,
            // and which the head deliberately does not preload.
            // waterTimeline stays here with timeline. If science swallows it,
            // records imports science and the aerosol scale is still undefined.
            {
              name: "records",
              priority: 8,
              includeDependenciesRecursively: false,
              test: /src[\\/]lib[\\/](timeline|timelineYearLabels|waterTimeline|net|lastGood|geojson|earthquakes|magnitudeScale|volcanoes|volcanoMorphology|volcanoTectonicSetting|probe|trend|anomalyBaselineDepth|legend|landCoverLegendNote|colormap|vegetationIndexRamp|vegetationIndexRenderedRange|landCover|landCoverPalette|doiLink|numerics|soilMoistureDepth|measuredInversion)\.ts$/,
            },
            // Probe notes and hover context. Not drawn on the first frame.
            // Dependencies stay with this group. Leaving them out split a
            // cycle across files, and the notes chunk then read a list before
            // it existed. The records group above has the higher priority, so
            // the timeline, the legend and the network helper stay in the
            // preloaded file instead of riding along here.
            // The head still skips preloading a science chunk (modulePreload
            // above) so a later probe does not compete with the first picture.
            {
              name: "science",
              priority: 4,
              includeDependenciesRecursively: true,
              test: /src[\\/](probe[\\/](ProbeSampler|scienceNotes)|lib[\\/](aerosolLoading|averagedRampCensoring|briefValueUncertainty|coverageAdequacy|gldasRampSaturation|lstRampCensoring|marineAveragedSstCensoring|marineCoverage|plateBoundaryHover|plates|probeRetrievalFailure|seawaterFreezingPoint|seismicFixedDepth|seismicNetworkGeometry|snowCover|snowCoverIllumination|spatialSupport|sstNativeSupport|sstObservingConstraints|sstRampCensoring|validation|vegetationObservingConstraints|volcanoContext))\.ts$/,
            },
          ],
        },
      },
    },
  },
  test: {
    // Unit tests run in Node — they cover pure logic (math/geo/data), not
    // rendering. See CONTRIBUTING.md for what is and isn't unit-testable here.
    environment: "node",
    // e2e/**/*.test.ts is the smoke-set guard and the imagery-fixture check.
    // scripts/**/*.test.mjs checks the sitemap and the head tags.
    // Playwright specs are *.spec.ts and stay out of Vitest.
    include: [
      "src/**/*.{test,spec}.ts",
      "e2e/**/*.test.ts",
      "scripts/**/*.test.mjs",
    ],
  },
});
