import type { PerspectiveCamera, Scene } from "three";
import type { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { GroundHit } from "../lib/groundPick";
import type { Bounds } from "../lib/imagery";
import { isAbortError } from "../lib/net";
import {
  formatLatLng,
  geodeticLatitude,
  globeLatitude,
  globePlaceAim,
  latLngToVector3,
} from "../lib/geo";
import { bboxOutline, lookupPlace, type GeoResult } from "../lib/geocoding";
import { flyToDistance } from "../lib/placeFrame";
import { bandShiftPx, boxFitsBand, distanceForBand } from "../lib/regionFrame";
import type { RegionSample } from "../lib/regionSamples";
import {
  formatRegionSize,
  REGION_CHECKING,
  REGION_LOAD_FAILED,
  regionChangeSentence,
  regionComparisonMonthsSettled,
  regionProgressSentence,
} from "../lib/regionSummary";
import {
  geometryBounds,
  isAreaGeometry,
  type GeoGeometry,
} from "../lib/geojson";
import {
  LAYERS,
  monthRangeForLayer,
  type LayerConfig,
  type LayerId,
  type YearMonth,
} from "../lib/timeline";
import { plainLayerName } from "../lib/plainLanguage";
import {
  HISTORY_LOAD_FAILED,
  historyProgressText,
  pointChartSubtitle,
  regionChartSubtitle,
  type DrawPhase,
} from "../lib/chartPlain";
import type { ProbeShare, SharedPlace, ViewState } from "../lib/viewState";
import { record } from "../analytics";
import {
  markerTapClaimed,
  welcomeInspectBlocked,
} from "../overlays/inspectTap";
import { createGlobeTapTracker } from "../place/globeTap";
import type { ProbeSampler } from "../probe/ProbeSampler";
import type { Announcer } from "../ui/Announcer";
import type { LocationHighlight } from "../scene/LocationHighlight";
import type { ProbePanel } from "../ui/ProbePanel";
import { RegionButton } from "../ui/RegionButton";
import { DrawRegionCard } from "../ui/drawRegionCard";
import {
  clearDrawRegionSummaryPlace,
  phoneSampleBand,
  placeDrawRegionChart,
} from "../ui/drawRegionLayout";
import { hideWelcomeIfOpen } from "../ui/hideWelcome";
import type { RegionDrawer } from "../scene/RegionDrawer";

/**
 * Point charts and Draw region.
 *
 * This chunk is not part of the first globe. The draw button fills in when
 * it arrives, and the ready flag waits so a click on that button still lands.
 */

const NO_TIME_SERIES =
  "This layer has no time dimension: pick a monthly layer to chart a series.";
const NO_NUMERIC_SERIES =
  "This layer shows classes, not a measurement: there is no numeric series to chart.";

export interface ProbeHost {
  canvas: HTMLCanvasElement;
  camera: PerspectiveCamera;
  scene: Scene;
  controls: OrbitControls;
  probeEl: HTMLElement;
  announcer: Announcer;
  highlight: LocationHighlight;
  initialView: ViewState;
  readonly currentLayer: LayerId;
  readonly months: readonly YearMonth[];
  readonly currentIndex: number;
  readonly firstLoadDone: boolean;
  readonly sharedPlace: SharedPlace | undefined;
  readonly placeGeneration: number;
  chartedPlace: GeoResult | undefined;
  probeShare: ProbeShare | undefined;
  regionDrawer: RegionDrawer | undefined;
  closeProbe: (() => void) | undefined;
  chartPlace: ((result: GeoResult) => void) | undefined;
  onStudyPhoto: ((open: boolean) => void) | undefined;
  setStatus(text: string): void;
  setTerrainSampling(active: boolean): void;
  pauseHistoryPrefetch?(on: boolean, holdSharpTiles?: boolean): void;
  releaseCloseUpTiles?(): void;
  exitStudyRegion(): void;
  openDrawnStudy(bounds: Bounds): void;
  scheduleHashSync(): void;
  clearSharedSearch(): void;
  readonly foldHudForOverlay: (() => void) | null;
  flyToView(lat: number, lon: number, distance: number): void;
  cameraDistance(): number;
  adoptSearchResult(result: GeoResult, fromUser: boolean): void;
  runPlaceInsights(result: GeoResult): void;
  resultFromSharedPlace(
    place: SharedPlace,
    geometry: GeoGeometry | null
  ): GeoResult;
  pickViewGround(ndcX: number, ndcY: number): GroundHit | null;
  aimLatLon(): { lat: number; lon: number };
  currentGroundRadius(): number;
  currentShareUrl(): string;
}

export function mountProbeChart(host: ProbeHost): Promise<void> {
  const PROBE_IMAGE = { width: 1024, height: 512 }; // = preview size → HTTP cache hits
  let probeAbort: AbortController | undefined;
  let probeTarget: { lat: number; lon: number } | undefined;
  /** The region sample that paused globe prefetch. A later point probe is not that owner. */
  let historyPauseOwner: AbortController | undefined;

  const releaseHistoryPause = (): void => {
    if (!historyPauseOwner) return;
    historyPauseOwner = undefined;
    host.pauseHistoryPrefetch?.(false);
  };

  // The basemap's tile queue shares the browser with this sample. Hold it
  // for the life of the request, and only the sample that still owns the
  // panel may release it: a newer probe has already taken the hold.
  const whileSampling = <T>(
    abort: AbortController,
    work: Promise<T>
  ): Promise<T> => {
    host.setTerrainSampling(true);
    const release = (): void => {
      if (probeAbort === abort) host.setTerrainSampling(false);
    };
    return work.then(
      (value) => {
        release();
        return value;
      },
      (err: unknown) => {
        release();
        throw err;
      }
    );
  };

  // The year sentence is silent. Announcing every change would queue a
  // screen reader behind the reading the visitor actually asked for.
  function trackHistory(months: YearMonth[]): {
    onValue: (index: number, value: number | null) => void;
    onProgress: (done: number, total: number) => void;
  } {
    const settled = new Array<boolean>(months.length).fill(false);
    let lastDraw = 0;
    return {
      onValue: (index, value) => {
        panel.setValue(index, value);
        if (index >= 0 && index < settled.length) settled[index] = true;
      },
      onProgress: (done, total) => {
        panel.setStatus(historyProgressText(months, settled), {
          announce: false,
          busy: true,
        });
        const now = performance.now();
        if (now - lastDraw > 150 || done === total) {
          lastDraw = now;
          panel.refresh();
        }
      },
    };
  }

  // Drawn study regions (the #26 flagship): arm via the "Draw region"
  // button, drag a box on the globe, and its monthly mean charts in the
  // probe panel. OrbitControls pauses while the drawer owns the drag.
  const drawEl = document.querySelector<HTMLElement>("#draw");
  let regionButton: RegionButton | undefined;
  // Assigned together on the first probe or draw. The flag is what callers
  // test; the values stay unset until that load finishes.
  let probeToolsReady = false;
  let panel!: ProbePanel;
  let sampler!: ProbeSampler;
  let drawer: RegionDrawer | undefined;
  let notes!: typeof import("../probe/scienceNotes");
  let probeToolsPromise: Promise<void> | undefined;
  let drawerPromise: Promise<void> | undefined;

  function ensureDrawer(): Promise<void> {
    if (drawer) return Promise.resolve();
    drawerPromise ??= (async () => {
      const globe = host.canvas;
      if (!globe) return;
      const { RegionDrawer: Drawer } = await import("../scene/RegionDrawer");
      const next = new Drawer(globe, host.camera, {
        onModeChange: (armed) => {
          host.controls.enabled = !armed;
          regionButton?.setActive(armed);
          if (armed) showDrawBanner("ready");
          if (armed) globe.focus();
        },
        onComplete: (bounds) => {
          drawPlaceLabel = "The area you drew";
          sampleFrame = null;
          sampleFrameToken += 1;
          host.pauseHistoryPrefetch?.(true, true);
          host.setTerrainSampling(true);
          runRegionProbe(bounds);
        },
        onTooSmall: () => showDrawBanner("too-small"),
        groundRadius: () => host.currentGroundRadius(),
      });
      drawer = next;
      host.regionDrawer = next;
      host.scene.add(next.object);
    })();
    return drawerPromise;
  }

  // Arming has to be synchronous: Enter on the draw button moves focus to
  // the globe before the next key, which is the second corner.
  const drawerReady = ensureDrawer();

  function ensureProbeTools(): Promise<void> {
    if (probeToolsReady) return Promise.resolve();
    probeToolsPromise ??= (async () => {
      const [panelMod, samplerMod, notesMod] = await Promise.all([
        import("../ui/ProbePanel"),
        import("../probe/ProbeSampler"),
        import("../probe/scienceNotes"),
        ensureDrawer(),
      ]);
      notes = notesMod;
      const probeRoot = host.probeEl;
      if (!probeRoot) return;
      panel = new panelMod.ProbePanel(
        probeRoot,
        () => {
          probeAbort?.abort();
          releaseHistoryPause();
          host.probeShare = undefined;
          host.chartedPlace = undefined;
          // The reader closed the chart, so the link should stop reproducing it.
          // A layer switch closes the panel too, but that path does not come
          // through here: it reopens the same place on the new layer.
          host.clearSharedSearch();
          drawer?.clear();
          hideDrawBanner();
          host.scheduleHashSync();
        },
        // Mode toggle (point ↔ area) re-samples the same location.
        () => {
          if (probeTarget) runProbe(probeTarget.lat, probeTarget.lon);
        },
        (message) => host.announcer.announce(message)
      );
      sampler = new samplerMod.ProbeSampler(PROBE_IMAGE);
      host.onStudyPhoto = (open) => {
        if (open) panel.foldForPhoto();
        else panel.unfoldPhoto();
      };
      probeToolsReady = true;
    })();
    return probeToolsPromise;
  }

  const coarseDraw = (): boolean =>
    window.matchMedia("(pointer: coarse), (max-width: 540px)").matches;

  let drawPlaceLabel = "The area you drew";
  let sampleFrame: {
    bounds: Bounds;
    distance: number;
  } | null = null;
  let sampleFrameToken = 0;

  const drawCard = new DrawRegionCard({
    onClose: () => closeDrawCard(),
    onSample: (sample) => pickSample(sample),
  });

  function showDrawBanner(phase: DrawPhase, keyboard = false): void {
    hideWelcomeIfOpen();
    drawCard.showDraw(phase, coarseDraw(), keyboard);
  }

  function hideDrawBanner(): void {
    drawCard.hide();
    document.getElementById("app")?.classList.remove("is-draw-summary");
    panel?.clearRegionSummary();
    clearDrawRegionSummaryPlace();
  }

  function regionIsOpen(): boolean {
    return (
      drawCard.isOpen() ||
      drawer?.active === true ||
      document.getElementById("app")?.classList.contains("is-draw-summary") ===
        true
    );
  }

  function typingInField(event: KeyboardEvent): boolean {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return false;
    if (target.isContentEditable) return true;
    return Boolean(
      target.closest("input, textarea, select, [contenteditable='true']")
    );
  }

  function anotherPanelOnTop(): boolean {
    if (document.querySelector(".actions__menu:not([hidden])")) return true;
    if (document.querySelector(".search.is-open")) return true;
    if (document.querySelector(".search__results.is-open")) return true;
    const dialogs = document.querySelectorAll('[role="dialog"]');
    for (const node of dialogs) {
      if (!(node instanceof HTMLElement)) continue;
      if (node.classList.contains("draw-banner") || node.id === "probe-panel") {
        continue;
      }
      if (node.hidden || node.getAttribute("aria-hidden") === "true") continue;
      const style = window.getComputedStyle(node);
      if (style.display === "none" || style.visibility === "hidden") continue;
      if (node.getBoundingClientRect().width < 1) continue;
      return true;
    }
    return false;
  }

  function closeDrawCard(): void {
    probeAbort?.abort();
    releaseHistoryPause();
    drawer?.setArmed(false);
    drawer?.clear();
    sampleFrame = null;
    sampleFrameToken += 1;
    hideDrawBanner();
    if (panel?.isOpen) panel.close();
    host.probeShare = undefined;
    host.chartedPlace = undefined;
    host.controls.enabled = true;
    regionButton?.setActive(false);
    host.scheduleHashSync();
  }

  function startDrawAgain(): void {
    probeAbort?.abort();
    releaseHistoryPause();
    drawer?.clear();
    if (panel?.isOpen) panel.close();
    host.probeShare = undefined;
    host.exitStudyRegion();
    host.scheduleHashSync();
    drawPlaceLabel = "The area you drew";
    sampleFrame = null;
    sampleFrameToken += 1;
    if (drawer) {
      drawer.setArmed(true);
      return;
    }
    void ensureDrawer().then(() => drawer?.setArmed(true));
  }

  function pickSample(sample: RegionSample): void {
    drawPlaceLabel = sample.title;
    drawer?.setArmed(false);
    regionButton?.setActive(false);
    host.controls.enabled = true;
    const distance = Math.max(
      flyToDistance([
        sample.bounds.south,
        sample.bounds.north,
        sample.bounds.west,
        sample.bounds.east,
      ]),
      1.55
    );
    sampleFrame = { bounds: sample.bounds, distance };
    const frameToken = ++sampleFrameToken;
    // Hold sharp tiles and start the month reads before the fly-to, so the
    // landing picture does not sit in front of the first history months.
    host.pauseHistoryPrefetch?.(true, true);
    host.setTerrainSampling(true);
    host.flyToView(globeLatitude(sample.lat), sample.lon, distance);
    runRegionProbe(sample.bounds);
    void ensureDrawer().then(() => {
      if (frameToken !== sampleFrameToken) return;
      drawer?.show(sample.bounds);
    });
  }

  function showRegionSummary(bounds: Bounds, sentence = REGION_CHECKING): void {
    hideWelcomeIfOpen();
    const app = document.getElementById("app");
    app?.classList.remove("is-draw-card");
    app?.classList.add("is-draw-summary");
    drawCard.hide();
    panel.setRegionSummary(
      drawPlaceLabel,
      formatRegionSize(bounds),
      sentence,
      () => startDrawAgain(),
      drawPlaceLabel !== "The area you drew"
    );
    placeDrawRegionChart();
    scheduleSampleFrame();
  }

  function setRegionSentence(sentence: string): void {
    panel.setRegionSentence(sentence);
    placeDrawRegionChart();
    scheduleSampleFrame();
  }

  function phoneDrawLayout(): boolean {
    return window.matchMedia("(max-width: 540px), (max-height: 460px)").matches;
  }

  function scheduleSampleFrame(): void {
    if (!sampleFrame || !phoneDrawLayout()) return;
    const token = ++sampleFrameToken;
    void frameSampleOnPhone(token);
  }

  async function frameSampleOnPhone(token: number): Promise<void> {
    await waitForCameraSettle();
    if (token !== sampleFrameToken || !sampleFrame) return;
    placeDrawRegionChart();
    await nextFrame();
    if (token !== sampleFrameToken || !sampleFrame) return;
    for (let pass = 0; pass < 2; pass++) {
      const band = phoneSampleBand();
      const box = projectBounds(sampleFrame.bounds);
      if (!band || !box || boxFitsBand(box, band)) return;
      const distance = distanceForBand(
        box.bottom - box.top,
        band.bottom - band.top,
        host.cameraDistance()
      );
      const shift = bandShiftPx(box, band);
      const rect = host.canvas.getBoundingClientRect();
      const aimY = Math.min(
        rect.height - 8,
        Math.max(8, rect.height / 2 + shift)
      );
      const ndcY = -((aimY / Math.max(rect.height, 1)) * 2 - 1);
      const hit = host.pickViewGround(0, ndcY);
      if (!hit) return;
      host.flyToView(
        globeLatitude(hit.place.lat),
        hit.place.lon,
        Math.max(distance, sampleFrame.distance)
      );
      await waitForCameraSettle();
      if (token !== sampleFrameToken || !sampleFrame) return;
      placeDrawRegionChart();
      await nextFrame();
    }
  }

  function projectBounds(
    bounds: Bounds
  ): { top: number; bottom: number } | null {
    const rect = host.canvas.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return null;
    host.camera.updateMatrixWorld();
    const radius = host.currentGroundRadius();
    const corners: Array<[number, number]> = [
      [bounds.south, bounds.west],
      [bounds.south, bounds.east],
      [bounds.north, bounds.west],
      [bounds.north, bounds.east],
    ];
    let top = Infinity;
    let bottom = -Infinity;
    for (const [lat, lon] of corners) {
      const point = latLngToVector3(globeLatitude(lat), lon, radius).project(
        host.camera
      );
      if (point.z > 1) return null;
      const y = rect.top + (-point.y * 0.5 + 0.5) * rect.height;
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
    if (!Number.isFinite(top) || !Number.isFinite(bottom)) return null;
    return { top, bottom };
  }

  function waitForCameraSettle(): Promise<void> {
    return new Promise((resolve) => {
      let last = host.camera.position.clone();
      let stable = 0;
      const started = performance.now();
      const tick = (): void => {
        const moved = host.camera.position.distanceTo(last) > 1e-4;
        last = host.camera.position.clone();
        stable = moved ? 0 : stable + 1;
        if (stable >= 8 || performance.now() - started > 4000) {
          resolve();
          return;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }

  function nextFrame(): Promise<void> {
    return new Promise((resolve) => {
      requestAnimationFrame(() => resolve());
    });
  }

  if (drawEl) {
    regionButton = new RegionButton(drawEl, (on) => {
      if (!on) {
        closeDrawCard();
        return;
      }
      drawPlaceLabel = "The area you drew";
      if (drawer) {
        drawer.setArmed(true);
        return;
      }
      void ensureDrawer().then(() => drawer?.setArmed(true));
    });
  }
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (!regionIsOpen()) return;
    if (typingInField(e) || anotherPanelOnTop()) return;
    e.preventDefault();
    closeDrawCard();
  });
  window.addEventListener("resize", () => {
    if (document.getElementById("app")?.classList.contains("is-draw-summary")) {
      placeDrawRegionChart();
    }
  });

  host.closeProbe = () => {
    probeAbort?.abort();
    releaseHistoryPause();
    host.probeShare = undefined;
    host.chartedPlace = undefined;
    drawer?.setArmed(false);
    drawer?.clear();
    hideDrawBanner();
    panel?.close();
  };

  /**
   * The on-demand chunk leg of a land-cover read, tagged so its failure can be
   * told apart from the sampler fetch beside it.
   *
   * Both legs of the `Promise.all` below can fail, but they are not the same
   * failure. The sampler fetch is an ordinary request a second probe re-issues
   * (measured: 2 attempts, then 4), so "check the connection and retry" is
   * honest for it. The chunk is a dynamic import. Chromium 156+ does not cache
   * a failed module fetch, so a later probe re-requests it there; Safari and
   * Firefox still keep the rejection for the life of the page, and a second
   * probe re-requests nothing. Reload is the remedy that works in every
   * browser, which is what the chunk message names.
   *
   * When both legs fail, `Promise.all` rejects with whichever lost the race;
   * either message then describes a real failure, and the sampler's advice is
   * the cheaper first move.
   */
  class ChunkLoadError extends Error {}

  const onDemand = <T>(chunk: Promise<T>): Promise<T> =>
    chunk.catch((err) => {
      throw new ChunkLoadError(String(err));
    });

  /**
   * Annual maps a land-cover point read compares, the probed year included.
   *
   * MCD12Q1 publishes one map a year, so a short trailing window costs a few
   * requests rather than a per-month series, and four maps is the shortest
   * window that can tell a class that held from one the maps disagree on.
   */
  const LAND_COVER_TENURE_WINDOW = 4;

  /** Published annual entries immediately before `ym`, oldest first. */
  const landCoverTenureHistory = (
    layer: LayerConfig,
    ym: YearMonth
  ): YearMonth[] => {
    // Read from the layer record, never a hardcoded span: the published years
    // move whenever MCD12Q1 gains a map or declares one unpublished.
    const record = monthRangeForLayer(layer);
    const index = record.findIndex(
      (entry) => entry.year === ym.year && entry.month === ym.month
    );
    const end = index === -1 ? record.length : index;
    return record.slice(Math.max(0, end - (LAND_COVER_TENURE_WINDOW - 1)), end);
  };

  /**
   * Read the IGBP class at a point on the class-coded land-cover layer.
   *
   * Class codes are categorical, so the pixels are decoded through the source
   * palette and counted: never inverted through a colormap or averaged. The
   * panel reports the most frequent sampled class with its pixel count and the
   * cited MCD12Q1 record it came from.
   */
  const readLandCoverClass = (
    layer: LayerConfig,
    ym: YearMonth,
    lat: number,
    lon: number,
    mode: "point" | "area",
    abort: AbortController
  ): void => {
    panel.setStatus("Reading land-cover class…");
    // The class tables and decoder load on demand: only this one layer needs
    // them, and the entry chunk's budget is shared with everything else.
    Promise.all([
      sampler.sampleRenderedPixels(layer, ym, lat, lon, {
        mode,
        signal: abort.signal,
      }),
      onDemand(import("../probe/landCoverClassRead")),
    ])
      .then(([pixels, { readLandCoverClassText, landCoverTenureClause }]) => {
        if (abort.signal.aborted) return;
        const reading = readLandCoverClassText(pixels, ym.year);
        panel.setStatus(reading);

        // Earlier maps are a second, failure-tolerant pass. The class the user
        // asked for is already on screen, so a year that will not load drops
        // out of the tenure count instead of replacing the reading with an
        // error: and the clause is appended to that same text, so arriving
        // late cannot clobber it.
        const history = landCoverTenureHistory(layer, ym);
        if (history.length === 0) return;
        void Promise.all(
          history.map((entry) =>
            sampler
              .sampleRenderedPixels(layer, entry, lat, lon, {
                mode,
                signal: abort.signal,
              })
              .then((earlier) => ({ year: entry.year, pixels: earlier }))
              .catch(() => null)
          )
        ).then((earlier) => {
          if (abort.signal.aborted) return;
          const clause = landCoverTenureClause([
            ...earlier.filter((entry) => entry !== null),
            { year: ym.year, pixels },
          ]);
          if (clause !== null) panel.setStatus(`${reading} ${clause}`);
        });
      })
      .catch((err) => {
        if (isAbortError(err)) return;
        console.warn("RoamingEye: land-cover class read failed", err);
        panel.setStatus(
          err instanceof ChunkLoadError
            ? "Reading the land-cover class failed: reload the page to try again."
            : "Reading the land-cover class failed: check the connection and retry."
        );
      });
  };

  // Same on-demand class tables as the point read, over the drawn box: a
  // region covers many source pixels, so the honest answer is the mix of
  // classes rather than one label.
  const readLandCoverRegion = (
    layer: LayerConfig,
    ym: YearMonth,
    bounds: Bounds,
    abort: AbortController
  ): void => {
    panel.setStatus("Reading land-cover classes…");
    Promise.all([
      sampler.sampleRenderedRegionPixels(layer, ym, bounds, {
        signal: abort.signal,
      }),
      onDemand(import("../probe/landCoverRegionRead")),
    ])
      .then(([{ pixels, sampling }, { readLandCoverRegionText }]) => {
        if (abort.signal.aborted) return;
        panel.setStatus(readLandCoverRegionText(pixels, ym.year, sampling));
      })
      .catch((err) => {
        if (isAbortError(err)) return;
        console.warn("RoamingEye: land-cover region read failed", err);
        panel.setStatus(
          err instanceof ChunkLoadError
            ? "Reading the land-cover classes failed: reload the page to try again."
            : "Reading the land-cover classes failed: check the connection and retry."
        );
      });
  };

  const runProbe = (lat: number, lon: number): void => {
    if (!probeToolsReady || !drawer) {
      void ensureProbeTools().then(() => runProbe(lat, lon));
      return;
    }
    const layer = LAYERS[host.currentLayer];
    const mode = panel.mode;
    // A point probe replaces a drawn history sample. Let the globe preview
    // load again, including when this layer has no chart to sample.
    releaseHistoryPause();
    probeAbort?.abort();
    probeTarget = { lat, lon };
    hideDrawBanner();
    host.chartedPlace = undefined; // a click replaces a place chart
    // The mode goes into the share hash with the coordinates: it selects which
    // statistic the series reports, and the CSV this same view stamps a
    // `view_url` into names that statistic in its own header.
    host.probeShare = { kind: "point", lat, lon, mode };
    drawer.clear(); // a point probe replaces any drawn-region chart
    sampleFrameToken += 1;
    host.exitStudyRegion();
    host.scheduleHashSync();
    const where = pointChartSubtitle(
      formatLatLng({ lat, lon }),
      mode === "area"
    );
    // MOD10CM maps snow from reflected sunlight, so a high-latitude record has
    // months it cannot have observed at all. Name them before the chart fills
    // in, so a polar-winter gap: or a filled dark-month value: is not read
    // as a snow measurement. Null, and free, everywhere equatorward of 63.3°.
    const darkness =
      layer.id === "snow" ? notes.snowIlluminationNote(lat) : null;
    // The panel yields the space on the way IN only: see foldHudForOverlay.
    const probeWasOpen = panel.isOpen;
    panel.open(
      plainLayerName(layer.id),
      darkness ? `${where} · ${darkness}` : where
    );
    if (!probeWasOpen) host.foldHudForOverlay?.();
    panel.setModeToggleVisible(true);
    if (layer.static) {
      panel.setStatus(NO_TIME_SERIES);
      return;
    }
    if (layer.categorical) {
      // No numeric series to chart: but the class at the point is a real,
      // citable observation, so read it instead of dead-ending. Only the IGBP
      // layer has a decodable palette here; any other class-coded layer keeps
      // the honest "nothing to chart" message rather than being read through
      // a palette that does not describe it.
      if (layer.id === "landcover") {
        const abort = (probeAbort = new AbortController());
        readLandCoverClass(
          layer,
          host.months[host.currentIndex],
          lat,
          lon,
          mode,
          abort
        );
        return;
      }
      panel.setStatus(NO_NUMERIC_SERIES);
      return;
    }

    const abort = (probeAbort = new AbortController());
    const probeMonths = monthRangeForLayer(layer);
    const scale = notes.PROBE_SCALES[layer.id];
    panel.beginSeries(probeMonths, scale, { layerId: layer.id, latitude: lat });

    whileSampling(
      abort,
      sampler.sample(layer, probeMonths, lat, lon, {
        mode,
        signal: abort.signal,
        ...trackHistory(probeMonths),
      })
    )
      .then(
        ({
          values,
          validFractions,
          transportFailureMonths,
          sourceImageDimensions,
        }) => {
          if (abort.signal.aborted) return;
          // An area mean over a coastal box averages only the pixels that
          // carried SST; say what share of the box those were. A point probe
          // has no share to report, so it passes none and stays silent. The
          // charted series comes too: a month the box returned nothing for
          // reports a zero share, and the mean never saw it.
          const sstSupportNote = notes.averagedSstSupportNote(
            layer.id,
            "sampled-area",
            values,
            mode === "area" ? validFractions : null
          );
          // The same question for the vegetation indices, whose undrawn pixels
          // are their lowest-index ones rather than a domain boundary: so the
          // share qualifies the direction of the mean, not just its extent.
          // Both layers pass through the same gate: no shares, no clause.
          // And the same question along the OTHER axis, which no vegetation mode
          // stated: that transparent below-ramp band drops whole MONTHS out of
          // the series too, so the statistics beside the chart cover the drawn
          // months alone: and because the surfaces it excludes are the
          // lowest-index ones, the mean reads high and the min is the lowest
          // drawn value rather than the record's. The share clause above already
          // names the mechanism for an averaged footprint, so this defers to it
          // and speaks for the point probe, which passes no shares and so had no
          // clause in any partial case at all. Same composition as the snow and
          // GLDAS pairs below.
          const vegetationSupportNote =
            notes.vegetationAveragedSupportNote(
              layer.id,
              "sampled-area",
              values,
              mode === "area" ? validFractions : null
            ) ?? notes.vegetationChartedRecordNote(layer.id, values);
          // And once more for snow, where the undrawn pixels are the percent-0
          // ones GIBS leaves transparent: so an area mean is the mean where
          // snow was drawn, and the undrawn share moves with the melt season
          // rather than sitting still. The place panel states this for one
          // month; the series did not. It also gives a snow-free box a reason
          // for its empty chart instead of "no data at this point".
          // And the same question along the OTHER axis, which no mode stated:
          // that transparent band drops whole MONTHS out of the series too, so a
          // seasonal point charts only the months that carried snow and the
          // statistics beside them are conditional on that. The share clause
          // above already names the mechanism for an averaged footprint, so this
          // defers to it and speaks for the point probe: which passes no shares
          // and so had no snow clause in any partial case at all.
          const snowSupportNote =
            notes.snowAveragedSupportNote(
              layer.id,
              "sampled-area",
              values,
              mode === "area" ? validFractions : null
            ) ?? notes.snowChartedRecordNote(layer.id, values);
          // And the two water-cycle layers, the last averaged ones charting a
          // bare mean. GLDAS is solved on land cells only, and its ramp discards
          // both the sub-zero fill and the open top bin, so an area mean covers
          // the drawn cells alone. Unlike snow's undrawn pixels: all at the low
          // end: the discarded set here holds the box's WETTEST cells too, so
          // the clause refuses the dry reading rather than damping a swing.
          // And the same question along the OTHER axis, which no mode stated for
          // either water-cycle layer: those three exclusions drop whole MONTHS
          // out of the series too, so the statistics beside the chart cover the
          // charted months alone: and because the discarded set includes any
          // month at or above the open top bin, the maximum need not be the
          // record's. The share clause above already names the mechanism for an
          // averaged footprint, so this defers to it and speaks for the point
          // probe, which passes no shares and so had no clause in any partial
          // case at all. Same composition as snow's pair, one line above.
          const gldasSupportNote =
            notes.gldasAveragedSupportNote(
              layer.id,
              "sampled-area",
              values,
              mode === "area" ? validFractions : null
            ) ?? notes.gldasChartedRecordNote(layer.id, values);
          // And air temperature, the last averaged layer charting a bare mean.
          // Nothing is missing by domain here: MERRA-2 spans land and ocean :
          // but its ramp is closed at BOTH ends and both open catch-alls are
          // dropped by the inversion, so a box holding polar-winter or
          // desert-summer cells averages the rest and reads as a mean of the box.
          // Unlike snow's undrawn pixels, all at the low end, the discarded set
          // here can hold the box's coldest and hottest cells at once, so the
          // clause refuses a cool reading and a warm one alike rather than
          // damping a swing.
          // And the same question along the OTHER axis, which no air-temperature
          // mode stated: those two open caps drop whole MONTHS out of the series
          // too, so the statistics beside the chart cover the charted months
          // alone: and because both discarded ends are physically reachable
          // monthly means, unlike GLDAS's nonphysical sub-zero fill, the record
          // is bracketed inward from both sides: the maximum need not be its
          // warmest month nor the minimum its coldest. `notes.emptyAtmosphereProbeNote`
          // owns only the WHOLLY empty record, so the partial one had no clause
          // here at all. The share clause above already names the mechanism for
          // an averaged footprint, so this defers to it and speaks for the point
          // probe, which passes no shares. Same composition as the three pairs
          // above.
          const airtempSupportNote =
            notes.airTemperatureAveragedSupportNote(
              layer.id,
              "sampled-area",
              values,
              mode === "area" ? validFractions : null
            ) ?? notes.airTemperatureChartedRecordNote(layer.id, values);
          // An area value is a mean of per-pixel decodes and a point value a
          // median, so only the area footprint carries censoring the end-cap
          // screen cannot see. Shared by the status line and the export.
          const averagedFootprint = mode === "area" ? "sampled-area" : null;
          // The physical series the file writes, not the 0..1 gradient positions
          // held here: every screen below judges the record as exported.
          const physical = values.map((v) =>
            v === null ? null : notes.scaleValue(v, scale)
          );
          const sstCensoring = notes.probeSstExtremeCensoring(
            layer.id,
            physical
          );
          // The aerosol ramp has the same problem at one end: its top bin is open,
          // so a heavy-loading month decodes to a lower bound. The status line has
          // marked those since the end-cap screen shipped; the file did not.
          const aerosolCensoring = notes.probeAerosolCeilingCensoring(
            layer.id,
            physical
          );
          // And the LST ramp is capped at BOTH ends, so a polar-winter or
          // desert-summer month decodes to a one-sided bound in either
          // direction. The status line has marked those since the extreme screen
          // shipped; the file did not.
          const lstCensoring = notes.probeLstExtremeCensoring(
            layer.id,
            physical
          );
          panel.finish(
            () =>
              notes.buildProbeCsv(
                {
                  layerLabel: layer.label,
                  wmsLayer: layer.wmsLayer,
                  dataset: layer.dataset,
                  lat,
                  lon,
                  scale,
                  mode,
                  sampledBounds:
                    mode === "area" ? sampler.areaBounds(lat, lon) : undefined,
                  imageWidth: sourceImageDimensions.width,
                  imageHeight: sourceImageDimensions.height,
                  generatedIso: new Date().toISOString(),
                  toolVersion: __APP_VERSION__,
                  viewUrl: host.currentShareUrl(),
                  // That RMSE is pooled over the whole ramp, and SST's is
                  // measured to be about three times worse below 4 °C. The
                  // status line already carries the split; the file needs it
                  // more, because it states its accuracy once at the top as a
                  // rule covering every row and then outlives the session that
                  // would have given the reader context. Judged on the physical
                  // series the file writes. Empty for every other layer and for
                  // an SST record that never enters the band.
                  // The ramp screen goes in because both figures are two-sided
                  // residuals: a month the low cap collapsed is inside the band but
                  // outside either ±, and it is exactly the coldest rows that reach
                  // the cap.
                  inversionAccuracyHeaders: [
                    ...notes.inversionAccuracyCsvHeaders(
                      notes.probeInversionAccuracy(layer.id, scale)
                    ),
                    // That builder is keyed to the calibrated layers, so it
                    // writes nothing for EVI: whose error against GIBS's
                    // published MOD13A3 ramp is measured all the same, in a
                    // second record the lookup cannot reach. The status line
                    // already says so; the file outlives the session and needs
                    // it more. Empty for every layer the line above speaks for,
                    // so the two can never both state an accuracy.
                    ...notes.uncalibratedVegetationAccuracyCsvHeaders(
                      layer.id,
                      notes.probeInversionAccuracy(layer.id, scale).status
                    ),
                    // Neither builder above covers snow: it is ramp-inverted on a
                    // calibrated scale but no colormap document has ever been
                    // measured for it. Silence there reads as "nothing to
                    // declare" beside a file that states an RMSE, so the absence
                    // is written out rather than left to be inferred. Empty for
                    // every layer either line above speaks for.
                    ...notes.unvalidatedInversionCsvHeaders(
                      layer.id,
                      notes.probeInversionAccuracy(layer.id, scale).status
                    ),
                    ...notes.sstColdEndAccuracyCsvHeaders(
                      notes.probeSstColdEndAccuracy(
                        layer.id,
                        physical,
                        sstCensoring
                      )
                    ),
                  ],
                  // The status line already qualifies the on-screen month
                  // count; the exported file outlives the session, so it
                  // carries the same correction.
                  recordGapHeaders: notes.probeRecordGapsCsvHeaders(
                    notes.probeRecordGaps(layer.id, probeMonths)
                  ),
                  // Same reasoning for *which* moments the values sample and
                  // *what quantity* they are: the probe states the SST and the
                  // LST sampling gate on screen, and the download needs them
                  // more: nothing in a column of degrees says it is a daytime
                  // skin composite, and on land the 2 m air-temperature sibling
                  // exports a column that looks identical to this one. A layer
                  // is sst or lst or neither, so only one product's lists
                  // contribute; for SST that is two, because the diurnal half
                  // and the cloud screen are separate gates owned by separate
                  // modules and the file was carrying only the first. Naming one
                  // of two co-equal gates reads as the whole account of which
                  // moments were composited, which is the same failure
                  // sstCaptionConstraintOmissions guards the caption against.
                  //
                  // The vegetation indices state the same gate on screen and were
                  // exporting none of it, though theirs is the one monthly value
                  // in the app that is not an average at all: each row is the
                  // *highest* eligible observation of its compositing window, and
                  // for NDVI that selection rule fixes a sign. A column of
                  // dimensionless index values says none of that. A layer is sst
                  // or lst or a vegetation index or snow or none of them, so only
                  // one product's lists contribute.
                  //
                  // Snow is the fourth product whose monthly value is decided by
                  // an observing gate, and the only one whose gate the app already
                  // computes and shows: the panel subtitle has named this point's
                  // dark months since `snowIlluminationNote` shipped, while the
                  // file it hands over carried nothing. That is the wrong way
                  // round for the one copy a reader keeps and reduces further :
                  // and MOD10CM can return a FILLED value through polar night, so
                  // a dark month reads there as an ordinary measurement rather
                  // than as an absence. Latitude-gated, so it is silent
                  // everywhere equatorward of 63.3° and costs most exports
                  // nothing. The drawn-region export below passes no latitude and
                  // stays silent: a box spans a range of them and has no one sun.
                  samplingIdentityHeaders: [
                    ...notes.sstSamplingIdentityCsvHeaders(layer.id),
                    ...notes.sstObservingConstraintCsvHeaders(layer.id),
                    ...notes.lstSamplingIdentityCsvHeaders(layer.id),
                    ...notes.vegetationSamplingIdentityCsvHeaders(layer.id),
                    ...notes.snowIlluminationCsvHeaders(layer.id, lat),
                  ],
                  // And the same for the rows themselves: the status line prints
                  // an inequality in front of every censored statistic, while a
                  // capped month's `value` cell is an ordinary decimal. Judged on
                  // the physical series the file writes, not the 0..1 gradient
                  // positions held here. Empty for every other layer and for a
                  // record that stayed inside the finite ramp. A layer is sst or
                  // aerosol or lst or none of them, so at most one list is
                  // non-empty.
                  censoringHeaders: [
                    ...notes.sstExtremeCensoringCsvHeaders(sstCensoring),
                    ...notes.aerosolCeilingCensoringCsvHeaders(
                      aerosolCensoring
                    ),
                    ...notes.lstExtremeCensoringCsvHeaders(lstCensoring),
                  ],
                  // And that screen reads the area mean, not the pixels it
                  // averaged, so an unflagged row is not an uncensored one. A
                  // point probe's median needs no such correction.
                  averagedCensoringHeaders: [
                    ...notes.marineAveragedSstCensoringCsvHeaders(
                      averagedFootprint,
                      sstCensoring
                    ),
                    ...notes.averagedAerosolCensoringCsvHeaders(
                      averagedFootprint,
                      aerosolCensoring
                    ),
                    ...notes.averagedLstCensoringCsvHeaders(
                      averagedFootprint,
                      lstCensoring
                    ),
                  ],
                  // And the same for the record's calendar composition: the panel
                  // says a mean over 11 of 12 calendar months is not an annual
                  // mean, then hands over a value column with nothing on it to
                  // stop the next reader averaging all of it. Silent for a record
                  // spread evenly across the calendar.
                  //
                  // The bound prefix goes in for the same reason it goes on the
                  // status line: the two means this header quotes are reduced
                  // from the very same months the block above may have just
                  // reported as capped. The panel at least prints its own `mean`
                  // already marked, so the reader sees the inequality either way;
                  // this file states no other mean, which makes these two the
                  // only ones in it and leaves nothing else to carry the caveat.
                  // Empty for every uncensored record and every closed ramp.
                  seasonalSamplingHeaders: notes.seasonalSamplingCsvHeaders(
                    notes.seasonalSamplingBalance(probeMonths, physical),
                    scale,
                    notes.sstExtremeBoundPrefix(sstCensoring, "mean") ||
                      notes.aerosolCeilingBoundPrefix(
                        aerosolCensoring,
                        "mean"
                      ) ||
                      notes.lstExtremeBoundPrefix(lstCensoring, "mean")
                  ),
                },
                probeMonths,
                values,
                undefined,
                validFractions
              ),
            `roamingeye_probe_${mode}_${layer.id}_${lat.toFixed(3)}_${lon.toFixed(3)}.csv`,
            // SST is an ocean product, so an inland point returns nothing by
            // construction: "no data at this point" reports that domain
            // boundary as a retrieval failure. The marine note defers to the
            // support clause above whenever that already explained the absence.
            // Snow empties for the opposite reason: GIBS draws no colour for
            // percent 0: and a POINT probe carries no shares, so the averaged
            // clause above cannot speak for it. This is that mode's only note.
            // The vegetation indices empty the same way, below their ramp start
            // rather than at zero, and were the last domain still reporting that
            // as "no data at this point".
            // Soil moisture is precipitation's sibling field in one GLDAS run, so
            // it empties off land for the same reason: and again at the ramp's
            // dropped top bin, which is why its note refuses the dry reading.
            // Land surface temp was the last probeable family with no note at
            // all: MOD11C3 is retrieved over land only, so open water empties it
            // by construction: but it is also a clear-sky composite, so a month
            // that never cleared empties it over land as well. Its note is the
            // only two-sided one besides SST's, and for the mirror reason.
            // Ranked above every domain note: those explain what a product
            // covers, and a record whose imagery never arrived is no evidence
            // about the product at all. Silent unless the record is empty AND a
            // month failed on transport, so at most one of the two is rendered.
            notes.probeRetrievalFailureNote(values, transportFailureMonths) ??
              notes.emptyAtmosphereProbeNote(layer.id, values) ??
              notes.emptyLstProbeNote(layer.id, values) ??
              notes.emptyMarineProbeNote(layer.id, values, sstSupportNote) ??
              notes.emptySnowProbeNote(layer.id, values, snowSupportNote) ??
              notes.emptyVegetationProbeNote(
                layer.id,
                values,
                vegetationSupportNote
              ) ??
              notes.emptySoilProbeNote(layer.id, values),
            // Each note is gated on its own layer, so at most one is ever a
            // string: the fallback picks the one that spoke.
            sstSupportNote ??
              vegetationSupportNote ??
              snowSupportNote ??
              gldasSupportNote ??
              airtempSupportNote,
            // Area mode charts a weighted mean of per-pixel decodes; point mode
            // charts a median, which the SST end-cap screen already catches.
            averagedFootprint,
            // Only an area probe measures a per-month footprint share, and the
            // same-calendar-month baseline screens on one, so a point probe is
            // passed none and stays silent: as every other share-dependent
            // clause on this panel already does for a point.
            mode === "area" ? validFractions : null
          );
        }
      )
      .catch((err) => {
        if (isAbortError(err)) return;
        console.warn("RoamingEye: probe sampling failed", err);
        panel.setStatus(HISTORY_LOAD_FAILED);
      });
  };

  // Chart the monthly mean of a drawn region: same pipeline as the point
  // probe, sampling a grid over the box instead of one location. A searched
  // `place` charts the same way over only the grid cells inside its boundary;
  // `bounds` is then that boundary's extent, not the area averaged.
  const runRegionProbe = (
    bounds: Bounds,
    place?: GeoResult & { geometry: GeoGeometry }
  ): void => {
    if (!probeToolsReady || !drawer) {
      void ensureProbeTools()
        .then(() => runRegionProbe(bounds, place))
        .catch(() => {
          host.pauseHistoryPrefetch?.(false);
          host.setTerrainSampling(false);
        });
      return;
    }
    const layer = LAYERS[host.currentLayer];
    // Keep the globe hold across the handoff. The sample being replaced
    // must not unpause tiles after this chart has already asked for them.
    const outgoing = probeAbort;
    historyPauseOwner = undefined;
    probeAbort = undefined;
    outgoing?.abort();
    host.pauseHistoryPrefetch?.(true, !place);
    host.setTerrainSampling(true);
    probeTarget = undefined; // the mode toggle is hidden for region charts
    host.chartedPlace = undefined; // a click replaces a place chart
    const footprint = place ? "searched-boundary" : "drawn-region";
    // The box travels in the link with the chart it explains. A drawn region
    // is the box itself (`probe=`). A searched place's polygon is too large
    // for a hash, so the link carries `place=` instead and the restore below
    // reopens this same chart from one Nominatim lookup.
    if (!place) host.clearSharedSearch();
    host.probeShare = place ? undefined : { kind: "region", bounds };
    if (place) {
      drawer.clear(); // a place's chart replaces a drawn box's
      sampleFrameToken += 1;
    }
    // A new chart replaces the previous close-up. The drawn box offers the
    // action again; a searched place does not drape a photo.
    host.exitStudyRegion();
    host.scheduleHashSync();
    const regionProbeWasOpen = panel.isOpen;
    panel.open(
      plainLayerName(layer.id),
      place
        ? `${place.name} · mean inside the searched boundary`
        : // notes.normalizeLon: a box drawn across the antimeridian carries
          // continuous longitudes (east > 180); display them as real ones.
          regionChartSubtitle(
            formatLatLng({
              lat: bounds.south,
              lon: notes.normalizeLon(bounds.west),
            }),
            formatLatLng({
              lat: bounds.north,
              lon: notes.normalizeLon(bounds.east),
            })
          )
    );
    if (!regionProbeWasOpen) host.foldHudForOverlay?.();
    panel.setModeToggleVisible(false);
    if (!place) panel.setCloseUp(() => host.openDrawnStudy(bounds));
    if (!place) showRegionSummary(bounds);
    if (layer.static) {
      panel.setStatus(NO_TIME_SERIES);
      if (!place) {
        setRegionSentence(
          regionChangeSentence({
            layerId: layer.id,
            months: [],
            values: [],
          })
        );
      }
      host.pauseHistoryPrefetch?.(false);
      host.setTerrainSampling(false);
      return;
    }
    if (layer.categorical) {
      // No numeric series to chart: but the class mix over the drawn box is a
      // real, citable observation, so read it instead of dead-ending. Only the
      // IGBP layer has a decodable palette here; any other class-coded layer
      // keeps the honest "nothing to chart" message rather than being read
      // through a palette that does not describe it. A searched boundary is
      // not read this way: the class read covers its whole extent, which
      // would count the neighbouring ground in.
      if (layer.id === "landcover" && !place) {
        const abort = (probeAbort = new AbortController());
        readLandCoverRegion(
          layer,
          host.months[host.currentIndex],
          bounds,
          abort
        );
        setRegionSentence(
          regionChangeSentence({
            layerId: layer.id,
            months: [],
            values: [],
          })
        );
        host.pauseHistoryPrefetch?.(false);
        host.setTerrainSampling(false);
        return;
      }
      panel.setStatus(NO_NUMERIC_SERIES);
      if (!place) {
        setRegionSentence(
          regionChangeSentence({
            layerId: layer.id,
            months: [],
            values: [],
          })
        );
      }
      host.pauseHistoryPrefetch?.(false);
      host.setTerrainSampling(false);
      return;
    }

    const abort = (probeAbort = new AbortController());
    const probeMonths = monthRangeForLayer(layer);
    const scale = notes.PROBE_SCALES[layer.id];
    panel.beginSeries(probeMonths, scale, { layerId: layer.id });

    historyPauseOwner = abort;
    host.pauseHistoryPrefetch?.(true, !place);
    const rawValues: (number | null)[] = new Array(probeMonths.length).fill(
      null
    );
    const rawFractions: (number | null)[] = new Array(probeMonths.length).fill(
      null
    );
    const rawFailed = new Array<boolean>(probeMonths.length).fill(false);
    const rawSettled = new Array<boolean>(probeMonths.length).fill(false);
    const history = trackHistory(probeMonths);
    let lastSentence = 0;
    let closeUpReleased = false;
    const sampleOptions = {
      signal: abort.signal,
      onValue: (
        index: number,
        value: number | null,
        validFraction?: number,
        loadFailed?: boolean
      ) => {
        history.onValue(index, value);
        if (index >= 0 && index < rawValues.length) rawValues[index] = value;
        if (
          index >= 0 &&
          index < rawFractions.length &&
          validFraction !== undefined
        ) {
          rawFractions[index] = validFraction;
        }
        if (index >= 0 && index < rawFailed.length) {
          rawFailed[index] = loadFailed === true;
          rawSettled[index] = true;
        }
        if (place || abort.signal.aborted) return;
        const now = performance.now();
        if (now - lastSentence <= 150) return;
        const physical = rawValues.map((raw) =>
          raw === null ? null : notes.scaleValue(raw, scale)
        );
        const progress = {
          layerId: layer.id,
          months: probeMonths,
          values: physical,
          validFractions: rawFractions,
          failedByMonth: rawFailed,
          settledByMonth: rawSettled,
        };
        const sentence = regionProgressSentence(progress);
        if (sentence === REGION_CHECKING) return;
        lastSentence = now;
        setRegionSentence(sentence);
        // Release once. Later sentences must not fight a close-up the
        // visitor already opened, and a takeaway that cannot be known
        // early must not keep the tiles held for the whole run.
        if (
          !closeUpReleased &&
          (!sentence.includes("Still reading the earlier years.") ||
            regionComparisonMonthsSettled(progress))
        ) {
          closeUpReleased = true;
          host.releaseCloseUpTiles?.();
        }
      },
      onProgress: history.onProgress,
    };
    whileSampling(
      abort,
      place
        ? sampler.sampleGeometry(
            layer,
            probeMonths,
            place.geometry,
            place,
            sampleOptions
          )
        : sampler.sampleRegion(layer, probeMonths, bounds, sampleOptions)
    )
      .then((sampled) => {
        // Let the globe paint the landed picture before the chart finishes.
        if (historyPauseOwner === abort) releaseHistoryPause();
        // Unpacked here rather than in the parameter list: a fourth field
        // wraps the pattern, and reflowing it reindents this whole handler.
        const { values, validFractions, regionSampling } = sampled;
        const { transportFailureMonths } = sampled;
        const { geometrySampling, geometrySamplingStrategy } = sampled;
        if (abort.signal.aborted) return;
        if (!place) {
          const physical = values.map((value) =>
            value === null ? null : notes.scaleValue(value, scale)
          );
          setRegionSentence(
            regionChangeSentence({
              layerId: layer.id,
              months: probeMonths,
              values: physical,
              validFractions,
              failedByMonth: sampled.transportFailureByMonth,
            })
          );
        }
        // A boundary too thin for any grid cell is read at one point inside
        // it, and the caption above promises a mean over the boundary.
        const boundaryPointNote =
          geometrySamplingStrategy === "boundary-point"
            ? "No sampling cell fits inside this boundary, so the chart reads one point inside it, not a mean over it"
            : null;
        // The header names the drawn box, but SST is undefined over land and
        // those pixels are rejected rather than averaged in: so a coastal
        // box charts the water it found, not the box. The CSV already
        // carries this share per month; state it on the panel too.
        const sstSupportNote = notes.averagedSstSupportNote(
          layer.id,
          footprint,
          values,
          validFractions
        );
        // That share says how much of the box returned pixels; it cannot say
        // how many independent source values those pixels carry. A region may
        // be drawn as small as 0.2° a side, and above ~66° that is narrower
        // than one ~9 km L3 cell: so the charted mean can rest on a single
        // retrieval whose footprint extends outside the box the header names.
        // The place panel states this for a searched boundary; the series
        // surface did not. Silent unless the geometry actually qualifies the
        // mean, and only where there is a charted mean to qualify.
        const sstNativeNote = notes.sstNativeSupportNote(
          layer.id,
          footprint,
          bounds,
          values
        );
        // And the same for the vegetation indices. GIBS leaves every value
        // below the ramp start undrawn, so a box's water, snow, ice and cloud
        // pixels are rejected rather than averaged in: and those are exactly
        // its lowest-index ones, which the CSV's per-month share records but
        // the panel did not. The place panel already states this for a single
        // month; the series surface did not.
        // And the same other axis here. A drawn region always supplies shares,
        // so the clause above usually speaks: but it reads shares only from
        // months that charted, so a box whose drawn months each covered it
        // fully still reports nothing about the months that dropped out
        // entirely. This covers exactly that case and defers otherwise.
        const vegetationSupportNote =
          notes.vegetationAveragedSupportNote(
            layer.id,
            footprint,
            values,
            validFractions
          ) ?? notes.vegetationChartedRecordNote(layer.id, values);
        // And the same for snow: GIBS leaves percent 0 transparent, so a box's
        // snow-free ground is rejected rather than averaged in as 0%: the
        // charted mean covers the drawn patches only, and the share it covers
        // shrinks through the melt season, damping the swing the chart shows.
        // And the same temporal companion as the point/area path: a drawn box
        // loses whole months to the same transparent band, and the share clause
        // above speaks first whenever it has something to say.
        const snowSupportNote =
          notes.snowAveragedSupportNote(
            layer.id,
            footprint,
            values,
            validFractions
          ) ?? notes.snowChartedRecordNote(layer.id, values);
        // And the same for the two water-cycle layers: see the point/area
        // path. A drawn box gets the clause for the same reason a sampled one
        // does: GLDAS carries no value off land, and its ramp's discarded caps
        // sit at both ends, so the share the mean covers is not a share of the
        // box and its remainder is not dry ground.
        // And along the time axis, exactly as in the point/area path: the same
        // three exclusions drop whole months out, so the statistics cover the
        // charted months alone and a month at or above the open top bin is
        // among the discarded. Defers to the share clause when that spoke.
        const gldasSupportNote =
          notes.gldasAveragedSupportNote(
            layer.id,
            footprint,
            values,
            validFractions
          ) ?? notes.gldasChartedRecordNote(layer.id, values);
        // And air temperature: see the point/area path. A drawn box gets the
        // clause for the same reason a sampled one does: the rendered ramp is
        // closed at both ends, so the share the mean covers is not a share of
        // the box, and its remainder is evidence in neither direction.
        // And the temporal companion, as on the point/area path: the same two
        // caps drop whole months out of the charted series, and a drawn region
        // whose share clause is silent still charts a partial record.
        const airtempSupportNote =
          notes.airTemperatureAveragedSupportNote(
            layer.id,
            footprint,
            values,
            validFractions
          ) ?? notes.airTemperatureChartedRecordNote(layer.id, values);
        // The physical series the file writes, not the 0..1 gradient positions
        // held here. Shared by the status line and the export.
        const physical = values.map((v) =>
          v === null ? null : notes.scaleValue(v, scale)
        );
        const sstCensoring = notes.probeSstExtremeCensoring(layer.id, physical);
        // Same for the aerosol ramp's open top bin: see the point/area path.
        const aerosolCensoring = notes.probeAerosolCeilingCensoring(
          layer.id,
          physical
        );
        // And the LST ramp is capped at BOTH ends, so a polar-winter or
        // desert-summer month decodes to a one-sided bound in either
        // direction. The status line has marked those since the extreme screen
        // shipped; the file did not.
        const lstCensoring = notes.probeLstExtremeCensoring(layer.id, physical);
        panel.finish(
          () =>
            notes.buildProbeCsv(
              {
                layerLabel: layer.label,
                wmsLayer: layer.wmsLayer,
                dataset: layer.dataset,
                lat: place ? place.lat : (bounds.south + bounds.north) / 2,
                lon: place ? place.lon : (bounds.west + bounds.east) / 2,
                scale,
                mode: place ? "boundary" : "region",
                sampledBounds: bounds,
                regionSampling,
                boundaryName: place?.displayName,
                geometrySampling:
                  geometrySampling && geometrySamplingStrategy
                    ? {
                        ...geometrySampling,
                        strategy: geometrySamplingStrategy,
                      }
                    : undefined,
                imageWidth: sampled.sourceImageDimensions.width,
                imageHeight: sampled.sourceImageDimensions.height,
                generatedIso: new Date().toISOString(),
                toolVersion: __APP_VERSION__,
                viewUrl: host.currentShareUrl(),
                // That RMSE is pooled over the whole ramp, and SST's is
                // measured to be about three times worse below 4 °C. The
                // status line already carries the split; the file needs it
                // more, because it states its accuracy once at the top as a
                // rule covering every row and then outlives the session that
                // would have given the reader context. Judged on the physical
                // series the file writes. Empty for every other layer and for
                // an SST record that never enters the band.
                // The ramp screen goes in because both figures are two-sided
                // residuals: a month the low cap collapsed is inside the band but
                // outside either ±, and it is exactly the coldest rows that reach
                // the cap.
                inversionAccuracyHeaders: [
                  ...notes.inversionAccuracyCsvHeaders(
                    notes.probeInversionAccuracy(layer.id, scale)
                  ),
                  // That builder is keyed to the calibrated layers, so it
                  // writes nothing for EVI: whose error against GIBS's
                  // published MOD13A3 ramp is measured all the same, in a
                  // second record the lookup cannot reach. The status line
                  // already says so; the file outlives the session and needs
                  // it more. Empty for every layer the line above speaks for,
                  // so the two can never both state an accuracy.
                  ...notes.uncalibratedVegetationAccuracyCsvHeaders(
                    layer.id,
                    notes.probeInversionAccuracy(layer.id, scale).status
                  ),
                  // Neither builder above covers snow: it is ramp-inverted on a
                  // calibrated scale but no colormap document has ever been
                  // measured for it. Silence there reads as "nothing to
                  // declare" beside a file that states an RMSE, so the absence
                  // is written out rather than left to be inferred. Empty for
                  // every layer either line above speaks for.
                  ...notes.unvalidatedInversionCsvHeaders(
                    layer.id,
                    notes.probeInversionAccuracy(layer.id, scale).status
                  ),
                  ...notes.sstColdEndAccuracyCsvHeaders(
                    notes.probeSstColdEndAccuracy(
                      layer.id,
                      physical,
                      sstCensoring
                    )
                  ),
                ],
                // The status line already qualifies the on-screen month
                // count; the exported file outlives the session, so it
                // carries the same correction.
                recordGapHeaders: notes.probeRecordGapsCsvHeaders(
                  notes.probeRecordGaps(layer.id, probeMonths)
                ),
                // Same reasoning for *which* moments the values sample and
                // *what quantity* they are: the probe states the SST and the
                // LST sampling gate on screen, and the download needs them
                // more: nothing in a column of degrees says it is a daytime
                // skin composite, and on land the 2 m air-temperature sibling
                // exports a column that looks identical to this one. A layer
                // is sst or lst or neither, so only one product's lists
                // contribute; for SST that is two, because the diurnal half
                // and the cloud screen are separate gates owned by separate
                // modules and the file was carrying only the first. Naming one
                // of two co-equal gates reads as the whole account of which
                // moments were composited, which is the same failure
                // sstCaptionConstraintOmissions guards the caption against.
                //
                // The vegetation indices state the same gate on screen and were
                // exporting none of it, though theirs is the one monthly value
                // in the app that is not an average at all: each row is the
                // *highest* eligible observation of its compositing window, and
                // for NDVI that selection rule fixes a sign. A column of
                // dimensionless index values says none of that. A layer is sst
                // or lst or a vegetation index or none of them, so only one
                // product's lists contribute.
                samplingIdentityHeaders: [
                  ...notes.sstSamplingIdentityCsvHeaders(layer.id),
                  ...notes.sstObservingConstraintCsvHeaders(layer.id),
                  ...notes.lstSamplingIdentityCsvHeaders(layer.id),
                  ...notes.vegetationSamplingIdentityCsvHeaders(layer.id),
                ],
                // And the same for the rows themselves: the status line prints
                // an inequality in front of every censored statistic, while a
                // capped month's `value` cell is an ordinary decimal. Judged on
                // the physical series the file writes, not the 0..1 gradient
                // positions held here. Empty for every other layer and for a
                // record that stayed inside the finite ramp. A layer is sst or
                // aerosol or lst or none of them, so at most one list is
                // non-empty.
                censoringHeaders: [
                  ...notes.sstExtremeCensoringCsvHeaders(sstCensoring),
                  ...notes.aerosolCeilingCensoringCsvHeaders(aerosolCensoring),
                  ...notes.lstExtremeCensoringCsvHeaders(lstCensoring),
                ],
                // And that screen reads the region mean, not the pixels it
                // averaged, so an unflagged row is not an uncensored one.
                averagedCensoringHeaders: [
                  ...notes.marineAveragedSstCensoringCsvHeaders(
                    footprint,
                    sstCensoring
                  ),
                  ...notes.averagedAerosolCensoringCsvHeaders(
                    footprint,
                    aerosolCensoring
                  ),
                  ...notes.averagedLstCensoringCsvHeaders(
                    footprint,
                    lstCensoring
                  ),
                ],
                // A drawn box spans latitudes and can straddle hemispheres, so
                // the balance is measured on the region's own charted series
                // and given no location context: it describes which calendar
                // months this file holds, and claims nothing about their
                // seasons.
                //
                // The bound prefix carries over unchanged: a region's censoring
                // screen reads its area means, so a prefix it does raise is as
                // true of a re-weighting of those means as of their average.
                // The averaged-censoring lines above already say that silence
                // here is not evidence the region held no capped pixel.
                seasonalSamplingHeaders: notes.seasonalSamplingCsvHeaders(
                  notes.seasonalSamplingBalance(probeMonths, physical),
                  scale,
                  notes.sstExtremeBoundPrefix(sstCensoring, "mean") ||
                    notes.aerosolCeilingBoundPrefix(aerosolCensoring, "mean") ||
                    notes.lstExtremeBoundPrefix(lstCensoring, "mean")
                ),
              },
              probeMonths,
              values,
              undefined,
              validFractions
            ),
          place
            ? `roamingeye_place_${layer.id}_${place.lat.toFixed(3)}_${place.lon.toFixed(3)}.csv`
            : `roamingeye_region_${layer.id}_${bounds.south.toFixed(2)}_${notes.normalizeLon(bounds.west).toFixed(2)}_${bounds.north.toFixed(2)}_${notes.normalizeLon(bounds.east).toFixed(2)}.csv`,
          // A drawn region that returned nothing is normally explained by the
          // support clause; the marine, snow and vegetation notes only speak
          // when it did not: a region always supplies shares, so those three
          // defer here. They are passed anyway so the chain stays the same on
          // both paths and a region that ever loses its shares is still
          // explained rather than falling back to "no data at this point".
          // The soil note is passed no share for the opposite reason: the GLDAS
          // clause is deliberately silent on an empty record, because this note
          // and the atmosphere one already own that sentence and both already
          // refuse the dry reading. So it reads the same here as it always did.
          // The LST note is passed no share for the same reason as soil: no
          // averaged-support clause speaks for this layer on either path, so
          // there is nothing for it to defer to and the region behaves as the
          // point probe does.
          // Ranked above every domain note: those explain what a product
          // covers, and a record whose imagery never arrived is no evidence
          // about the product at all. Silent unless the record is empty AND a
          // month failed on transport, so at most one of the two is rendered.
          notes.probeRetrievalFailureNote(values, transportFailureMonths) ??
            notes.emptyAtmosphereProbeNote(layer.id, values) ??
            notes.emptyLstProbeNote(layer.id, values) ??
            notes.emptyMarineProbeNote(layer.id, values, sstSupportNote) ??
            notes.emptySnowProbeNote(layer.id, values, snowSupportNote) ??
            notes.emptyVegetationProbeNote(
              layer.id,
              values,
              vegetationSupportNote
            ) ??
            notes.emptySoilProbeNote(layer.id, values),
          // Each note is gated on its own layer, so at most one layer's notes
          // are ever strings: the fallback picks the one that spoke. SST is
          // the one layer with two clauses on this axis: the share it covered
          // and the source cells it could resolve. They answer different
          // questions about the same box, so both are carried, in that order.
          // The native clause is null for an empty series, so the absence
          // line built from this argument reads exactly as it did before.
          // The single-point caveat leads, since it changes what every other
          // clause's "mean" is.
          [
            boundaryPointNote,
            [sstSupportNote, sstNativeNote].filter(Boolean).join(" · ") ||
              vegetationSupportNote ||
              snowSupportNote ||
              gldasSupportNote ||
              airtempSupportNote,
          ]
            .filter(Boolean)
            .join(" · ") || null,
          // Every region value is a weighted mean of per-pixel decodes.
          footprint,
          // A drawn region always supplies shares, so the standing clause can
          // screen coverage the way the baseline requires.
          validFractions
        );
      })
      .catch((err) => {
        if (isAbortError(err)) return;
        console.warn("RoamingEye: region sampling failed", err);
        panel.setStatus(HISTORY_LOAD_FAILED);
        if (!place) setRegionSentence(REGION_LOAD_FAILED);
      })
      .finally(() => {
        // Closing the chart aborts this sample. A newer chart keeps the
        // pause, and every other close has to let the globe load again.
        if (historyPauseOwner === abort) releaseHistoryPause();
      });
  };

  host.chartPlace = (result) => {
    host.adoptSearchResult(result, false);
    const geometry = result.geometry;
    const extent =
      geometry && isAreaGeometry(geometry) ? geometryBounds(geometry) : null;
    if (geometry && extent) runRegionProbe(extent, { ...result, geometry });
    else runProbe(result.lat, result.lon); // a point-like result has no area
    host.chartedPlace = result;
  };

  // A shared place link: one Nominatim /lookup for the outline (lighter than
  // the 1.3 MB admin-1 file, and it is the polygon that was searched, cities
  // included). The box in the hash is the outline when that lookup fails.
  // Deferred until the first imagery lands, same as a shared probe: the
  // chart's fetches would otherwise compete with boot.
  if (host.initialView.place) {
    const generation = host.placeGeneration;
    const restoreSharedPlace = (): void => {
      if (!host.firstLoadDone) {
        setTimeout(restoreSharedPlace, 300);
        return;
      }
      void finishSharedPlace(generation);
    };
    const finishSharedPlace = async (generation: number): Promise<void> => {
      const place = host.sharedPlace;
      if (!place || generation !== host.placeGeneration) return;
      let geometry: GeoGeometry | null = null;
      if (place.osm) {
        try {
          geometry = (await lookupPlace(place.osm))?.geometry ?? null;
        } catch (err) {
          if (!isAbortError(err)) {
            console.warn("RoamingEye: place outline lookup failed", err);
          }
        }
      }
      if (!host.sharedPlace || generation !== host.placeGeneration) return;
      if (!isAreaGeometry(geometry) && host.sharedPlace.bbox) {
        geometry = bboxOutline(host.sharedPlace.bbox);
      }
      const result = host.resultFromSharedPlace(host.sharedPlace, geometry);
      // The place field in a link is the searched WGS84 point. The camera
      // field is already a globe angle and is applied on its own, so a link
      // that saved a view still opens on that view.
      const aim = globePlaceAim(result.lat, result.boundingBox);
      if (!host.initialView.camera) {
        const { flyToDistance, longitudesInGeometry } =
          await import("../lib/placeFrame");
        host.flyToView(
          aim.lat,
          result.lon,
          flyToDistance(aim.box, longitudesInGeometry(result.geometry))
        );
      }
      host.highlight.show({
        lat: aim.lat,
        lon: result.lon,
        geometry: result.geometry,
      });
      host.exitStudyRegion();
      host.runPlaceInsights(result);
    };
    restoreSharedPlace();
  }

  // Restore a shared probe: rerun the sampling at the linked point so the
  // recipient sees the same chart the sender did. Deferred until the first
  // globe imagery has landed: the probe's ~300 fetches would otherwise
  // compete with the initial load on the same connection pool.
  // A place link flies to the place and does not chart it. Restoring a probe
  // from the same link would start the sample the search no longer starts.
  if (host.initialView.probe && !host.initialView.place) {
    const target = host.initialView.probe;
    const restoreWhenReady = (): void => {
      if (!host.firstLoadDone) {
        setTimeout(restoreWhenReady, 300);
        return;
      }
      void ensureProbeTools().then(() => {
        if (target.kind === "region") {
          // Redraw the box first: nothing dragged it, and the chart's caption
          // names those corners as what it averaged over.
          drawer?.show(target.bounds);
          drawPlaceLabel = "The area you drew";
          runRegionProbe(target.bounds);
          return;
        }
        // Before the sampling, not after: runProbe reads the panel's mode to
        // choose the statistic, so adopting it afterwards would chart a point
        // median under an area caption.
        panel?.restoreMode(target.mode);
        runProbe(target.lat, target.lon);
      });
    };
    restoreWhenReady();
  }

  // A click is a pointer that barely travels; anything longer is a rotate/zoom.
  const tap = createGlobeTapTracker();
  let probeSuppressed = false;
  host.canvas.addEventListener("pointerdown", (e) => {
    tap.down(e.clientX, e.clientY, e.button);
    probeSuppressed = drawer?.active ?? false; // that gesture belongs to the drawer
  });
  host.canvas.addEventListener("pointermove", (e) => {
    tap.move(e.clientX, e.clientY);
  });
  host.canvas.addEventListener("pointercancel", () => {
    tap.cancel();
  });
  host.canvas.addEventListener("pointerup", (e) => {
    const clean = tap.up(e.clientX, e.clientY, e.button);
    if (!clean) return;
    if (markerTapClaimed(e)) return;
    if (probeSuppressed) return;
    if (welcomeInspectBlocked()) return;
    // A live card (active fires) already answered this tap.
    if (e.defaultPrevented) return;
    const rect = host.canvas.getBoundingClientRect();
    const hit = host.pickViewGround(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    if (!hit) return;
    host.clearSharedSearch();
    const lat = hit.place.lat;
    const lon = hit.place.lon;
    void import("../place/whatsHereController").then((card) => {
      card.openWhatsHere(
        { lat, lon },
        {
          lookCloser(nextLat, nextLon) {
            host.flyToView(
              globeLatitude(nextLat),
              nextLon,
              card.lookCloserDistance(host.cameraDistance())
            );
          },
          compareOverTime(nextLat, nextLon) {
            card.closeWhatsHere();
            host.flyToView(
              globeLatitude(nextLat),
              nextLon,
              card.lookCloserDistance(host.cameraDistance())
            );
            void openCompareSplit();
          },
          seeHistoryChart(nextLat, nextLon) {
            card.closeWhatsHere();
            record("probe");
            runProbe(nextLat, nextLon);
          },
        }
      );
    });
  });

  // The keyboard equivalent of that click. A pointer names its own target;
  // a keyboard has to be given one, and the only point on the globe a
  // keyboard user has already aimed at is the one the arrow keys steer: the
  // camera's subpoint, dead centre of the view. The share hash keeps that
  // globe angle. The chart and a drawn corner store the WGS84 place under
  // it. The marker the search fly-to uses is shown on the globe angle, so
  // the answer is not only in the panel. A sighted keyboard user can see
  // which point was charted.
  host.canvas.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const hit = host.pickViewGround(0, 0);
    const aim = hit?.globe ?? host.aimLatLon();
    const place = hit?.place ?? {
      lat: geodeticLatitude(aim.lat),
      lon: aim.lon,
    };
    // In draw mode the same key takes a corner instead of a point: two
    // presses, with the arrows between them, are a drag a keyboard can make.
    if (drawer?.active) {
      e.preventDefault();
      const outcome = drawer.markCorner(place);
      if (outcome === "anchored") {
        // Nothing is outlined yet: one corner is not a box: so the marker
        // is what a sighted keyboard user sees the corner land on.
        host.highlight.show({ lat: aim.lat, lon: aim.lon, geometry: null });
        showDrawBanner("corner");
      } else if (outcome === "rejected") {
        showDrawBanner("too-small", true);
      } else {
        host.highlight.clear(); // the outline is the region's own mark now
      }
      return;
    }
    if (!host.controls.enabled) return; // a flight owns the camera
    e.preventDefault(); // Space would otherwise scroll the page
    host.clearSharedSearch();
    host.highlight.show({ lat: aim.lat, lon: aim.lon, geometry: null });
    record("probe");
    runProbe(place.lat, place.lon);
  });

  return drawerReady;
}

async function openCompareSplit(): Promise<void> {
  for (let i = 0; i < 24; i += 1) {
    const button = document.querySelector<HTMLButtonElement>(".compare-button");
    if (button) {
      if (button.getAttribute("aria-pressed") !== "true") button.click();
      return;
    }
    await new Promise((resolve) => {
      setTimeout(resolve, 150);
    });
  }
}
