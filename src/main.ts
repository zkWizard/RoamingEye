// Geist and Geist Mono, self-hosted (SIL OFL 1.1). One typeface on every
// platform, where `system-ui` was Segoe on Windows, SF on a Mac and whatever
// Linux had, so text metrics (and the layouts measured against them) now match
// between a reader's machine and CI.
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import {
  AmbientLight,
  Color,
  DirectionalLight,
  Group,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  Raycaster,
  Scene,
  SphereGeometry,
  Timer,
  Vector2,
  WebGLRenderer,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import {
  LAYERS,
  clampIndexToLayer,
  monthRangeForLayer,
  nearestMonthIndex,
  formatTimelineLabel,
  utcYearMonth,
  type LayerConfig,
  type LayerId,
  type YearMonth,
} from "./lib/timeline";
import { sourceSlugFromHash, sourcesHash } from "./lib/sourceLink";
import {
  encodeViewState,
  decodeViewState,
  sharedPlaceFrom,
  type ProbeShare,
  type SharedPlace,
} from "./lib/viewState";
import type { LookId } from "./fx/looks";
import {
  latLngToVector3,
  vector3ToLatLng,
  formatLatLng,
  geodeticLatitude,
  globeLatitude,
  globePlaceAim,
} from "./lib/geo";
import { bboxOutline, lookupPlace, type GeoResult } from "./lib/geocoding";
import {
  geometryBounds,
  isAreaGeometry,
  type GeoGeometry,
} from "./lib/geojson";
import { refreshDataLatest } from "./lib/freshness";
import {
  rainDailyStartIndex,
  rainStepWord,
  scrubberIndex,
  scrubberMonths,
} from "./lib/rainTimeline";
import {
  isAbortError,
  isBenignGlobeError,
  isOnline,
  OfflineError,
} from "./lib/net";
import { nextPixelRatio, nextPixelRatioForFrames } from "./lib/perf";
import type { ProbeSampler } from "./probe/ProbeSampler";
import type { ProbePanel } from "./ui/ProbePanel";
import type { SearchHandlers } from "./ui/mountSearch";
import { dismissPlaceCompare, frameComparePins } from "./ui/placeCompareBridge";
// The sheet modules load on demand, which is after the search field has
// already taken focus. Importing this now is what lets Escape hand focus
// back to that field instead of the page body.
import "./ui/panelFocus";
import { CompareController } from "./scene/CompareController";
import { CompareControls } from "./ui/CompareControls";
import {
  exportMonthStamp,
  imageryUrlExport,
  provenanceMonths,
  resolvePinnedMonth,
} from "./lib/compare";
import { ShareButton } from "./ui/ShareButton";
import {
  resolveInitialTheme,
  THEME_STORAGE_KEY,
  type Theme,
} from "./lib/theme";
import { GlobeTextureManager } from "./textures/GlobeTextureManager";
import { TimeSlider } from "./ui/TimeSlider";
import { dataCurrencyNote } from "./ui/dataCurrency";
import { LayerSelector } from "./ui/LayerSelector";
import { Toolbar } from "./ui/Toolbar";
import { Legend } from "./ui/Legend";
import type { MapOverlay } from "./overlays/types";
import { AtmosphereOverlay } from "./overlays/AtmosphereOverlay";
import {
  EARTHQUAKE_HOVER_SOURCE_COUNT,
  EarthquakesOverlay,
} from "./overlays/EarthquakesOverlay";
import {
  installMarkerInspect,
  markerTapClaimed,
  welcomeInspectBlocked,
} from "./overlays/inspectTap";
import {
  lazyBorders,
  lazyCities,
  lazyPlateBoundaries,
  lazyTimeZones,
  lazyVolcanoes,
} from "./overlays/lazyMapOverlay";
import { TiledImageryOverlay } from "./overlays/TiledImageryOverlay";
import { createLiveWeatherOverlay } from "./live/weatherMenu";
import { createLiveCyclonesOverlay } from "./live/cyclones/menu";
import { createLiveFiresOverlay } from "./live/fires/menu";
import { createTodayEarthOverlay } from "./live/today/menu";
import { plainLayerName, plainSourceName } from "./lib/plainLanguage";
import type { ViewCard } from "./ui/viewCards";
import type { TerrainGlobe } from "./scene/TerrainGlobe";
import {
  CameraFlyer,
  type FlightEasing,
  type FlightGaze,
} from "./scene/CameraFlyer";
import { GlobeMomentum } from "./scene/GlobeMomentum";
import { remapEquirectangularGlobeRows } from "./scene/equirectangularRows";
import { LocationHighlight } from "./scene/LocationHighlight";
import { HoverInspector } from "./scene/HoverInspector";
import type { RegionDrawer } from "./scene/RegionDrawer";
import { RegionButton } from "./ui/RegionButton";
import { ErrorToast } from "./ui/ErrorToast";
import { Announcer } from "./ui/Announcer";
import {
  SESSION_STORAGE_KEY,
  serializeSession,
  parseSession,
  type RecentSearch,
  type SessionState,
} from "./lib/sessionState";
import type { SearchHit } from "./lib/search/provider";
import type { Bounds } from "./lib/imagery";
import { lazyStudyRegion } from "./scene/lazyStudyRegion";
import { StudyChip } from "./ui/StudyChip";
import type { ShortcutsOverlay } from "./ui/ShortcutsOverlay";
import { ThinkingOrb } from "./ui/ThinkingOrb";
import type { StoryCard, StoryCardHandlers } from "./ui/StoryCard";
import { markStoriesWelcomed, storiesWelcomed } from "./lib/storiesWelcome";
import type { Story } from "./lib/stories";
import {
  phoneDockShowsScale,
  shouldOfferWelcome,
  TIME_HINT_KEY,
  WELCOME_STORY_ID,
} from "./lib/firstVisit";
import type { ClipContext, ClipSubject } from "./ui/ClipRecorder";
import { LEGENDS, legendTicks } from "./lib/legend";
import { ActionMenu } from "./ui/ActionMenu";
import { loadAdmin1Index, loadCountryIndex } from "./lib/countryIndex";
import {
  atlasBordersWanted,
  atlasPhotoView,
  type AtlasChoice,
} from "./lib/atlasBorders";
import { rotateSpeedForDistance, stepGlobeView } from "./lib/navigation";
import {
  MAX_CAMERA_DISTANCE,
  TERRAIN_SURFACE_SCALE,
  WGS84_EQUATORIAL_RADIUS_M,
  altitudeZoomDistance,
  clipPlanes,
  easedAltitudeDistance,
  ellipsoidRadiusUnits,
  metresAboveEllipsoid,
  minimumCameraDistance,
  phoneGlobeFitDistance,
  phoneGlobeVerticalPan,
  storyStripBandBottom,
  pinchAltitudeFactor,
  wheelAltitudeFactor,
} from "./lib/cameraZoom";
import {
  groundPickRadius,
  groundSurfaceForView,
  pickGround,
} from "./lib/groundPick";
import {
  PITCH_3D_DEG,
  applyPose,
  clampPitch,
  eyeLatLon,
  rangeToClearGround,
  wrapHeading,
} from "./lib/cameraPose";
import type { EarthEvent } from "./lib/events";
import type { ShotFrameInput } from "./lib/shotFrame";
import { pageview, record, track } from "./analytics";

/**
 * RoamingEye
 * A grab-to-rotate 3D Earth whose surface is driven by a temporal scrubber:
 * scrub month-by-month through NASA's monthly seasonal composites (vegetation,
 * snow) to watch the planet's seasons shift across years.
 */

declare global {
  interface Window {
    /** Set to true after the first render: used by the e2e smoke test. */
    __APP_READY__?: boolean;
    __VIEW_PITCH__?: number;
    __VIEW_HDG__?: number;
    /** Whether the render loop is running (false while the tab is hidden). */
    __RENDER_ACTIVE__?: boolean;
    /** GPU-resource counters for the soak e2e's leak canary. */
    __RENDERER_STATS__?: () => { textures: number; geometries: number };
    /** "prime" until the settled composite replaces the small first image. */
    __GLOBE_QUALITY__?: "prime" | "sharp";
  }
}

const EARTH_RADIUS = 1;

const canvas = document.querySelector<HTMLCanvasElement>("#globe");
if (!canvas) {
  throw new Error("RoamingEye: #globe canvas element not found");
}

// Spring icons stay in their own chunk. Slots already in the page
// (Save video) fill in when that chunk arrives. Other panels mount
// their own slots through the same loader.
void import("./ui/cuteIcon").then(({ decorateCuteIcons }) => {
  decorateCuteIcons();
});
const loaderEl = document.querySelector<HTMLElement>("#loader");
const loaderSlowEl = document.querySelector<HTMLElement>("#loader-slow");

// The boot curtain's orb: a dotted globe, searching, while the real one loads.
// This module waits on three.js, so the curtain shows "Loading Earth…" alone
// until then and the orb fades in (style.css), rather than a CSS spinner
// being swapped out from under the reader mid-boot. The first imagery request
// is started earlier, by the head script from boot/globePreloadScript.ts, so
// it overlaps that download.
const bootOrb = new ThinkingOrb("searching", 64);
document.querySelector("#loader-orb")?.append(bootOrb.canvas);
bootOrb.start();
const statusEl = document.querySelector<HTMLElement>("#timeline-status");
const layerEl = document.querySelector<HTMLElement>("#layer-selector");
const legendEl = document.querySelector<HTMLElement>("#legend");
const timelineEl = document.querySelector<HTMLElement>("#timeline");
const toolbarEl = document.querySelector<HTMLElement>("#toolbar");
const searchEl = document.querySelector<HTMLElement>("#search");
const tooltipEl = document.querySelector<HTMLElement>("#hover-tooltip");
const reticleEl = document.querySelector<HTMLElement>("#globe-reticle");
const studyChipEl = document.querySelector<HTMLElement>("#study-chip");
const providersPageEl = document.querySelector<HTMLElement>("#providers-page");
const softwarePageEl = document.querySelector<HTMLElement>("#software-page");
const fleetPageEl = document.querySelector<HTMLElement>("#fleet-page");
const probeEl = document.querySelector<HTMLElement>("#probe-panel");
const compareEl = document.querySelector<HTMLElement>("#compare");
const compareDividerEl =
  document.querySelector<HTMLElement>("#compare-divider");
const providersLinkEl = document.querySelector<HTMLElement>("#providers-link");
const softwareLinkEl = document.querySelector<HTMLElement>("#software-link");
const fleetLinkEl = document.querySelector<HTMLElement>("#fleet-link");
const provenanceEl = document.querySelector<HTMLElement>("#provenance");
const controlsEl = document.querySelector<HTMLElement>("#controls");
const exportEl = document.querySelector<HTMLElement>("#export");

// Set by the fold block near the bottom of this file, and called when an
// overlay opens on top of the panel. It is a `let` rather than a direct call
// because the two live at opposite ends of the module: the probe is wired
// during boot and the fold afterwards, and the probe only ever fires it on a
// gesture that happens long after both have run.
let foldHudForOverlay: (() => void) | null = null;

// --- Renderer ---------------------------------------------------------------
// WebGL can be unavailable (blocked by policy, ancient drivers, disabled
// hardware acceleration): the constructor throws. Show a human explanation
// in the loader instead of a blank page and a console stack.
function webglUnavailable(err: unknown): never {
  if (loaderEl) {
    loaderEl.classList.remove("is-hidden");
    loaderEl.innerHTML = `
      <div class="loader__fallback">
        <h2>RoamingEye needs WebGL</h2>
        <p>Your browser blocked or doesn't support WebGL, which draws the 3D
        globe. Try enabling hardware acceleration in your browser settings,
        updating your graphics drivers, or a current version of Chrome,
        Firefox, Edge, or Safari.</p>
        <p><a href="https://get.webgl.org/" target="_blank" rel="noopener">Test WebGL support →</a></p>
      </div>`;
  }
  throw err instanceof Error ? err : new Error(String(err));
}
let renderer: WebGLRenderer;
try {
  renderer = new WebGLRenderer({ canvas, antialias: true });
} catch (err) {
  webglUnavailable(err);
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);

// --- Scene & camera ---------------------------------------------------------
const scene = new Scene();

const camera = new PerspectiveCamera(
  45,
  window.innerWidth / window.innerHeight,
  0.01, // near plane small enough to get right down to the surface
  100
);
camera.position.set(0, 0, 3.2);

// --- Lighting ---------------------------------------------------------------
// Strong ambient so the whole globe stays readable (satellite-eye feel),
// plus a soft directional light for a little dimensionality.
scene.add(new AmbientLight(0xffffff, 1.1));

const sunLight = new DirectionalLight(0xffffff, 1.0);
sunLight.position.set(5, 3, 5);
scene.add(sunLight);

// Terrain meshes are Lambert (the imagery is divided by π) and only they
// sit on layer 1. This fill brings Esri water and land back up to a readable
// satellite brightness; the sphere keeps the lights above, which were tuned
// for its Standard material.
const terrainFill = new AmbientLight(0xffffff, 1.35);
terrainFill.layers.set(1);
scene.add(terrainFill);
camera.layers.enable(1);

// --- Theme (light/dark) -------------------------------------------------------
// The page chrome follows the theme. The globe itself stays in space in both,
// so a light theme is not a pale card behind the Earth. Stars and the limb
// arrive with the sky chunk, after this first frame.
const SPACE_BG = new Color(0x05070d); // matches --bg (dark)

function applyTheme(theme: Theme): void {
  // The canvas stays space in both themes. The argument is the page theme,
  // which the toggle passes and the first paint also calls with.
  void theme;
  renderer.setClearColor(SPACE_BG, 1);
}

function setFootage(on: boolean): void {
  // The sky chunk draws the stars. A look only darkens the page behind the
  // canvas, so a light theme does not show through as a pale card.
  document.documentElement.classList.toggle("is-footage", on);
}

const themeEl = document.querySelector<HTMLElement>("#theme-toggle");
// The toggle class arrives with the More menu. The first frame still has to
// paint the saved theme, which is a storage read and one attribute.
{
  let stored: string | null;
  try {
    stored = window.localStorage.getItem(THEME_STORAGE_KEY);
  } catch {
    stored = null;
  }
  const initial = resolveInitialTheme(
    stored,
    window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? true
  );
  document.documentElement.setAttribute("data-theme", initial);
  applyTheme(initial);
}

function mountThemeToggle(): Promise<void> {
  if (!themeEl || themeEl.childElementCount > 0) return Promise.resolve();
  return import("./ui/ThemeToggle").then(({ ThemeToggle }) => {
    if (themeEl.childElementCount > 0) return;
    new ThemeToggle(themeEl, applyTheme);
  });
}

// --- Earth ------------------------------------------------------------------
// The science layer. A transparent PNG, so oceans and no-data show whatever
// is behind the sphere instead of a dark fill. The dark colour holds only
// until the first composite arrives (GlobeTextureManager tints it white).
// A close view stops this shell drawing (see TerrainGlobe). Hover, click,
// and the center readout meet the ground in lib/groundPick, not this mesh:
// the shell sits about 25 km outside the terrain, and a tilted ray that
// hits it first names a place toward the camera.
const earthGeometry = new SphereGeometry(EARTH_RADIUS, 96, 96);
// Plate carrée rows are WGS84. The sphere's rows are the globe angle.
remapEquirectangularGlobeRows(earthGeometry);
const earth = new Mesh(
  earthGeometry,
  new MeshStandardMaterial({
    color: 0x111418,
    roughness: 1,
    metalness: 0,
    transparent: true,
    // Colormap layers draw here. Filmic grading stays on the satellite mesh.
    toneMapped: false,
  })
);
scene.add(earth);

// Satellite imagery over streamed terrain, loaded off the first-paint path.
// From orbit it shows through the science sphere; up close it carries the
// month itself and the sphere stops drawing.
let terrainGlobe: TerrainGlobe | null = null;
let terrainView: { layer: LayerConfig; ym: YearMonth } | null = null;
/** True while a multi-month probe owns the network. Survives the chunk arriving mid-sample. */
let terrainSampling = false;

function setTerrainSampling(active: boolean): void {
  terrainSampling = active;
  terrainGlobe?.setSampling(active);
}

let terrainBootStarted = false;
function startTerrain(): void {
  if (terrainBootStarted) return;
  terrainBootStarted = true;
  // After the first image is on screen. Starting it with the curtain would
  // spend the phone's bandwidth on elevation tiles before the globe appears.
  void import("./scene/TerrainGlobe")
    .then(({ TerrainGlobe: Terrain }) => {
      terrainGlobe = new Terrain(camera, renderer, EARTH_RADIUS);
      terrainGlobe.setSampling(terrainSampling);
      scene.add(terrainGlobe.object);
      if (terrainView) {
        terrainGlobe.setScience(terrainView.layer, terrainView.ym);
      }
      terrainGlobe.setPhotoOnly(photoBase);
    })
    .catch((err: unknown) => {
      console.warn("RoamingEye: terrain globe failed to load", err);
    });
}

// --- Map overlays (toolbar-toggleable) --------------------------------------
// Tiled streaming (RFC-001, on by default): re-drapes the visible globe with
// WMTS tiles at the level the zoom justifies; the single full-globe texture
// below acts as the far-zoom level 0. Fed the current layer/month by
// refreshGlobe(), driven per-frame from the render loop.
const hdTiles = new TiledImageryOverlay(
  renderer.capabilities.getMaxAnisotropy()
);

// Surfaced early so the geolocation overlay can report a denied permission.
const errorToast = new ErrorToast();
const announcer = new Announcer();

const citiesOverlay = lazyCities();
const plateBoundariesOverlay = lazyPlateBoundaries();
const volcanoesOverlay = lazyVolcanoes();
const earthquakesOverlay = new EarthquakesOverlay();
const atmosphereOverlay = new AtmosphereOverlay();
const liveTodayRoot = new Group();
liveTodayRoot.visible = false;
const liveToday = createTodayEarthOverlay(
  liveTodayRoot,
  renderer.capabilities.getMaxAnisotropy()
);
const liveWeatherRoot = new Group();
liveWeatherRoot.visible = false;
const liveWeather = createLiveWeatherOverlay(liveWeatherRoot, renderer);
const liveCyclonesRoot = new Group();
liveCyclonesRoot.visible = false;
const liveCyclones = createLiveCyclonesOverlay(liveCyclonesRoot, {
  canvas,
  camera,
});
const liveFiresRoot = new Group();
liveFiresRoot.visible = false;
const liveFires = createLiveFiresOverlay(liveFiresRoot, {
  canvas,
  camera,
});
const overlays: MapOverlay[] = [
  hdTiles,
  lazyBorders(),
  citiesOverlay,
  atmosphereOverlay,
  // The geology trio. Plates, volcanoes, and time zones stay out of the
  // entry chunk until the visitor turns them on. US counties already load
  // from the borders overlay the same way.
  plateBoundariesOverlay,
  volcanoesOverlay,
  earthquakesOverlay,
  lazyTimeZones(),
  liveToday,
  liveWeather,
  liveCyclones,
  liveFires,
];
for (const overlay of overlays) scene.add(overlay.object);

const highlight = new LocationHighlight();
scene.add(highlight.object);

// High-resolution study regions are kept separate from place search. Search
// results use their actual returned boundaries, rather than a generic image box.
/** Set once the chart exists. A phone folds that chart while a close-up is up. */
let onStudyPhoto: ((open: boolean) => void) | undefined;

function exitStudyRegion(): void {
  studyRegion.hide();
  studyChip?.hide();
  onStudyPhoto?.(false);
}

/** Frame a box the way a drawn close-up does, including a tighter crop. */
function frameStudyBounds(bounds: Bounds): void {
  const midLat = (bounds.south + bounds.north) / 2;
  const rawLon = (bounds.west + bounds.east) / 2;
  const midLon = ((((rawLon + 180) % 360) + 360) % 360) - 180;
  void import("./lib/placeFrame").then(({ flyToDistance }) => {
    flyToView(
      globeLatitude(midLat),
      midLon,
      flyToDistance([bounds.south, bounds.north, bounds.west, bounds.east])
    );
  });
}

/** Drape a sharp photo on the box the visitor just drew, and frame it. */
function openDrawnStudy(bounds: Bounds): void {
  const ym = months[currentIndex];
  if (!ym) return;
  studyChip?.setGap(false);
  studyChip?.show("this area");
  studyRegion.show(bounds, ym);
  frameStudyBounds(bounds);
  onStudyPhoto?.(true);
}
const studyChip = studyChipEl
  ? new StudyChip(studyChipEl, exitStudyRegion)
  : null;
const studyRegion = lazyStudyRegion(renderer.capabilities.getMaxAnisotropy(), {
  onLoadingChange: (loading) =>
    setStatus(loading ? "Loading a close-up photo…" : ""),
  onStatus: (text) => studyChip?.setDetail(text),
  onFrame: (bounds) => frameStudyBounds(bounds),
  onGap: (gap) => studyChip?.setGap(gap),
});
scene.add(studyRegion.object);

/** The science sphere is hidden and the terrain mesh is the picture. */
let terrainDrawn = false;
/** A month comparison keeps the science sphere on purpose. */
let compareShowing = false;

// --- Hover inspector (coordinate + country readout) -------------------------
// Hoisted out of the block: the pointer is not the only thing that aims at the
// globe, and the keyboard section below puts the same readout on the point the
// arrow keys are turning towards.
let inspector: HoverInspector | undefined;
if (tooltipEl) {
  const hover = new HoverInspector(canvas, camera, tooltipEl, () =>
    currentGroundRadius()
  );
  inspector = hover;
  hover.addPointSource(() => citiesOverlay.hoverSource);
  hover.addPointSource(() => volcanoesOverlay.hoverSource);
  for (let index = 0; index < EARTHQUAKE_HOVER_SOURCE_COUNT; index += 1) {
    hover.addPointSource(() => earthquakesOverlay.hoverSources[index]);
  }
  hover.addLineSource(() => plateBoundariesOverlay.hoverSource);
  loadCountryIndex()
    .then((index) => {
      hover.setCountryIndex(index);
      // Admin-1 (province/state) is ~1.3 MB gzipped: load it only after the
      // small country index has landed, so it never competes with boot. The
      // hover upgrades in place: coords → country → province, country.
      loadAdmin1Index()
        .then((admin1) => hover.setAdmin1Index(admin1))
        .catch((err) =>
          console.warn("RoamingEye: admin-1 index failed to load", err)
        );
    })
    .catch((err) =>
      console.warn("RoamingEye: country index failed to load", err)
    );
}

// --- Temporal imagery pipeline ----------------------------------------------
// Restore a shared view (layer, month, camera) from the URL hash, if present :
// links reproduce exactly what the sender was looking at. Each layer exposes
// its full published record (MERRA-2 reaches back to 1980), so `months` is
// per-layer (the hash layer is resolved first) and the slider rebuilds on
// layer switch.
const initialView = decodeViewState(window.location.hash);
// Captured before any later hash rewrite. A share link has no `do` field.
const actionHash = window.location.hash.includes("do=")
  ? window.location.hash
  : "";
let currentLook: LookId = initialView.look ?? "natural";
let cinematicOn = initialView.cine === true;
let presentLook: ((draw: (gl: WebGLRenderer) => void) => void) | null = null;
if (currentLook !== "natural") setFootage(true);
// The last session's working context (layer/month/overlays) restores on a
// plain revisit; an explicit URL hash always wins. localStorage can throw
// (private mode): degrade to defaults, never break boot.
function loadStoredSession(): SessionState {
  try {
    return parseSession(window.localStorage.getItem(SESSION_STORAGE_KEY));
  } catch {
    return {};
  }
}
const storedSession = loadStoredSession();
let recentSearches: RecentSearch[] = storedSession.recent ?? [];
let currentLayer: LayerId = initialView.layer ?? storedSession.layer ?? "ndvi";
let months: YearMonth[] = scrubberMonths(LAYERS[currentLayer]);
let currentIndex = months.length - 1; // default: the newest entry
// Nearest-entry mapping (not raw month arithmetic) so annual layers'
// non-consecutive timelines restore correctly too. Rain's bare latest
// month opens on the newest day.
const restoredMonth = initialView.month ?? storedSession.month;
if (restoredMonth) {
  currentIndex = scrubberIndex(months, restoredMonth);
}
currentIndex = clampIndexToLayer(months, currentIndex, LAYERS[currentLayer]);
let gazePitch = clampPitch(initialView.camera?.pitch ?? 0);
let gazeHeading = wrapHeading(initialView.camera?.hdg ?? 0);
if (initialView.camera) {
  const { lat, lon, alt } = initialView.camera;
  camera.position.copy(latLngToVector3(lat, lon, EARTH_RADIUS + alt));
}

let firstLoadDone = false;
// Work that waits for the curtain to lift: a shared story link, the stories
// invitation. Run once, when the first imagery is on screen.
const afterFirstLoad: Array<() => void> = [];

// The time-lapse (TimeSlider's play button). Playback holds on each month until
// its imagery is on screen, so it asks whether the month last shown has
// arrived; and while it plays, the per-frame loading line would flicker in an
// aria-live row on every uncached month, so that line waits for it to stop.
let imageryReady = true;
let playing = false;
let timeSlider: TimeSlider | undefined;
/** Today's Earth is on, so the month slider names that day instead. */
let todayEarthOn = false;
let todayEarthDay = "";
let todayEarthHeard = false;
/** A live command is showing the satellite photo instead of a science colour. */
let photoBase = false;
/** Close zoom where the month has faded and the photo is what is on screen. */
let satelliteDock = false;
/** True when this command turned Today's Earth on, so leaving it can turn it off. */
let photoBroughtToday = false;
// The stories card (StoryCard.ts), built near the end of this module. Declared
// here because a layer switch the reader makes ends story mode.
let storyCard: StoryCard | undefined;
/** The reader grabbed the globe during a tour. The stories block fills this in. */
let onTourInterrupted: (() => void) | undefined;

// Video clips (ClipRecorder.ts, loaded on demand) draw each frame right after
// the globe renders, and record one playback: a clip waits for a playback that
// starts after it asks, and ends when that one stops.
const frameHooks = new Set<() => void>();
const playbackEndWaiters: Array<() => void> = [];
let playbackArmed = false;
function nextPlaybackEnd(): Promise<void> {
  playbackArmed = false;
  return new Promise((resolve) => playbackEndWaiters.push(resolve));
}

// How long the boot curtain may sit on a mute spinner before it says what it
// is waiting on. Under a stalled upstream the first imagery request runs its
// full 15 s timeout (lib/net.ts) before "Imagery failed to load" and the retry
// button appear: and both of those are painted *behind* the curtain, which
// covers the viewport at z-index 3. So the entire user-visible event for the
// first fifteen seconds of a GIBS stall was a spinner and "Loading Earth…",
// identical to a healthy boot that happens to be a second slow. Six seconds
// clears an ordinary boot (2–4 s) comfortably; past it, silence is the wrong
// answer whether the cause is NASA's service or the user's connection.
const SLOW_BOOT_NOTICE_MS = 6000;

const slowBootTimer = setTimeout(() => {
  if (firstLoadDone || !loaderSlowEl) return;
  const line = document.createElement("p");
  line.className = "loader__slow-text";
  // Names the service rather than blaming the connection: from here the two
  // are indistinguishable, and this audience knows what GIBS is.
  line.textContent = "NASA GIBS is slow to answer: still waiting on imagery.";
  loaderSlowEl.appendChild(line);
}, SLOW_BOOT_NOTICE_MS);

// The curtain is coming up, either onto the globe or onto the failure message
// it was hiding: the notice has nothing left to add in either case.
function clearSlowBootNotice(): void {
  clearTimeout(slowBootTimer);
  loaderSlowEl?.replaceChildren();
}

const textures = new GlobeTextureManager(
  earth.material,
  renderer.capabilities.getMaxAnisotropy(),
  {
    preview: { width: 1024, height: 512 }, // prefetched for every month → instant, crisp scrub
    sharp: { width: 2048, height: 1024 }, // loaded for the settled month (final refinement)
    onDisplayed: (quality) => {
      window.__GLOBE_QUALITY__ = quality;
    },
    onLoadingChange: (loading) => {
      imageryReady = !loading;
      // A later month that does arrive clears a chip left by one that did
      // not. onError runs after this on a real failure and shows it again.
      if (!loading) retryBtn.hidden = true;
      setStatus(loading && !playing ? "Loading imagery…" : "");
      if (!loading && !firstLoadDone) {
        firstLoadDone = true;
        for (const run of afterFirstLoad.splice(0)) run();
        clearSlowBootNotice();
        loaderEl?.classList.add("is-hidden");
        // The curtain fades over 0.6 s (style.css); the orb turns through it.
        setTimeout(() => bootOrb.stop(), 700);
      }
    },
    onError: () => {
      // Could be genuinely absent data or a GIBS hiccup: offer the retry.
      setStatus("Imagery failed to load");
      retryBtn.hidden = false;
    },
  }
);

// Failed imagery is not cached (see GlobeTextureManager), so retrying is
// simply re-driving the pipeline for the current view.
const retryBtn = document.createElement("button");
retryBtn.type = "button";
retryBtn.className = "status-retry";
retryBtn.textContent = "Retry";
// The visible word stays short. The accessible name says what it retries,
// and the status sentence beside it is the explanation a sighted reader sees.
retryBtn.setAttribute("aria-label", "Retry loading imagery");
retryBtn.setAttribute("aria-describedby", "timeline-status");
retryBtn.hidden = true;
statusEl?.insertAdjacentElement("afterend", retryBtn);
retryBtn.addEventListener("click", () => refreshGlobe());

function refreshGlobe(): void {
  retryBtn.hidden = true;
  const layer = LAYERS[currentLayer];
  const ym = months[currentIndex];
  textures.show(layer, ym);
  hdTiles.setView(layer, ym);
  terrainView = { layer, ym };
  terrainGlobe?.setScience(layer, ym);
  updateProvenance();
}

// Prefetch previews so scrubbing updates the globe live at month boundaries.
// Full-record layers hold 550+ months: warming them all at once would pin
// hundreds of MB of textures, so warm the recent decade and extend backwards
// on demand as the user scrubs into older months.
const PREFETCH_CHUNK = 120;
let warmedStart = Number.MAX_SAFE_INTEGER;

function prefetchFrom(index: number): void {
  const start = Math.max(0, index);
  if (start >= warmedStart) return;
  warmedStart = start;
  textures.prefetchPreviews(LAYERS[currentLayer], months.slice(start));
}

function resetPrefetch(): void {
  warmedStart = Number.MAX_SAFE_INTEGER;
  prefetchFrom(months.length - PREFETCH_CHUNK);
}

function ensureWarm(index: number): void {
  if (index - 24 < warmedStart) prefetchFrom(index - PREFETCH_CHUNK);
}

// --- UI ---------------------------------------------------------------------
// The slider is rebuilt on layer switch because each layer's month range
// differs (its constructor clears the container).
function buildTimeline(): void {
  if (!timelineEl) return;
  timeSlider = new TimeSlider(
    timelineEl,
    months,
    currentIndex,
    (index) => {
      currentIndex = index;
      // A place comparison names one month. Scrubbing leaves that sentence
      // behind, so the panel closes instead of describing the wrong date.
      dismissPlaceCompare();
      refreshGlobe();
      ensureWarm(index);
      // A drawn region re-resolves its own texture per month; at playback
      // speed that is a download a frame, so it holds and catches up on stop.
      if (studyRegion.active && !playing) {
        studyRegion.setMonth(months[currentIndex]);
      }
      compareControls?.setLiveMonth(LAYERS[currentLayer], months[currentIndex]);
      scheduleHashSync();
    },
    (ym) => formatTimelineLabel(LAYERS[currentLayer], ym),
    LAYERS[currentLayer].cadence === "annual"
      ? "year"
      : LAYERS[currentLayer].id === "precip"
        ? "day"
        : "month",
    (message) => announcer.announce(message),
    {
      isFrameReady: () => imageryReady,
      replayFrom:
        LAYERS[currentLayer].id === "precip"
          ? () => rainDailyStartIndex(months)
          : undefined,
      stepBetween:
        LAYERS[currentLayer].id === "precip" ? rainStepWord : undefined,
      onUserScrub: () => {
        record("scrub");
        dismissTimeHint();
      },
      onPlayingChange: (isPlaying) => {
        playing = isPlaying;
        if (isPlaying) playbackArmed = true;
        else if (playbackArmed) {
          playbackArmed = false;
          for (const done of playbackEndWaiters.splice(0)) done();
        }
        // Frames show at preview resolution; the full-resolution load waits
        // for the month the playback comes to rest on.
        textures.holdRefinement(isPlaying);
        if (!isPlaying) {
          // A failure still on screen keeps its own sentence. Clearing it
          // here used to leave the Retry chip beside "Newest data".
          if (retryBtn.hidden) {
            setStatus(imageryReady ? "" : "Loading imagery…");
          }
          if (studyRegion.active) studyRegion.setMonth(months[currentIndex]);
        }
      },
    }
  );
  // The record end (and so how far behind the calendar it is) belongs to the
  // layer, so the resting caption is re-stated wherever the slider is rebuilt:
  // boot, layer switch, and the freshness probe extending the range.
  setStatus("");
  const hint = document.getElementById("time-hint");
  if (hint && !hint.hidden) {
    timelineEl
      .querySelector(".timeline__track")
      ?.setAttribute("aria-describedby", "time-hint");
  }
  if (todayEarthOn) syncTodayTimeline();
  controlsEl?.classList.toggle("is-daily", currentLayer === "precip");
}
buildTimeline();

// P plays or pauses the time-lapse from anywhere but a text field; Space does
// the same while the ruler itself has focus (TimeSlider).
document.addEventListener("keydown", (e) => {
  if (e.key !== "p" && e.key !== "P") return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const target = e.target as HTMLElement | null;
  if (
    target &&
    (target.tagName === "INPUT" ||
      target.tagName === "TEXTAREA" ||
      target.isContentEditable)
  ) {
    return;
  }
  e.preventDefault();
  timeSlider?.toggle();
});

const legend = legendEl ? new Legend(legendEl, currentLayer) : undefined;
// The science chunk is the probe notes. A compare or a legend press is the
// other way it is first needed, so start it then rather than at boot.
function touchScience(): void {
  void import("./probe/scienceNotes");
}
legendEl?.addEventListener("pointerdown", () => touchScience(), { once: true });
hdTiles.onVisibleCoverageChange(({ requested, loaded, failed }) => {
  legend?.setTerrainTileCoverage(requested, loaded, failed);
});

// Assigned by the probe/compare sections below; the layer selector closes
// both because their contents belong to the previous layer.
let closeProbe: (() => void) | undefined;
// Re-charts the place already on screen when the layer changes. A search
// does not call this: the record is a click, a drawn box, or Enter.
let chartPlace: ((result: GeoResult) => void) | undefined;
// The search result the open chart belongs to. The place stays outlined when
// the layer changes, so its chart follows the new layer instead of closing.
let chartedPlace: GeoResult | undefined;
// Set once the probe section builds it. The globe's key handler lives at module
// scope, above the drawer, and has to ask whether draw mode owns the arrows.
let regionDrawer: RegionDrawer | undefined;
// Tap a quake, volcano, or city for a plain-language card. The welcome
// flow is ignored inside the installer. A hit skips the probe chart.
// Same cut as NEAR_HERE_ZOOM_M in lib/nearHere.ts. The number lives here so
// the Near here chunk stays unloaded until a place is actually in view.
const NEAR_HERE_ZOOM_M = 2_000_000;
// The same two sentences are shown for a point and for a drawn box. One
// copy keeps the entry script under its size cap.
const NO_TIME_SERIES =
  "This layer has no time dimension: pick a monthly layer to chart a series.";
const NO_NUMERIC_SERIES =
  "This layer shows classes, not a measurement: there is no numeric series to chart.";

interface NearPinState {
  id: string;
  title: string;
  lat: number;
  lon: number;
  lock: boolean;
}

let nearPin: NearPinState | null = null;
let nearHereModule:
  Promise<typeof import("./place/nearHereController")> | undefined;

function rememberNearPlace(
  id: string,
  title: string,
  lat: number,
  lon: number,
  lock: boolean
): void {
  nearPin = { id, title, lat, lon, lock };
  syncNearHere();
}

function syncNearHere(): void {
  if (welcomeInspectBlocked()) return;
  const aim = aimLatLon();
  const altitudeM = metresAboveEllipsoid(camera.position.length(), aim.lat);
  if (!nearPin && altitudeM > NEAR_HERE_ZOOM_M) return;
  nearHereModule ??= import("./place/nearHereController");
  void nearHereModule.then(
    (mod) =>
      mod.syncNearHere({
        welcomeBlocked: welcomeInspectBlocked,
        view: () => {
          const hit = pickViewGround(0, 0);
          const aim = aimLatLon();
          const where = hit?.place ?? {
            lat: geodeticLatitude(aim.lat),
            lon: aim.lon,
          };
          return {
            lat: where.lat,
            lon: where.lon,
            distance: camera.position.length(),
          };
        },
        pinned: () => nearPin,
        clearPin: () => {
          nearPin = null;
        },
        sources: () => [
          citiesOverlay,
          volcanoesOverlay,
          earthquakesOverlay,
          liveFires,
          liveCyclones,
        ],
        flyTo: (lat, lon) => {
          nearPin = null;
          // Nearby rows are catalog coordinates (WGS84). The radius helpers
          // want that geodetic latitude; the camera wants the globe angle.
          const height = metresAboveEllipsoid(camera.position.length(), lat);
          const distance =
            height > NEAR_HERE_ZOOM_M
              ? ellipsoidRadiusUnits(lat) +
                (800_000 / WGS84_EQUATORIAL_RADIUS_M) * TERRAIN_SURFACE_SCALE
              : camera.position.length();
          flyToView(globeLatitude(lat), lon, distance);
        },
      }),
    (err) => console.warn("RoamingEye: Near here failed to load", err)
  );
}

installMarkerInspect({
  canvas,
  camera,
  scene,
  overlays: () => overlays,
  quiet: () => regionDrawer?.active === true,
  onInspect: (selection) => {
    if (!selection) {
      nearPin = null;
      syncNearHere();
      return;
    }
    rememberNearPlace(
      selection.id,
      selection.title,
      selection.lat,
      selection.lon,
      true
    );
  },
});
let compareControls: CompareControls | undefined;
// The pinned month behind the divider, for surfaces that run before the
// comparison controller is constructed (it needs the renderer and the globe
// material, so it is built with the rest of the compare section below). The
// initial refreshGlobe() draws the provenance line before that point, when no
// comparison can be on screen.
let pinnedComparisonMonth: () => YearMonth | undefined = () => undefined;
let placeInsightsModule:
  Promise<typeof import("./place/placeInsightsController")> | undefined;

/**
 * The place-insights subsystem (panel UI, samplers, and every per-domain
 * reading) only matters once a search resolves a place, so it loads as its
 * own chunk on first use rather than riding the boot bundle.
 */
function runPlaceInsights(result: GeoResult): void {
  placeInsightsModule ??= import("./place/placeInsightsController");
  void placeInsightsModule.then(
    (m) =>
      m.runPlaceInsights(result, {
        activeLayer: currentLayer,
        // A card puts its layer on the globe; the place's chart follows it.
        onSelectLayer: (id) => {
          if (id !== currentLayer) switchLayer(id);
        },
      }),
    () => {
      // A chunk fetch can fail on a flaky connection, and until now the only
      // report was the global unhandled-rejection toast quoting a hashed
      // bundle URL: which names nothing a reader in the field can act on.
      // Reloading is the remedy this path can honestly name. The rejected
      // import is held in `placeInsightsModule`, so a later search reuses it
      // and never issues another request. (A fresh import() would re-fetch
      // on Chromium 156+, which no longer caches a failed module fetch; this
      // path does not make that second call.)
      errorToast.show(
        "Couldn't load place details. Reload the page to try again."
      );
    }
  );
}

let layerSelector: LayerSelector | undefined;

/**
 * Switch the layer, as the picker does. A story switches layers too; when the
 * reader does it themselves, they have left the story, so story mode ends.
 */
function showPhotoBase(): void {
  if (!photoBase) {
    photoBase = true;
    photoBroughtToday = !overlayState.has("today-earth");
  }
  terrainGlobe?.setPhotoOnly(true);
  legend?.setPhotoBase(true);
  if (photoBroughtToday) toolbar?.press("today-earth", true);
  else layerSelector?.setStandIn("Satellite photo");
}

function clearPhotoBase(): void {
  if (!photoBase) return;
  photoBase = false;
  terrainGlobe?.setPhotoOnly(false);
  legend?.setPhotoBase(false);
  if (photoBroughtToday && overlayState.has("today-earth")) {
    photoBroughtToday = false;
    toolbar?.press("today-earth", false);
    return;
  }
  photoBroughtToday = false;
  if (!todayEarthOn) layerSelector?.setStandIn(null);
}

function switchLayer(id: LayerId, { fromStory = false } = {}): void {
  clearPhotoBase();
  dismissPlaceCompare();
  if (!fromStory) storyCard?.dismiss();
  layerSelector?.select(id);
  toolbar?.setActiveLayer(id);
  const place = fromStory ? undefined : chartedPlace;
  closeProbe?.();
  compareControls?.exit();
  const selected = months[currentIndex];
  const wasAtEnd = currentIndex === months.length - 1;
  currentLayer = id;
  legend?.setLayer(id);
  // A failed chunk already raised its own toast when the search ran.
  void placeInsightsModule?.then(
    (m) => m.setActivePlaceLayer(id),
    () => undefined
  );
  months = scrubberMonths(LAYERS[id]);
  // Keep the closest calendar month selected where the new layer covers it;
  // clamp into range otherwise (reanalysis/ocean products start/lag apart,
  // annual layers step by year). Opening rain from the newest entry of
  // another layer lands on the newest rain day.
  currentIndex =
    id === "precip" && wasAtEnd
      ? months.length - 1
      : scrubberIndex(months, selected);
  currentIndex = clampIndexToLayer(months, currentIndex, LAYERS[id]);
  buildTimeline();
  if (studyRegion.active) studyRegion.setMonth(months[currentIndex]);
  refreshGlobe();
  resetPrefetch();
  scheduleHashSync();
  if (place) chartPlace?.(place);
}

if (layerEl) {
  layerSelector = new LayerSelector(layerEl, currentLayer, (id) =>
    switchLayer(id)
  );
}

refreshGlobe(); // kick off the initial month
// Preview warming, the freshness probe, and the terrain mesh wait until that
// first image is up. They share the connection the curtain is waiting on.
// NASA publishes a new month every few weeks; the probe grows the timeline
// to that month so the deployed site stays current (see lib/freshness.ts).
afterFirstLoad.push(() => {
  startTerrain();
  void refreshDataLatest()
    .then((grew) => {
      if (!grew) {
        resetPrefetch();
        return;
      }
      // Each product family is pinned on its own. Rebuild only when the
      // current layer's record actually grew.
      const fresh = scrubberMonths(LAYERS[currentLayer]);
      const prevEnd = months[months.length - 1];
      const nextEnd = fresh[fresh.length - 1];
      if (
        prevEnd &&
        nextEnd &&
        prevEnd.year === nextEnd.year &&
        prevEnd.month === nextEnd.month &&
        (prevEnd.day ?? 1) === (nextEnd.day ?? 1)
      ) {
        resetPrefetch();
        return;
      }
      const selected = months[currentIndex];
      const wasAtEnd = currentIndex === months.length - 1;
      months = fresh;
      // Follow the newest entry if the user was already on it (the default
      // view); otherwise stay on whatever date they had selected.
      currentIndex = wasAtEnd
        ? months.length - 1
        : scrubberIndex(months, selected);
      buildTimeline();
      refreshGlobe();
      resetPrefetch();
      scheduleHashSync();
    })
    .catch(() => resetPrefetch());
});

// --- Provenance & export ------------------------------------------------------
function updateProvenance(): void {
  if (!provenanceEl) return;
  if (satelliteDock) {
    provenanceEl.textContent = "Satellite photo";
    return;
  }
  if (todayEarthOn) {
    provenanceEl.textContent = todayEarthDay
      ? `NASA GIBS true colour · ${todayEarthDay}`
      : "NASA GIBS true colour";
    return;
  }
  const layer = LAYERS[currentLayer];
  provenanceEl.textContent = `${plainSourceName(currentLayer)} · ${provenanceMonths(
    layer,
    months[currentIndex],
    pinnedComparisonMonth()
  )}`;
}

function mountExport(): Promise<void> {
  if (!exportEl || exportEl.childElementCount > 0) return Promise.resolve();
  return import("./ui/ExportControls").then(({ ExportControls }) => {
    if (!exportEl || !canvas || exportEl.childElementCount > 0) return;
    new ExportControls(
      exportEl,
      {
        downloadPng: () => {
          // Render a fresh frame and read the canvas in the same task. The
          // drawing buffer isn't preserved between frames. An active comparison
          // exports exactly what's on screen, divider split included. A look
          // is already in that frame.
          drawScene();
          canvas.toBlob((blob) => {
            // A successful save reports itself through the browser's own download
            // chrome, so it needs no message of ours. A failed encode fires no
            // download at all: without this the press is answered by nothing
            // whatsoever, on every channel. The toast is `role="alert"`, so the
            // one line covers both the user who would have seen the file appear
            // and the one who would have heard it.
            if (!blob) {
              errorToast.show("Couldn't save the PNG. Try again.");
              return;
            }
            const ym = months[currentIndex];
            const a = document.createElement("a");
            a.href = URL.createObjectURL(blob);
            // Version in the filename: a figure in a slide deck stays traceable
            // to the software that rendered it, months later. `showing` (not
            // `active`) is the right gate here: it is the pinned texture landing
            // that puts a second month into the pixels being read back.
            a.download = `roamingeye_${currentLayer}_${exportMonthStamp(ym, compare.showing ? compare.pinned : undefined)}_v${__APP_VERSION__}.png`;
            a.click();
            URL.revokeObjectURL(a.href);
          }, "image/png");
        },
        // A comparison is built from two GetMap requests, so the copied URL has
        // to name both months: `showing` again, for the same reason as the PNG.
        imageryUrl: () =>
          imageryUrlExport(
            LAYERS[currentLayer],
            months[currentIndex],
            compare.showing ? compare.pinned : undefined
          ),
      },
      (message) => announcer.announce(message)
    );
  });
}

// Intended overlay on/off state: tracked separately from object.visible
// (which lags behind async lazy loads) so persistence is race-free. A stored
// list (even empty) is authoritative; otherwise the defaults apply.
const ephemeralOverlayIds = new Set(
  overlays.filter((o) => o.ephemeral).map((o) => o.id)
);
const overlayState = new Set<string>(
  (
    storedSession.overlays ??
    overlays.filter((o) => o.defaultOn).map((o) => o.id)
  ).filter((id) => !ephemeralOverlayIds.has(id))
);
/** Reader's coastline choice. Auto follows the picture. */
let atlasUser: AtlasChoice = storedSession.atlasBorders ?? "auto";
/** True while the frame is the satellite photo, not a data colour. */
let atlasPhoto = overlayState.has("today-earth");
/** A story is forcing its own overlays. Don't fight it until it ends. */
let atlasStory = false;
let atlasWasInStory = false;
if (atlasBordersWanted(atlasUser, atlasPhoto)) overlayState.add("borders");
else overlayState.delete("borders");

function saveSession(): void {
  try {
    window.localStorage.setItem(
      SESSION_STORAGE_KEY,
      serializeSession({
        layer: currentLayer,
        month: months[currentIndex],
        overlays: [...overlayState],
        recent: recentSearches,
        ...(atlasUser === "auto" ? {} : { atlasBorders: atlasUser }),
      })
    );
  } catch {
    // Private mode / storage disabled: persistence is best-effort.
  }
}

// How long an overlay may take to load before its toggle admits it's waiting.
// Under this, the spinner would be a flicker the eye reads as a glitch; over
// it, silence reads as a dead button.
const PENDING_INDICATOR_DELAY_MS = 150;

// Toolbar overlays: load lazily on first enable, then toggle visibility.
// Returns whether the overlay is now in the requested state: an enable whose
// lazy load fails (e.g. geolocation denied) stays off so the caller can revert.
async function toggleOverlay(
  overlay: MapOverlay,
  on: boolean,
  // Whether a failed enable is worth a toast. True for a press the user just
  // made; false while restoring a saved session, because a cold boot on a bad
  // connection would otherwise open with an error over the globe, and the
  // offline banner covers that case honestly enough. The restore stays silent
  // but no longer stays wrong: its caller un-presses the button and drops the
  // legend key, so the bar reports what the globe is actually drawing.
  reportFailure = false
): Promise<boolean> {
  if (on && overlay.ensureLoaded) {
    try {
      await overlay.ensureLoaded();
    } catch (err) {
      console.warn(`RoamingEye: overlay "${overlay.id}" failed to load`, err);
      // Say so. The toggle is about to snap itself back off, and until now
      // that was the only evidence the user got: a button that flicked on and
      // returned, with the reason left in a console nobody in the field has
      // open. The catch here also keeps the failure away from the global
      // unhandledrejection toast, so nothing else was ever going to report it.
      // Geolocation is the exception: it words its own denial (see
      // `reportsOwnLoadErrors`), and a second toast would just talk over it.
      if (reportFailure && !overlay.reportsOwnLoadErrors) {
        errorToast.show(
          `Couldn't load ${overlay.label}. Turn it on again to retry.`
        );
      }
      overlay.object.visible = false;
      return false;
    }
  }
  overlay.object.visible = on;
  return true;
}

/**
 * Coastlines follow the picture unless the reader has chosen. On for a
 * science layer, off for the true-colour photo. A story holds them itself.
 */
function syncAtlasBorders(): void {
  if (atlasStory) return;
  const want = atlasBordersWanted(atlasUser, atlasPhoto);
  if (overlayState.has("borders") === want) return;
  const overlay = overlays.find((item) => item.id === "borders");
  if (!overlay) return;
  if (want) overlayState.add("borders");
  else overlayState.delete("borders");
  toolbar?.setPressed("borders", want);
  legend?.setOverlayKey("borders", want);
  void toggleOverlay(overlay, want);
  saveSession();
}

// Hoisted out of the `if` below so the session restore that follows can correct
// the bar it built: a restored overlay whose load fails has to un-press its own
// button, and the restore loop runs after this block.
let toolbar: Toolbar | null = null;
/** Stops a welcome story's flight and playback. The stories block fills this in. */
let stopStoryMotion: () => void = () => undefined;
/** Assigned once the stories block is up; view cards call it by id. */
let playStory: (id: string) => void = () => undefined;

function dismissTimeHint(): void {
  const hint = document.getElementById("time-hint");
  if (hint) hint.hidden = true;
  document
    .querySelector(".timeline__track")
    ?.removeAttribute("aria-describedby");
  try {
    localStorage.setItem(TIME_HINT_KEY, "done");
  } catch {
    /* private mode: the hint returns next visit */
  }
}

/** Stays up until the visitor moves the timeline themselves. */
function showTimeHint(): void {
  try {
    if (localStorage.getItem(TIME_HINT_KEY) === "done") return;
  } catch {
    return;
  }
  const hint = document.getElementById("time-hint");
  if (!hint) return;
  hint.hidden = false;
  document
    .querySelector(".timeline__track")
    ?.setAttribute("aria-describedby", "time-hint");
}

/** Drop the inline phone placement so a later story card uses the stylesheet. */
function clearWelcomePlacement(): void {
  const stories = document.querySelector<HTMLElement>("#stories");
  if (!stories) return;
  stories.style.top = "";
  stories.style.bottom = "";
  stories.style.left = "";
  stories.style.width = "";
  stories.style.overflow = "";
  stories.style.maxHeight = "";
  const intro = stories.querySelector<HTMLElement>("#intro");
  if (intro) {
    intro.style.height = "";
    intro.style.maxHeight = "";
    intro.style.minHeight = "";
  }
  const examples = stories.querySelector<HTMLElement>(".intro__examples");
  if (examples) {
    examples.style.flex = "";
    examples.style.minHeight = "";
    examples.style.overflowY = "";
  }
}

/**
 * On a phone the welcome sits just above the dock, in the thumb zone, and
 * leaves the middle of the globe clear. A wide window keeps the corner the
 * stylesheet already chose.
 */
function placeWelcome(): void {
  const stories = document.querySelector<HTMLElement>("#stories");
  if (!stories) return;
  const phone = window.matchMedia(
    "(max-width: 540px), (max-height: 460px)"
  ).matches;
  if (!phone) {
    clearWelcomePlacement();
    return;
  }
  const dock = document.querySelector(".overlay--bottom");
  if (!dock) return;
  const hint = document.getElementById("time-hint");
  const hintH = hint && !hint.hidden ? hint.offsetHeight + 8 : 0;
  const top = dock.getBoundingClientRect().top;
  stories.style.overflow = "";
  stories.style.maxHeight = "";
  const intro = stories.querySelector<HTMLElement>("#intro");
  const examples = stories.querySelector<HTMLElement>(".intro__examples");
  if (intro) {
    intro.style.height = "";
    intro.style.maxHeight = "";
    intro.style.minHeight = "";
  }
  if (examples) {
    examples.style.flex = "";
    examples.style.minHeight = "";
    examples.style.overflowY = "";
  }
  stories.style.top = "auto";
  stories.style.left = "0.75rem";
  stories.style.width = "calc(100vw - 1.5rem)";
  stories.style.bottom = `${Math.round(window.innerHeight - top + hintH + 10)}px`;
  // A stacked card is taller than the band above the dock on a short phone.
  // Anchored only at the bottom, it used to grow off the top: Stop sat above
  // the screen (so it could not be pressed) and the card covered the actions.
  // There is no band tall enough for the card and the dock together, so keep
  // the actions clear and let the card overlap the dock. The examples scroll
  // if a very short window still caps the card.
  const actions = document.querySelector("#actions");
  const floor = Math.round((actions?.getBoundingClientRect().bottom ?? 0) + 12);
  if (stories.getBoundingClientRect().top >= floor) return;
  stories.style.top = `${floor}px`;
  stories.style.bottom = "auto";
  stories.style.maxHeight = `calc(100vh - ${floor + 12}px)`;
  stories.style.overflow = "auto";
}

function dismissIntro(options?: { flattenPhone?: boolean }): void {
  stopStoryMotion();
  timeSlider?.pause();
  markStoriesWelcomed();
  clearWelcomePlacement();
  document.getElementById("app")?.classList.remove("is-welcome");
  const intro = document.querySelector<HTMLElement>("#intro");
  if (!intro) return;
  // Skip sits in the middle of the tab order. Hiding it while it holds focus
  // leaves the next Tab inside the panel, so the globe and Compare are never
  // reached. A throwaway stop at the start of the document, focused and
  // removed, puts the next Tab back on the globe.
  const active = document.activeElement;
  if (active instanceof HTMLElement && intro.contains(active)) {
    const tmp = document.createElement("span");
    tmp.tabIndex = 0;
    tmp.setAttribute("aria-hidden", "true");
    tmp.style.cssText =
      "position:fixed;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)";
    document.body.prepend(tmp);
    tmp.focus();
    tmp.remove();
  }
  const flattenPhone = options?.flattenPhone === true;
  // Stop on an upright phone opens the same dock a later visit gets: the
  // colour scale and the plain source name. Do this before the card hides,
  // so the slider hint sees the open dock and steps aside.
  if (
    flattenPhone &&
    phoneDockShowsScale({
      width: window.innerWidth,
      height: window.innerHeight,
      welcome: false,
    })
  ) {
    collapseHudPanel?.(false);
  }
  intro.hidden = true;
  requestAnimationFrame(() => fitMobileGlobeInChrome(flattenPhone));
  syncNearHere();
}

function applyView(
  card: ViewCard,
  extras?: { compare?: boolean; share?: boolean; clip?: boolean }
): void {
  dismissIntro();
  if (card.layer && currentLayer !== card.layer) switchLayer(card.layer);
  for (const id of card.overlays ?? []) toolbar?.press(id, true);
  if (extras?.compare) {
    const button = document.querySelector<HTMLButtonElement>(".compare-button");
    if (button?.getAttribute("aria-pressed") !== "true") button?.click();
  }
  if (extras?.share) {
    document.querySelector<HTMLButtonElement>(".share-button")?.click();
  }
  if (extras?.clip) {
    document.querySelector<HTMLElement>("#clip-link")?.click();
  }
}

/** Name the day on the timeline while Today's Earth is on, and put the month slider back when it is off. */
function syncTodayTimeline(): void {
  controlsEl?.classList.toggle("is-today-earth", todayEarthOn);
  if (!todayEarthOn) {
    layerSelector?.setStandIn(null);
    timeSlider?.setHeld(false);
    setStatus("");
    updateProvenance();
    return;
  }
  layerSelector?.setStandIn(photoBase ? "Satellite photo" : "Today's Earth");
  const date = todayEarthHeard ? todayEarthDay || "No photo" : "Loading";
  timeSlider?.setHeld(true, date);
  setStatus("");
  updateProvenance();
}

function onOverlayToggle(
  overlay: MapOverlay,
  on: boolean,
  trusted = false
): void {
  // A real press remembers the coastline choice. A story's press does not,
  // so closing the story can put the picture's own choice back.
  if (overlay.id === "borders" && trusted) {
    atlasUser = on ? "on" : "off";
  }
  // Ephemeral overlays (geolocation) are never persisted: a returning
  // visitor shouldn't be silently re-prompted for their location.
  if (!overlay.ephemeral) {
    if (on) overlayState.add(overlay.id);
    else overlayState.delete(overlay.id);
    saveSession();
  }
  if (overlay.id === "today-earth") {
    todayEarthOn = overlayState.has("today-earth");
    syncTodayTimeline();
    atlasPhoto = atlasPhotoView({
      todayEarth: todayEarthOn,
      dataCover: terrainGlobe?.dataCover ?? 1,
      wasPhoto: atlasPhoto,
    });
    syncAtlasBorders();
  }
  legend?.setOverlayKey(overlay.id, on);

  // An enable that has to fetch: or ask the browser where we are: used to
  // look exactly like a settled one for the whole wait. Mark it busy, but
  // only once the wait is long enough to be worth reporting, so an
  // already-cached overlay never flashes a spinner on its way to instant.
  let pendingTimer: ReturnType<typeof setTimeout> | undefined;
  // Whether we actually told the user to wait, as opposed to merely
  // scheduling to. Only a wait that was announced needs an ending.
  let saidWaiting = false;
  if (on && overlay.ensureLoaded) {
    pendingTimer = setTimeout(() => {
      saidWaiting = true;
      toolbar?.setPending(overlay.id, true);
    }, PENDING_INDICATOR_DELAY_MS);
  }

  void toggleOverlay(overlay, on, true).then((ok) => {
    if (pendingTimer !== undefined) clearTimeout(pendingTimer);
    toolbar?.setPending(overlay.id, false);
    if (on && !ok) {
      // The enable didn't take (permission denied, load error): snap the
      // button back and drop the (already-toasted) key.
      toolbar?.setPressed(overlay.id, false);
      legend?.setOverlayKey(overlay.id, false);
      return;
    }
    // The press flipped `aria-pressed` immediately, which is right for the
    // control but claims the overlay is drawn before its data exists: on
    // a slow feed, seconds before. `aria-busy` then said "waiting", and
    // its removal said nothing at all: the arrival of the markers is a
    // change on the globe, and the globe is not something a screen reader
    // can read. Only failure had a voice (the toast), so the one outcome a
    // user could hear was the bad one. Say when it worked, on exactly the
    // enables that admitted to waiting: announcing the instant, cached
    // ones would be chatter over a state `aria-pressed` already carried.
    if (saidWaiting) announcer.announce(`${overlay.label} shown`);
  });
}

function restoreOverlay(overlay: MapOverlay): void {
  if (!overlayState.has(overlay.id)) return;
  if (overlay.id === "today-earth") {
    todayEarthOn = true;
    syncTodayTimeline();
  }
  legend?.setOverlayKey(overlay.id, true);
  void toggleOverlay(overlay, true).then((ok) => {
    if (ok) return;
    // The restore didn't take. Until now this branch was discarded, so the
    // failure showed up only as an absence: the button the toolbar built
    // from the stored session stayed pressed and the legend kept the key
    // that was set optimistically one line above: on the earthquakes feed,
    // a two-channel key naming depth bands and magnitude sizes for markers
    // that are not on the globe. A press that fails already snaps itself
    // back (see the toggle handler above); a restore has exactly the same
    // obligation, and more reason to meet it, because the user did not make
    // the gesture and so has nothing to explain what they are looking at.
    // The stored session is deliberately left alone: the id stays in
    // `overlayState`, so a feed that was merely unreachable this once comes
    // back on the next boot rather than being silently forgotten. That also
    // makes the button an honest retry: pressing it re-runs the load.
    toolbar?.setPressed(overlay.id, false);
    legend?.setOverlayKey(overlay.id, false);
  });
}

if (toolbarEl) {
  toolbar = new Toolbar(
    toolbarEl,
    overlays,
    onOverlayToggle,
    (overlay) => overlayState.has(overlay.id),
    {
      onView: (card) => applyView(card),
      onThenNow: (card) => applyView(card, { compare: true }),
      onShare: (card) => applyView(card, { share: true }),
      onClip: (card) => applyView(card, { clip: true }),
      onStory: (id) => playStory(id),
    }
  );
  toolbar.setActiveLayer(currentLayer);
}
document.addEventListener("roamingeye-today-earth", (event) => {
  const detail = (event as CustomEvent<{ day?: string }>).detail;
  todayEarthHeard = true;
  todayEarthDay = detail?.day ?? "";
  if (todayEarthOn) syncTodayTimeline();
});

for (const overlay of overlays) restoreOverlay(overlay);

// --- Controls (rotate + zoom) -----------------------------------------------
const controls = new OrbitControls(camera, renderer.domElement);
// No damping: the drag tracks the pointer 1:1. Damping made the ground trail
// the cursor by ~200 ms and gave a flick no more travel than a slow drag; the
// spin after release now comes from GlobeMomentum (wired below the flyer).
controls.enableDamping = false;
controls.enablePan = false; // keep the globe centred
// rotateSpeed is re-derived from the camera altitude every frame (see the
// render loop): constant speed flings the camera when zoomed to the surface.
controls.rotateSpeed = rotateSpeedForDistance(camera.position.length());
// Zoom is altitude above the local ellipsoid, not OrbitControls' radius zoom.
// A radius zoom runs out of travel a few hundred kilometres up.
controls.enableZoom = false;
// The absolute floor is the polar street-level distance. The real floor
// depends on latitude and the terrain under the camera, and is applied after
// every controls update. A spherical minDistance cannot be both 250 m over
// Houston and outside the equatorial bulge.
controls.minDistance = minimumCameraDistance(90) * 0.999;
controls.maxDistance = MAX_CAMERA_DISTANCE;

/** Furthest geocentric distance for this layout. Desktop stays on the orbital cap. */
function zoomOutLimit(): number {
  return controls.maxDistance;
}

/** Inside the atmosphere shell the fresnel fills the screen. Hide it there. */
const ATMOSPHERE_HIDE_AT = 1.17;

function localCameraFloor(lat: number, lon: number): number {
  return terrainGlobe?.minimumDistance(lat, lon) ?? minimumCameraDistance(lat);
}

/**
 * Where a wheel zoom is gliding to. Null once the camera has arrived.
 * Wheel ticks stack onto this destination, so a spin is one continuous
 * move instead of a jump, a wait for tiles, and another jump.
 */
let zoomTarget: number | null = null;

/** Multiply altitude above the ellipsoid. `factor` < 1 zooms in. */
function applyAltitudeZoom(factor: number): void {
  // A tilted eye is not the orbit. Zoom the nadir distance, then pitch again.
  restoreNadirCamera();
  const { lat, lon } = vector3ToLatLng(camera.position);
  const next = altitudeZoomDistance(
    camera.position.length(),
    ellipsoidRadiusUnits(lat),
    factor,
    { min: localCameraFloor(lat, lon), max: zoomOutLimit() }
  );
  camera.position.normalize().multiplyScalar(next);
  camera.lookAt(0, 0, 0);
  controls.update();
  enforceCameraLimits();
}

/** Aim the glide at a new altitude. Reduced motion lands there immediately. */
function queueAltitudeZoom(factor: number): void {
  restoreNadirCamera();
  const { lat, lon } = vector3ToLatLng(camera.position);
  const surface = ellipsoidRadiusUnits(lat);
  const limits = {
    min: localCameraFloor(lat, lon),
    max: zoomOutLimit(),
  };
  const base = zoomTarget ?? camera.position.length();
  const next = altitudeZoomDistance(base, surface, factor, limits);
  if (reduceMotion) {
    zoomTarget = null;
    camera.position.normalize().multiplyScalar(next);
    camera.lookAt(0, 0, 0);
    controls.update();
    enforceCameraLimits();
    return;
  }
  zoomTarget = next;
}

/** Coast toward {@link zoomTarget}. The render loop calls this every frame. */
function tickAltitudeZoom(delta: number): void {
  if (zoomTarget == null) return;
  const { lat, lon } = vector3ToLatLng(camera.position);
  const surface = ellipsoidRadiusUnits(lat);
  const floor = localCameraFloor(lat, lon);
  zoomTarget = Math.min(zoomOutLimit(), Math.max(floor, zoomTarget));
  const step = easedAltitudeDistance(
    camera.position.length(),
    zoomTarget,
    surface,
    delta
  );
  camera.position.normalize().multiplyScalar(step.distance);
  camera.lookAt(0, 0, 0);
  if (step.settled) zoomTarget = null;
}

function poseIsTilted(): boolean {
  return gazePitch >= 0.05 || Math.abs(gazeHeading) >= 0.05;
}

/** Ground point in the middle of the view. While pitched, that is the orbit target. */
function aimLatLon(): { lat: number; lon: number } {
  if (poseIsTilted()) return { lat: nadirLat, lon: nadirLon };
  return vector3ToLatLng(camera.position);
}

/**
 * Radius of the surface under the cursor. Shared by hover, click, Near here,
 * region drawing, and the center readout.
 */
function currentGroundRadius(): number {
  const aim = aimLatLon();
  const surface = groundSurfaceForView({
    cameraDistance: camera.position.length(),
    latDeg: geodeticLatitude(aim.lat),
    terrainDrawn,
    comparing: compareShowing,
  });
  return groundPickRadius(surface, aim.lat);
}

const viewRaycaster = new Raycaster();
const viewNdc = new Vector2();

/** The drawn ground under a screen point, in normalized device coordinates. */
function pickViewGround(ndcX: number, ndcY: number) {
  viewNdc.set(ndcX, ndcY);
  viewRaycaster.setFromCamera(viewNdc, camera);
  return pickGround(
    viewRaycaster.ray.origin,
    viewRaycaster.ray.direction,
    currentGroundRadius()
  );
}

/** Put the nadir camera back so OrbitControls can orbit the ground point. */
function restoreNadirCamera(): void {
  // A tilted frame points camera.up at the local sky. Looking at the origin
  // with that up is parallel to the view, so the nadir pose starts from world up.
  camera.up.set(0, 1, 0);
  if (!poseIsTilted()) return;
  camera.position.copy(latLngToVector3(nadirLat, nadirLon, nadirDistance));
  camera.lookAt(0, 0, 0);
}

let nadirLat = 0;
let nadirLon = 0;
let nadirDistance = camera.position.length();
{
  if (initialView.camera) {
    const { lat, lon, alt } = initialView.camera;
    nadirLat = lat;
    nadirLon = lon;
    // `alt` is geocentric distance minus 1, the same value the hash stores.
    // Adding it to the ellipsoid radius puts the eye inside the ground.
    nadirDistance = EARTH_RADIUS + alt;
  } else {
    const boot = vector3ToLatLng(camera.position);
    nadirLat = boot.lat;
    nadirLon = boot.lon;
  }
}

function rememberNadir(): void {
  nadirDistance = camera.position.length();
  // While pitched, lat/lon are the look-at on the ground (share hash), not the
  // camera subpoint: updating from position pulls OSM tiles to the wrong city.
  if (!poseIsTilted()) {
    const ll = vector3ToLatLng(camera.position);
    nadirLat = ll.lat;
    nadirLon = ll.lon;
  }
}

/**
 * A flight writes the nadir point, then the gaze tilts off it. Read that
 * point before the tilt is applied, or a moving shot would tilt in place.
 */
function adoptFlyerNadir(): void {
  const ll = vector3ToLatLng(camera.position);
  nadirLat = ll.lat;
  nadirLon = ll.lon;
  nadirDistance = camera.position.length();
}

function applyGaze(): void {
  const surface = ellipsoidRadiusUnits(nadirLat);
  let distance = nadirDistance;
  if (poseIsTilted()) {
    const pose = {
      lat: nadirLat,
      lon: nadirLon,
      distance,
      pitch: gazePitch,
      heading: gazeHeading,
    };
    const eye = eyeLatLon(pose, surface);
    const floor = localCameraFloor(eye.lat, eye.lon);
    distance = Math.min(
      zoomOutLimit(),
      rangeToClearGround(pose, surface, floor)
    );
    nadirDistance = distance;
  }
  applyPose(
    camera,
    {
      lat: nadirLat,
      lon: nadirLon,
      distance,
      pitch: gazePitch,
      heading: gazeHeading,
    },
    surface
  );
  window.__VIEW_PITCH__ = gazePitch;
  window.__VIEW_HDG__ = gazeHeading;
  if (poseIsTilted()) {
    // The frame loop calls this while a story is pitched. Folding here would
    // shut the phone dock on the next paint, including a dock the reader just
    // opened. A tilt gesture folds once, in commitTilt.
    ensureTiltHazeLoaded();
    syncTiltHaze?.(gazePitch);
  } else {
    syncTiltHaze?.(0);
  }
}

/** Css pixels of the visible viewport. Matches the canvas buffer aspect. */
function viewCssSize(): { width: number; height: number } {
  const viewport = window.visualViewport;
  return {
    width: viewport?.width ?? window.innerWidth,
    height: viewport?.height ?? window.innerHeight,
  };
}

function syncRendererSize(): void {
  const { width, height } = viewCssSize();
  renderer.setSize(width, height);
  if (!camera.view?.enabled) {
    camera.aspect = width / Math.max(height, 1);
    camera.updateProjectionMatrix();
  }
}

/**
 * Top and bottom chrome bounding the globe (css px).
 * On a phone the band is the header down to the timeline sheet. While a
 * story strip is up, the band stops at that strip so the subject sits in
 * the open middle. A window wider than the phone sheet, up to 600px,
 * uses this band only while that strip is on screen.
 */
function mobileGlobeChromeBand(): { top: number; bottom: number } | null {
  const card = document.querySelector<HTMLElement>(
    ".stories__card.is-strip:not([hidden])"
  );
  const phone = window.matchMedia("(max-width: 540px)").matches;
  if (!phone && !card) return null;
  const header = document.querySelector<HTMLElement>(".overlay--top");
  const dock = document.querySelector<HTMLElement>(".overlay--bottom");
  const search = document.querySelector<HTMLElement>(".search");
  if (!header || !dock) return null;
  const top = Math.max(
    header.getBoundingClientRect().bottom,
    search?.getBoundingClientRect().bottom ?? 0
  );
  const dockTop = dock.getBoundingClientRect().top;
  const bottom = card
    ? storyStripBandBottom(
        dockTop,
        card.getBoundingClientRect().top,
        card.classList.contains("is-open"),
        Number(card.dataset.stripHeight)
      )
    : dockTop;
  if (!(bottom > top + 32)) return { top, bottom: dockTop };
  return { top, bottom };
}

/** NDC pan applied at draw time. 0 keeps the globe in the middle. */
let phoneGlobeShift = 0;

/**
 * Slide the round globe into the chrome band without cropping the frustum.
 * A shorter view offset maps a squashed vertical field onto the full canvas
 * and the limb becomes an oval. The pan only moves the circle.
 */
function syncMobileViewOffset(): void {
  const { width, height } = viewCssSize();
  const band = mobileGlobeChromeBand();
  camera.clearViewOffset();
  camera.aspect = width / Math.max(height, 1);
  camera.updateProjectionMatrix();
  if (!band) {
    phoneGlobeShift = 0;
    controls.maxDistance = MAX_CAMERA_DISTANCE;
    return;
  }
  const aimY = (band.top + band.bottom) / 2;
  phoneGlobeShift = phoneGlobeVerticalPan(height, aimY);
  liftPhoneGlobeClearOfOrbit(band, width, height);
}

/**
 * Center the whole-Earth phone globe in the chrome band, then raise it
 * only as far as the limb needs to clear N, 3D, and Orbit here. A city
 * photo is already inside 2.2 radii and is left where the flight put it.
 * The placement loads on the first phone fit. A dock or search resize
 * calls this again, because wrapping the credits moves the buttons up.
 */
function liftPhoneGlobeClearOfOrbit(
  band: { top: number; bottom: number },
  width: number,
  height: number
): void {
  if (!window.matchMedia("(max-width: 540px)").matches) return;
  if (poseIsTilted() || camera.position.length() < 2.2) return;
  const fov = camera.fov;
  const distance = camera.position.length();
  void import("./lib/phoneGlobePlace").then((m) => {
    if (poseIsTilted() || camera.position.length() < 2.2) return;
    phoneGlobeShift = phoneGlobeVerticalPan(
      height,
      m.phoneGlobePlaceAim(
        band.top,
        band.bottom,
        width / 2,
        fov,
        height,
        distance
      )
    );
  });
}

// The story card measures itself, then asks the globe to reframe.
window.addEventListener("roamingeye-story-chrome", () => {
  syncMobileViewOffset();
});

/** Slide applied while a story card covers part of the window. */
let shotPanX = 0;
let shotPanY = 0;
let shotFraming = false;
let shotFramer: ((pose: ShotFrameInput) => { x: number; y: number }) | null =
  null;
let shotFramerLoading = false;

/**
 * While a story is on screen, slide the picture so the place it is about
 * sits in the open gap. The module loads on the first story. Until it
 * arrives, the phone shift still applies.
 */
function syncShotFrame(): void {
  const card = document.querySelector(".stories__card:not([hidden])");
  if (!(card instanceof HTMLElement)) {
    shotPanX = 0;
    shotPanY = 0;
    shotFraming = false;
    return;
  }
  if (!shotFramer) {
    if (!shotFramerLoading) {
      shotFramerLoading = true;
      void import("./lib/shotFrame").then(
        (mod) => {
          shotFramer = mod.panForPose;
        },
        () => {
          shotFramerLoading = false;
        }
      );
    }
    return;
  }
  const { width, height } = viewCssSize();
  const pan = shotFramer({
    lat: nadirLat,
    lon: nadirLon,
    distance: nadirDistance,
    pitch: gazePitch,
    heading: gazeHeading,
    fovDeg: camera.fov,
    width,
    height,
    surface: ellipsoidRadiusUnits(nadirLat),
  });
  shotPanX = pan.x;
  shotPanY = pan.y;
  shotFraming = true;
}

function applyPhoneGlobeShift(): void {
  const y = (shotFraming ? 0 : phoneGlobeShift) + shotPanY;
  const x = shotFraming ? shotPanX : 0;
  if (y === 0 && x === 0) {
    // A resize off the phone, or a closed story, leaves the previous pan.
    const drift =
      camera.projectionMatrix.elements[8] !== 0 ||
      camera.projectionMatrix.elements[9] !== 0;
    if (drift && !camera.view?.enabled) camera.updateProjectionMatrix();
    return;
  }
  camera.updateProjectionMatrix();
  camera.projectionMatrix.elements[8] += x;
  camera.projectionMatrix.elements[9] += y;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}

/**
 * Frame the whole globe between the header and the bottom dock on phones.
 * `flattenSkip` drops the welcome story's leftover tilt first. A wide window
 * never has this band, so that tilt stays on a desktop.
 */
function fitMobileGlobeInChrome(flattenSkip = false): void {
  syncRendererSize();
  const band = mobileGlobeChromeBand();
  if (!band) return;
  syncMobileViewOffset();
  if (flattenSkip) {
    gazePitch = 0;
    gazeHeading = 0;
    // The welcome story paints the 3D button while it is tilted. Pitch is
    // cleared on the next frame, after that paint, so the button would stay
    // pressed on a flat globe.
    document
      .querySelector(".tilt-dock__3d")
      ?.setAttribute("aria-pressed", "false");
  }
  // Phone boot frames the whole globe. A shared link or a pitched city
  // view is already aimed; pulling it back out would land on the ocean.
  if (poseIsTilted() || camera.position.length() < 2.2) return;
  const { width, height } = viewCssSize();
  const marginPx = 16;
  const boxW = Math.max(32, width - marginPx * 2);
  const boxH = Math.max(32, band.bottom - band.top - marginPx * 2);
  let distance = phoneGlobeFitDistance(camera.fov, width, height, boxW, boxH);
  const floor = minimumCameraDistance(0, 0);
  distance = Math.max(floor, distance);
  controls.maxDistance = Math.max(MAX_CAMERA_DISTANCE, distance);
  nadirLat = 0;
  nadirLon = 0;
  nadirDistance = distance;
  gazePitch = 0;
  gazeHeading = 0;
  applyGaze();
  controls.target.set(0, 0, 0);
  controls.update();
  syncMobileViewOffset();
}

/** Keep the camera above the ground under it, and fit the depth planes to that. */
function enforceCameraLimits(): void {
  rememberNadir();
  const floor = localCameraFloor(nadirLat, nadirLon);
  const next = Math.min(zoomOutLimit(), Math.max(floor, nadirDistance));
  if (Math.abs(next - nadirDistance) > 1e-8) {
    nadirDistance = next;
    camera.position.copy(latLngToVector3(nadirLat, nadirLon, nadirDistance));
    camera.lookAt(0, 0, 0);
  }
  applyGaze();
  const planes = clipPlanes(
    camera.position.length(),
    ellipsoidRadiusUnits(nadirLat)
  );
  if (camera.near !== planes.near || camera.far !== planes.far) {
    camera.near = planes.near;
    camera.far = planes.far;
    camera.updateProjectionMatrix();
  }
}

// --- Keyboard aim readout -----------------------------------------------------
// A pointer aims with a cursor, and the hover readout follows it. The keyboard
// has no cursor: it turns the globe under a fixed aim at the middle of the
// view, which is the point Enter charts. That point was neither drawn nor
// named, so arrowing the globe reported nothing at all: the only way to learn
// where you had arrived was to press Enter and read the probe that opened, and
// a screen-reader user got silence either way. The reticle marks the point, the
// same readout the cursor gets names it, and the live region says it out loud
// once the turning stops.
let aimSpeechTimer: ReturnType<typeof setTimeout> | undefined;

const syncKeyboardAim = (moved: boolean): void => {
  // `:focus-visible`, not `:focus`: clicking the globe focuses it too, and a
  // user who is already pointing does not need a second aim on screen.
  if (!inspector || !canvas.matches(":focus-visible")) {
    clearTimeout(aimSpeechTimer);
    inspector?.clearAim();
    reticleEl?.classList.remove("is-visible");
    tooltipEl?.classList.remove("is-aimed");
    return;
  }
  inspector.aimAt(aimLatLon());
  reticleEl?.classList.add("is-visible");
  tooltipEl?.classList.add("is-aimed");
  if (!moved) return;
  // Announce where the globe came to rest, not every step of getting there: a
  // held arrow key, or a globe coasting after a flick, would otherwise narrate
  // dozens of points the user was only passing over.
  clearTimeout(aimSpeechTimer);
  aimSpeechTimer = setTimeout(() => {
    if (!inspector || !canvas.matches(":focus-visible")) return;
    // `nameAim`, not `describe`: a screen-reader user arrowing a volcano into
    // the middle of the view must hear that it is a volcano, not its latitude.
    announcer.announce(inspector.nameAim(aimLatLon()));
  }, 700);
};

canvas.addEventListener("focus", () => syncKeyboardAim(false));
canvas.addEventListener("blur", () => syncKeyboardAim(false));
// The arrow keys are not the only thing that moves the camera: a fly-to from
// search, or a drag begun while the canvas still holds keyboard focus, would
// otherwise leave the readout naming a point that has left the middle of view.
controls.addEventListener("change", () => syncKeyboardAim(true));

// --- Keyboard globe navigation ------------------------------------------------
// The canvas has declared `role="application"` since the first commit, which
// tells a screen reader to stop intercepting keys and hand them to the app :
// a promise that only makes sense if the app answers them. It answered none:
// there was no key handler on the canvas at all, and no tabindex, so the globe
// was the one control in the app a keyboard could not reach. Arrow keys turn
// it, +/- zoom, and (below, with the probe) Enter charts the point in view.
// OrbitControls' own key bindings are not an option: they pan a target this
// app pins to the globe's centre, and `enablePan` is off for that reason.
canvas.addEventListener("keydown", (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return; // leave browser chords alone
  // A search flight disables the controls, but an arrow key takes the camera
  // back mid-flight (below), just as a press does. The region drawer disables
  // them too, but only so a *drag* sweeps a box instead of rotating; the arrows
  // are still the way its keyboard corners are aimed, so they keep working
  // while it is armed.
  if (!controls.enabled && !flyer.isFlying && !regionDrawer?.active) return;
  restoreNadirCamera();
  const subpoint = vector3ToLatLng(camera.position);
  const next = stepGlobeView(
    { ...subpoint, distance: camera.position.length() },
    e.key,
    {
      min: localCameraFloor(subpoint.lat, subpoint.lon),
      max: zoomOutLimit(),
    }
  );
  if (!next) return;
  e.preventDefault(); // arrows would otherwise scroll the page
  endFlight(); // step from wherever the flight or coast had got to
  momentum.stop();
  zoomTarget = null; // a key zoom lands on its own step, not a leftover glide
  camera.position
    .copy(latLngToVector3(next.lat, next.lon, 1))
    .multiplyScalar(next.distance);
  camera.lookAt(0, 0, 0);
  controls.update(); // adopt the new position and fire `change` → hash sync
  enforceCameraLimits();
  // With a corner already down, the box rubber-bands to the new subpoint :
  // the keyboard's version of dragging with the button held.
  regionDrawer?.stretchTo({
    lat: geodeticLatitude(next.lat),
    lon: next.lon,
  });
  // Draw mode holds the controls disabled, so `update()` above may not raise a
  // `change`; re-aim here so the readout tracks the keys either way.
  syncKeyboardAim(true);
});

// --- Shareable view state (URL hash) ------------------------------------------
// The hash always reflects the current view, so the address bar is a citable,
// reproducible link at any moment. Writes are debounced and use replaceState
// to avoid spamming session history while dragging.
// An open probe's location, mirrored into the shareable hash: a link then
// reproduces the analysis, not just the view. Maintained by the probe section.
let probeShare: ProbeShare | undefined;
// The searched place, mirrored into the hash. Set when a search lands and
// when a shared link restores one; cleared when a different analysis replaces
// the place chart. `placeGeneration` drops a lookup that resolves after the
// reader has already moved on.
let sharedPlace: SharedPlace | undefined = initialView.place;
let sharedQuery: string | undefined = initialView.query;
let placeGeneration = 0;

function adoptSearchResult(result: GeoResult, fromUser: boolean): void {
  const place = sharedPlaceFrom(result);
  if (!place) return;
  if (fromUser) placeGeneration += 1;
  sharedPlace = place;
  // A restore already carries the sender's query. Only a new search replaces it.
  if (fromUser || sharedQuery === undefined) sharedQuery = place.name;
}

function clearSharedSearch(): void {
  placeGeneration += 1;
  sharedPlace = undefined;
  sharedQuery = undefined;
}

function resultFromSharedPlace(
  place: SharedPlace,
  geometry: GeoGeometry | null
): GeoResult {
  return {
    name: place.name,
    displayName: place.name,
    lat: place.lat,
    lon: place.lon,
    type: "",
    category: "",
    boundingBox: place.bbox ?? null,
    geometry,
    osm: place.osm,
  };
}

function currentViewState() {
  const subpoint = poseIsTilted()
    ? { lat: nadirLat, lon: nadirLon }
    : vector3ToLatLng(camera.position);
  const alt = poseIsTilted()
    ? nadirDistance - EARTH_RADIUS
    : camera.position.length() - EARTH_RADIUS;
  return {
    story: storyCard?.activeId,
    layer: currentLayer,
    month: months[currentIndex],
    camera: {
      lat: subpoint.lat,
      lon: subpoint.lon,
      alt,
      ...(gazePitch >= 0.05 ? { pitch: gazePitch } : {}),
      ...(Math.abs(gazeHeading) >= 0.05 ? { hdg: gazeHeading } : {}),
    },
    probe: probeShare,
    pin: compare.active ? compare.pinned : undefined,
    place: sharedPlace,
    query: sharedQuery,
    look: currentLook === "natural" ? undefined : currentLook,
    cine: cinematicOn ? true : undefined,
  };
}

let hashTimer: ReturnType<typeof setTimeout> | undefined;
/** While the sources page is open, the globe must not overwrite `#sources`. */
let holdViewHash = sourceSlugFromHash(location.hash) !== undefined;
function scheduleHashSync(): void {
  if (holdViewHash) return;
  clearTimeout(hashTimer);
  hashTimer = setTimeout(() => {
    history.replaceState(null, "", `#${encodeViewState(currentViewState())}`);
    saveSession();
  }, 400);
}

/** Aim at the station. A tilted frame would keep the old point and zoom in. */
function adoptFollowGround(
  ground: { lat: number; lon: number; distance: number } | null
): void {
  if (!ground) return;
  zoomTarget = null;
  nadirLat = ground.lat;
  nadirLon = ground.lon;
  nadirDistance = ground.distance;
  camera.position.copy(
    latLngToVector3(ground.lat, ground.lon, ground.distance)
  );
  camera.lookAt(0, 0, 0);
}

/** The shareable deep link for the current view: the reproduction URL that
 * goes on the clipboard and into every CSV export's provenance header. */
function currentShareUrl(): string {
  return `${location.origin}${location.pathname}#${encodeViewState(currentViewState())}`;
}

const shareEl = document.querySelector<HTMLElement>("#share");
if (shareEl) {
  new ShareButton(
    shareEl,
    currentShareUrl,
    (message) => announcer.announce(message),
    () => record("share")
  );
}

// --- Search + fly-to --------------------------------------------------------
// Vestibular safety: users who set prefers-reduced-motion get an instant
// reposition instead of an animated flight, and no coast after a drag (CSS
// already respects it).
const reduceMotion = window.matchMedia(
  "(prefers-reduced-motion: reduce)"
).matches;
const flyer = new CameraFlyer(camera, controls, reduceMotion);
controls.addEventListener("change", scheduleHashSync);
controls.addEventListener("end", () => syncNearHere());

// Satellites stay out of the entry chunk. The chunk loads when a link asks
// to track one, when search asks, or the first time the map menu is touched.
let liveFrame: (() => void) | undefined;
let liveBoot:
  | Promise<{
      followNorad(noradId: number): Promise<{
        now(): { lat: number; lon: number; at: number } | null;
      } | null>;
    }>
  | undefined;
const ensureLiveSatellites = () =>
  (liveBoot ??= import("./live/satellites/boot").then(
    ({ bootLiveSatellites }) =>
      bootLiveSatellites(
        scene,
        canvas,
        camera,
        controls,
        overlays,
        toolbarEl,
        onOverlayToggle,
        (overlay) => overlayState.has(overlay.id),
        restoreOverlay,
        reduceMotion,
        (hook) => {
          liveFrame = hook;
        },
        adoptFollowGround
      )
  ));
if (location.hash.includes("track=")) void ensureLiveSatellites();
toolbarEl?.addEventListener(
  "pointerdown",
  () => {
    void ensureLiveSatellites();
  },
  { capture: true, once: true }
);

// A flight used to hold the controls off for its full 1.4 s, so a press on the
// globe mid-flight did nothing and the user waited out an animation they had
// already changed their mind about. A press or wheel on the globe now takes
// the camera back from wherever the flight has got to, and the gesture carries
// on. This listens in the capture phase on `window` so it runs before
// OrbitControls' own canvas listeners, which would otherwise drop the event
// while the controls are still disabled.
const takeBackCamera = (e: Event): void => {
  if (e.target === canvas) endFlight();
};
// An armed region drawer owns the drag, so a flight that ends (landing or
// taken back) must leave the controls off rather than hand the drag back to
// OrbitControls and have it rotate the globe under the box being drawn.
function endFlight(): void {
  // A press takes a flight back. Flattening a settled tilt here would leave
  // the straight-down camera in place for the rest of the gesture, so the
  // click that follows would raycast the wrong pose.
  if (!flyer.isFlying) return;
  if (poseIsTilted()) restoreNadirCamera();
  flyer.cancel();
  settleFlight();
  if (regionDrawer?.active) controls.enabled = false;
  else if (poseIsTilted()) enforceCameraLimits();
}

const flightSettled: Array<() => void> = [];

function settleFlight(): void {
  const waiters = flightSettled.splice(0);
  for (const waiter of waiters) waiter();
}

/** Resolves when the current flight lands, or immediately if the camera is still. */
function whenFlightDone(): Promise<void> {
  if (!flyer.isFlying) return Promise.resolve();
  return new Promise((resolve) => {
    let settled = false;
    const finish = (): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(finish, 4000);
    flightSettled.push(finish);
  });
}

/** Set when a command should circle the place its flight is heading for. */
let orbitWhenFlightLands = false;
/** True from the moment an orbit is asked for until the user stops it. */
let orbitArmed = false;
/** True while the orbit chunk is still loading, so a gap is not read as a stop. */
let orbitPending = false;
let orbitToken = 0;

/** The tilt dock lives in another chunk, so it hears circling through this. */
function setOrbitArmed(next: boolean): void {
  if (orbitArmed === next) return;
  orbitArmed = next;
  window.dispatchEvent(new Event("roamingeye-orbit"));
}

/**
 * Fly the ground point. Pitch and heading ride along instead of snapping flat.
 * A scene passes the shot's tilt, heading, easing, and what to do on arrival.
 */
function flyToView(
  lat: number,
  lon: number,
  distance: number,
  duration?: number,
  gaze?: FlightGaze,
  onDone?: () => void,
  easing?: FlightEasing
): void {
  const chainOrbit = orbitWhenFlightLands;
  orbitWhenFlightLands = false;
  restoreNadirCamera();
  flyer.armGaze(gazePitch, gazeHeading);
  flyer.flyTo(
    lat,
    lon,
    distance,
    duration,
    gaze ?? { pitch: gazePitch, heading: gazeHeading },
    () => {
      if (chainOrbit) beginOrbit();
      else onDone?.();
      // A command link waits on this landing. An orbit still counts as landed.
      settleFlight();
    },
    easing
  );
  if (!flyer.isFlying) {
    const landed = flyer.takeGaze();
    if (landed) {
      gazePitch = clampPitch(landed.pitch);
      gazeHeading = wrapHeading(landed.heading);
      adoptFlyerNadir();
    }
    enforceCameraLimits();
    flyer.takeDone()?.();
  }
}

function beginOrbit(): void {
  if (reduceMotion) {
    announcer.announce("The view stays still because reduced motion is on.");
    return;
  }
  const token = ++orbitToken;
  setOrbitArmed(true);
  orbitPending = true;
  void import("./scene/orbitHere")
    .then(({ startOrbit }) => {
      if (token !== orbitToken) return;
      startOrbit({
        flyer,
        pose: () => ({
          lat: nadirLat,
          lon: nadirLon,
          alt: nadirDistance,
          pitch: gazePitch,
          heading: gazeHeading,
        }),
        announce: (message) => announcer.announce(message),
      });
    })
    .catch((err: unknown) => {
      console.warn("RoamingEye: orbit failed to load", err);
      if (token !== orbitToken) return;
      setOrbitArmed(false);
      announcer.announce("Orbit couldn't start. Try again.");
    })
    .finally(() => {
      if (token === orbitToken) orbitPending = false;
    });
}

function cancelOrbit(announceStop: boolean): void {
  orbitToken += 1;
  setOrbitArmed(false);
  orbitPending = false;
  orbitWhenFlightLands = false;
  if (flyer.isFlying) endFlight();
  if (announceStop) announcer.announce("Stopped circling.");
}

function toggleOrbit(): void {
  if (orbitArmed) {
    cancelOrbit(true);
    return;
  }
  beginOrbit();
}

/** "orbit Everest": the flight that is about to start should circle on arrival. */
function armOrbitAfterFlight(): void {
  if (reduceMotion) {
    announcer.announce("The view stays still because reduced motion is on.");
    return;
  }
  orbitWhenFlightLands = true;
}
window.addEventListener("pointerdown", takeBackCamera, { capture: true });
window.addEventListener("wheel", takeBackCamera, {
  capture: true,
  passive: true,
});
// OrbitControls' own zoom is off: it multiplies distance to the centre, which
// barely moves the picture once the camera is near the surface. This listener
// multiplies altitude instead, including the ctrl+wheel a trackpad pinch sends.
canvas.addEventListener(
  "wheel",
  (e) => {
    e.preventDefault();
    if (!controls.enabled && !flyer.isFlying) return;
    endFlight();
    if (!controls.enabled) return;
    momentum.stop();
    queueAltitudeZoom(wheelAltitudeFactor(e.deltaY, e.deltaMode, e.ctrlKey));
  },
  { passive: false }
);

// Momentum after a drag (see GlobeMomentum). One pointer is a drag that can be
// thrown; a second finger makes it a pinch, which never throws. Moves and lifts
// are heard on `window`, because a release can land on the HUD over the canvas.
const momentum = new GlobeMomentum(camera, controls, canvas, !reduceMotion);
const globePointers = new Set<number>();
const pinchPoints = new Map<number, { x: number; y: number }>();
canvas.addEventListener("pointerdown", (e) => {
  globePointers.add(e.pointerId);
  pinchPoints.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (globePointers.size === 1) momentum.grab(e);
  else {
    momentum.stop();
    // Two fingers tilt, twist, or pinch. OrbitControls must not also spin.
    controls.enabled = false;
    twoFinger = twoFingerFrame();
  }
});
window.addEventListener("pointermove", (e) => {
  if (pinchPoints.has(e.pointerId)) {
    pinchPoints.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }
  if (globePointers.size >= 2 && pinchPoints.size >= 2) {
    const next = twoFingerFrame();
    if (next && twoFinger) {
      if (flyer.isFlying) endFlight();
      const dSpan = Math.abs(Math.log(next.span / Math.max(twoFinger.span, 1)));
      let dAng = next.angle - twoFinger.angle;
      if (dAng > Math.PI) dAng -= Math.PI * 2;
      if (dAng < -Math.PI) dAng += Math.PI * 2;
      const dY = next.midY - twoFinger.midY;
      zoomTarget = null;
      if (
        dSpan > 0.02 &&
        dSpan > Math.abs(dAng) &&
        dSpan > Math.abs(dY) / 400
      ) {
        applyAltitudeZoom(pinchAltitudeFactor(twoFinger.span, next.span));
      } else if (Math.abs(dAng) > 0.02) {
        gazeHeading = wrapHeading(gazeHeading + (dAng * 180) / Math.PI);
        commitTilt();
      } else if (Math.abs(dY) > 2) {
        gazePitch = clampPitch(gazePitch + dY * 0.22);
        commitTilt();
      }
    }
    twoFinger = next;
    return;
  }
  if (globePointers.size === 1 && globePointers.has(e.pointerId)) {
    momentum.move(e);
  }
});
window.addEventListener("pointerup", (e) => {
  pinchPoints.delete(e.pointerId);
  if (globePointers.delete(e.pointerId) && globePointers.size === 0) {
    momentum.release(e);
  }
  if (globePointers.size < 2 && !regionDrawer?.active && !tiltPointer) {
    controls.enabled = true;
  }
  twoFinger = twoFingerFrame();
});
window.addEventListener("pointercancel", (e) => {
  pinchPoints.delete(e.pointerId);
  if (globePointers.delete(e.pointerId)) momentum.stop();
  twoFinger = twoFingerFrame();
});

// Right-drag tilts. Ctrl-drag (or a two-finger twist, below) turns the
// heading. Left-drag stays the globe orbit OrbitControls already owns.
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
let tiltPointer: {
  id: number;
  x: number;
  y: number;
  mode: "pitch" | "heading";
} | null = null;

let syncTiltHaze: ((pitch: number) => void) | null = null;
let collapseHudPanel: ((collapsed: boolean) => void) | null = null;

/** Fold the phone dock once, when a gesture pitches the view. Not every frame. */
function maybeCollapseHudForTilt(): void {
  if (gazePitch < 5) return;
  if (!window.matchMedia("(max-width: 540px)").matches) return;
  if (controlsEl?.classList.contains("is-collapsed")) return;
  collapseHudPanel?.(true);
}

function ensureTiltHazeLoaded(): void {
  if (syncTiltHaze || gazePitch < 5) return;
  void import("./scene/tiltHazeBoot")
    .then(({ bootTiltHaze }) => {
      syncTiltHaze = bootTiltHaze(scene);
      syncTiltHaze(gazePitch);
    })
    .catch((err: unknown) => {
      console.warn("RoamingEye: tilt haze failed to load", err);
    });
}

function commitTilt(): void {
  restoreNadirCamera();
  enforceCameraLimits();
  maybeCollapseHudForTilt();
  ensureTiltHazeLoaded();
  syncTiltHaze?.(gazePitch);
  terrainGlobe?.resharpenTextures();
  scheduleHashSync();
}

canvas.addEventListener(
  "pointerdown",
  (e) => {
    const heading = e.button === 0 && (e.ctrlKey || e.metaKey);
    const pitch = e.button === 2;
    if (!heading && !pitch) return;
    if (!controls.enabled && !flyer.isFlying) return;
    e.preventDefault();
    e.stopPropagation();
    endFlight();
    momentum.stop();
    controls.enabled = false;
    tiltPointer = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      mode: pitch ? "pitch" : "heading",
    };
  },
  { capture: true }
);
window.addEventListener("pointermove", (e) => {
  if (!tiltPointer || e.pointerId !== tiltPointer.id) return;
  const dx = e.clientX - tiltPointer.x;
  const dy = e.clientY - tiltPointer.y;
  tiltPointer.x = e.clientX;
  tiltPointer.y = e.clientY;
  if (tiltPointer.mode === "pitch") {
    gazePitch = clampPitch(gazePitch + dy * 0.28);
  } else {
    gazeHeading = wrapHeading(gazeHeading + dx * 0.35);
  }
  commitTilt();
});
window.addEventListener("pointerup", (e) => {
  if (!tiltPointer || e.pointerId !== tiltPointer.id) return;
  tiltPointer = null;
  if (!regionDrawer?.active) controls.enabled = true;
});

let twoFinger: { span: number; angle: number; midY: number } | null = null;

requestAnimationFrame(() => {
  void import("./scene/tiltUi")
    .then(({ mountTiltUi }) => {
      mountTiltUi({
        getPitch: () => gazePitch,
        getHeading: () => gazeHeading,
        toggle3d: () => {
          gazePitch = gazePitch >= 5 ? 0 : PITCH_3D_DEG;
          commitTilt();
        },
        northUp: () => {
          gazeHeading = 0;
          commitTilt();
        },
        onOrbit: () => toggleOrbit(),
        isOrbiting: () => orbitArmed,
      });
    })
    .catch((err: unknown) => {
      console.warn("RoamingEye: tilt controls failed to load", err);
    });
});

function twoFingerFrame(): {
  span: number;
  angle: number;
  midY: number;
} | null {
  const pts = [...pinchPoints.values()];
  if (pts.length < 2) return null;
  const a = pts[0];
  const b = pts[1];
  return {
    span: Math.hypot(a.x - b.x, a.y - b.y),
    angle: Math.atan2(b.y - a.y, b.x - a.x),
    midY: (a.y + b.y) / 2,
  };
}

// Assigned once the stories block builds the card. Search can ask for a story
// before that block runs; the call itself is always later, after boot.
let openStory: (storyId: string) => void = () => {};
let focusSearch: (() => void) | undefined;
/** A command named a month. The flight that follows must not jump to newest. */
let heldSearchMonth: { year: number; month: number } | null = null;
/** The next place flight is a live command and should avoid the panels. */
let frameNextLivePlace = false;

function rememberSearch(hit: SearchHit): void {
  const action =
    hit.data.type === "place" ? { ...hit.data, geometry: null } : hit.data;
  recentSearches = [
    { title: hit.title, subtitle: hit.subtitle, action },
    ...recentSearches.filter(
      (entry) => entry.title !== hit.title || entry.action.type !== action.type
    ),
  ].slice(0, 6);
  saveSession();
}

/**
 * Open an event that is not a story: the layer that shows it, a flight to
 * its place, and its month on the timeline. Stories go through the card's
 * play() instead, which is the same flight plus the curated playback.
 */
function seekEvent(event: EarthEvent): void {
  if (currentLayer !== event.layer) {
    switchLayer(event.layer);
  } else {
    storyCard?.dismiss();
    closeProbe?.();
    compareControls?.exit();
  }
  endFlight();
  const box: [number, number, number, number] | null = event.bbox
    ? [event.bbox[0], event.bbox[1], event.bbox[2], event.bbox[3]]
    : null;
  // Framing stays out of the first-paint chunk, same as a place pick.
  void import("./lib/placeFrame").then(({ flyToDistance }) => {
    // Event catalogs (USGS, EONET) are WGS84, same as a search result.
    const aim = globePlaceAim(event.lat, box);
    flyToView(aim.lat, event.lon, flyToDistance(aim.box));
  });
  timeSlider?.goTo(nearestMonthIndex(months, event.month));
  scheduleHashSync();
}

// Replaced inside the stories block so a story-backed event plays the card.
let presentEvent = (event: EarthEvent): void => {
  seekEvent(event);
};

if (searchEl) {
  void import("./ui/mountSearch").then(
    ({ mountSearch, runHashActions }) => {
      const handlers: SearchHandlers = {
        onPlace: (result) => {
          const frameLive = frameNextLivePlace;
          frameNextLivePlace = false;
          dismissPlaceCompare();
          adoptSearchResult(result, true);
          // A search flies to the place. It does not chart the record:
          // that sample is hundreds of months and pauses the basemap for
          // as long as it runs, so the arrival was a coarse tile on a
          // black sky. The chart stays a click, a drawn box, or Enter.
          closeProbe?.();
          const heldMonth = heldSearchMonth;
          heldSearchMonth = null;
          // Framing stays out of the first-paint chunk.
          void import("./lib/placeFrame").then(
            ({
              flyToDistance,
              longitudesInGeometry,
              placePickMonthIndex,
              citySearchGaze,
            }) => {
              if (heldMonth) {
                timeSlider?.seek(nearestMonthIndex(months, heldMonth));
              } else {
                const monthIndex = placePickMonthIndex(
                  months.length,
                  LAYERS[currentLayer].static === true
                );
                if (monthIndex !== null) timeSlider?.seek(monthIndex);
              }
              // One boundary: geocoder and catalog latitudes are WGS84.
              // The camera, the pin, and the hash that follows are globe angles.
              const aim = globePlaceAim(result.lat, result.boundingBox);
              const showPlace = (
                lat: number,
                lon: number,
                distance: number,
                gaze?: { pitch: number; heading: number }
              ): void => {
                flyToView(lat, lon, distance, undefined, gaze);
                highlight.show({
                  lat: aim.lat,
                  lon: result.lon,
                  geometry: result.geometry,
                });
              };
              if (frameLive && aim.box) {
                void import("./lib/liveFrame").then(({ poseForLiveBox }) => {
                  const pose = poseForLiveBox(aim.box!);
                  showPlace(pose.lat, pose.lon, pose.distance);
                });
              } else {
                const distance = flyToDistance(
                  aim.box,
                  longitudesInGeometry(result.geometry)
                );
                showPlace(
                  aim.lat,
                  result.lon,
                  distance,
                  citySearchGaze(distance, aim.lat)
                );
              }
              // A search result can be a postcode, city, state, or country.
              // Nominatim returns its polygon when one is mapped, and
              // LocationHighlight traces that geometry. A local hit has no
              // outline: the highlight is a pin, and the place panel stays shut
              // because it needs an area. Do not drape the old fixed study patch.
              exitStudyRegion();
              runPlaceInsights(result);
              rememberNearPlace(
                `place:${result.lat.toFixed(3)}:${result.lon.toFixed(3)}`,
                result.name,
                result.lat,
                result.lon,
                false
              );
            }
          );
        },
        onLayer: (id) => switchLayer(id),
        onMonth: (year, month) => {
          timeSlider?.seek(nearestMonthIndex(months, { year, month }));
        },
        onStory: (storyId) => {
          dismissPlaceCompare();
          openStory(storyId);
        },
        onHotspot: (hotspot) => {
          dismissPlaceCompare();
          if (
            Object.hasOwn(LAYERS, hotspot.layerId) &&
            hotspot.layerId !== currentLayer
          ) {
            switchLayer(hotspot.layerId as LayerId);
          }
          // Same chunk as a place pick: framing stays out of first paint.
          void import("./lib/placeFrame").then(
            ({ placePickMonthIndex, flyToDistance }) => {
              const monthIndex = placePickMonthIndex(
                months.length,
                LAYERS[currentLayer].static === true
              );
              if (monthIndex !== null) timeSlider?.seek(monthIndex);
              // Hotspot files store geographic latitude. The pad is a camera
              // frame around the converted point, so the zoom stays put.
              const lat = globeLatitude(hotspot.lat);
              const pad = 0.4;
              flyToView(
                lat,
                hotspot.lon,
                flyToDistance([
                  lat - pad,
                  lat + pad,
                  hotspot.lon - pad,
                  hotspot.lon + pad,
                ])
              );
              highlight.show({
                lat,
                lon: hotspot.lon,
                geometry: null,
              });
            }
          );
          exitStudyRegion();
          // No outline, so the place panel closes rather than sampling a point.
          rememberNearPlace(
            `hotspot:${hotspot.lat.toFixed(3)}:${hotspot.lon.toFixed(3)}`,
            hotspot.name,
            hotspot.lat,
            hotspot.lon,
            false
          );
          void placeInsightsModule?.then(
            (m) =>
              m.runPlaceInsights(
                {
                  name: hotspot.name,
                  displayName: hotspot.name,
                  lat: hotspot.lat,
                  lon: hotspot.lon,
                  type: "",
                  category: "",
                  boundingBox: null,
                  geometry: null,
                },
                {
                  activeLayer: currentLayer,
                  onSelectLayer: (id) => {
                    if (id !== currentLayer) switchLayer(id);
                  },
                }
              ),
            () => undefined
          );
        },
        onRemember: (hit) => rememberSearch(hit),
        recent: () => recentSearches,
        previewChange: (geometry, lat, lon, signal) => {
          // Same promise as the place panel. A rejected fetch stays held,
          // so highlighting another area does not request the chunk again.
          placeInsightsModule ??= import("./place/placeInsightsController");
          return placeInsightsModule.then(
            (m) => {
              if (signal.aborted) return null;
              return m.previewPlaceChange(geometry, lat, lon, signal);
            },
            () => null
          );
        },
        onSatellite: (noradId) => {
          void ensureLiveSatellites().then((api) => api.followNorad(noradId));
        },
        onEvent: (eventId) => {
          void import("./lib/eventSearch").then(({ eventFromId }) => {
            const event = eventFromId(eventId);
            if (event) presentEvent(event);
          });
        },
        onThenNow: (pick) => {
          void import("./lib/openComparisons").then(
            ({ openThenNow }) => {
              void openThenNow(pick, comparisonHost());
            },
            (err) => console.warn("RoamingEye: comparison failed to load", err)
          );
        },
        onPlaceCompare: (pick) => {
          void import("./lib/openComparisons").then(
            ({ openPlaceCompare }) => {
              void openPlaceCompare(pick, comparisonHost());
            },
            (err) => console.warn("RoamingEye: comparison failed to load", err)
          );
        },
        layer: () => currentLayer,
        onSearch: () => record("search"),
        onClearAnswer: () => {
          void import("./ui/AnswerCard").then(({ dismissAnswerCard }) =>
            dismissAnswerCard()
          );
        },
        onAnswer: (question) => {
          void import("./ask/runAnswer").then(({ runPlanetAnswer }) => {
            void runPlanetAnswer(question, {
              now: () => Date.now(),
              announce: (message) => announcer.announce(message),
              layer: () => currentLayer,
              closeChart: () => {
                closeProbe?.();
                scheduleHashSync();
              },
              pressOverlay: (id) => {
                toolbar?.press(id, true);
              },
              quakes: async () => {
                await earthquakesOverlay.ensureLoaded();
                const snap = earthquakesOverlay.snapshot;
                return {
                  events: snap?.events ?? [],
                  generatedAt: snap?.metadata.generatedTime ?? null,
                };
              },
              fires: async () => {
                await liveFires.ensureLoaded?.();
                return liveFires.nearbyBundle?.() ?? null;
              },
              followIss: async () => {
                const api = await ensureLiveSatellites();
                return api.followNorad(25544);
              },
              goTo: (result) => {
                dismissPlaceCompare();
                closeProbe?.();
                adoptSearchResult(result, true);
                exitStudyRegion();
                void import("./lib/placeFrame").then(({ flyToDistance }) => {
                  const aim = globePlaceAim(result.lat, result.boundingBox);
                  flyToView(aim.lat, result.lon, flyToDistance(aim.box));
                  highlight.show({
                    lat: aim.lat,
                    lon: result.lon,
                    geometry: result.geometry,
                  });
                });
              },
              focusQuakes: (events, focus) => {
                earthquakesOverlay.showForAnswer(events);
                void import("./ask/quakeFrame").then(
                  ({ poseForQuakeAnswer }) => {
                    const pose = poseForQuakeAnswer(
                      events,
                      currentLayer,
                      focus
                    );
                    if (!pose) return;
                    flyToView(globeLatitude(pose.lat), pose.lon, pose.distance);
                  }
                );
              },
              restoreQuakes: () => {
                earthquakesOverlay.showForAnswer(null);
              },
              months: () => months,
              openThenNow: (pick) => {
                void import("./lib/openComparisons").then(({ openThenNow }) => {
                  void openThenNow(pick, comparisonHost());
                });
              },
            });
          });
        },
        onLook: (id) => {
          installLooks();
          void looksReady?.then(() => {
            applyLook?.(id);
            if (id === "natural") setCinematic?.(false);
          });
        },
        onFinish: (on) => {
          installLooks();
          void looksReady?.then(() => setCinematic?.(on));
        },
        onOverlay: (id) => {
          toolbar?.press(id, true);
        },
        onLiveFocus: () => {
          showPhotoBase();
        },
        onLiveFrame: (on) => {
          frameNextLivePlace = on;
        },
        onTilt: () => {
          gazePitch = gazePitch >= 5 ? 0 : PITCH_3D_DEG;
          commitTilt();
        },
        onTilt3d: () => {
          if (gazePitch >= 5) return;
          gazePitch = PITCH_3D_DEG;
          commitTilt();
        },
        onOrbit: () => toggleOrbit(),
        onArmOrbit: () => armOrbitAfterFlight(),
        onHoldMonth: (month) => {
          heldSearchMonth = month;
        },
      };
      const mounted = mountSearch(
        searchEl,
        (message) => announcer.announce(message),
        handlers
      );
      focusSearch = () => mounted.focus();
      if (actionHash) {
        void runHashActions(actionHash, handlers, {
          tiltTo: (degrees) => {
            gazePitch = clampPitch(degrees);
            commitTilt();
          },
          whenFlightDone: () => whenFlightDone(),
          toast: (message) => errorToast.show(message),
        });
      }
    },
    (err) => console.warn("RoamingEye: search failed to load", err)
  );
}

// "/" focuses search unless the user is already typing or the shortcuts
// overlay is up. Ctrl/Cmd+K focuses it from anywhere, including a text field.
document.addEventListener("keydown", (e) => {
  const meta = e.metaKey || e.ctrlKey;
  const slash = e.key === "/" && !meta && !e.altKey;
  const palette = meta && !e.altKey && e.key.toLowerCase() === "k";
  if (!slash && !palette) return;
  if (slash) {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable)
    ) {
      return;
    }
    if (document.querySelector("#shortcuts-page.is-open")) return;
  }
  e.preventDefault();
  focusSearch?.();
});

// --- Comparison mode (A/B of two months) ---------------------------------------
// Scrub to the "before" month, hit Compare to pin it on the left; the timeline
// keeps driving the right side. Rendered as two scissored passes per frame
// with the globe texture swapped (see CompareController).
const compare = new CompareController(
  earth.material,
  renderer.capabilities.getMaxAnisotropy(),
  (ready) => {
    setStatus(ready ? "" : "Comparison imagery failed to load");
    // The second month only belongs in the provenance line once its imagery is
    // actually drawn: and a load failure drops the comparison, so the line
    // falls back to the one month still on screen.
    updateProvenance();
  }
);
pinnedComparisonMonth = () => (compare.showing ? compare.pinned : undefined);

if (compareEl && compareDividerEl) {
  compareControls = new CompareControls(
    compareEl,
    compareDividerEl,
    {
      onEnable: () => {
        touchScience();
        dismissPlaceCompare();
        const layer = LAYERS[currentLayer];
        if (layer.static) return false; // one image regardless of month
        compare.enable(layer, months[currentIndex]);
        record("compare");
        compareControls?.showDivider(
          layer,
          months[currentIndex],
          compare.split
        );
        compareControls?.setLiveMonth(layer, months[currentIndex]);
        scheduleHashSync();
        return true;
      },
      onDisable: () => {
        compare.disable();
        updateProvenance();
        scheduleHashSync();
      },
      onSplitChange: (fraction) => {
        compare.split = fraction;
      },
    },
    (message) => announcer.announce(message)
  );

  // Restore a shared comparison: the pinned month from the URL, snapped to a
  // slot the active layer actually publishes, when its record covers it.
  const pin = initialView.pin;
  if (pin && !LAYERS[currentLayer].static) {
    const pinned = resolvePinnedMonth(months, pin);
    if (pinned) {
      compare.enable(LAYERS[currentLayer], pinned);
      compareControls.restore(LAYERS[currentLayer], pinned, compare.split);
      compareControls.setLiveMonth(LAYERS[currentLayer], months[currentIndex]);
    }
  }
}

function comparisonHost() {
  return {
    announce: (message: string) => announcer.announce(message),
    layer: () => currentLayer,
    months: () => months,
    prepareLayer(id: LayerId) {
      closeProbe?.();
      dismissIntro();
      dismissPlaceCompare();
      if (currentLayer !== id) switchLayer(id);
      else {
        storyCard?.dismiss();
        compareControls?.exit();
      }
    },
    seek: (index: number) => {
      // setIndex does not tell the slider listener. That listener closes a
      // place comparison, which is right for a person scrubbing and wrong
      // for the comparison moving to its own month.
      const clamped = Math.min(months.length - 1, Math.max(0, index));
      currentIndex = clamped;
      timeSlider?.setIndex(clamped);
      refreshGlobe();
      ensureWarm(clamped);
      if (studyRegion.active && !playing) {
        studyRegion.setMonth(months[currentIndex]);
      }
      compareControls?.setLiveMonth(LAYERS[currentLayer], months[currentIndex]);
      scheduleHashSync();
    },
    // Comparison places come from the geocoder, so they are WGS84.
    // Story cameras and the share-link camera do not use this path.
    fly: (lat: number, lon: number, distance: number) =>
      flyToView(globeLatitude(lat), lon, distance),
    endFlight: () => endFlight(),
    showHighlight: (result: GeoResult) =>
      highlight.show({
        lat: globeLatitude(result.lat),
        lon: result.lon,
        geometry: result.geometry,
      }),
    clearHighlight: () => highlight.clear(),
    attach: (object: object) => {
      scene.add(object as Object3D);
    },
    hideStudy: () => {
      exitStudyRegion();
    },
    pressOverlay: (id: string) => {
      toolbar?.press(id, true);
    },
    enableMonthCompare: (earlier: YearMonth) => {
      compare.enable(LAYERS[currentLayer], earlier);
      record("compare");
      compareControls?.restore(LAYERS[currentLayer], earlier, compare.split);
      compareControls?.setLiveMonth(LAYERS[currentLayer], months[currentIndex]);
    },
    clearSharedSearch: () => clearSharedSearch(),
    noteQuery: (query: string) => {
      sharedQuery = query;
    },
    scheduleHashSync: () => scheduleHashSync(),
  };
}

// --- Point probe (click → time series) ----------------------------------------
// The draw button arms synchronously once this settles, which is before the
// ready flag. The science notes stay out of this load.
let drawerReady: Promise<void> = Promise.resolve();

// Click anywhere on the globe to chart the active layer's approximate value at
// that point across its full published record, with a provenance-stamped CSV.
// Values come from inverting the layer's colormap on the same preview imagery
// the scrubber prefetches (see lib/probe.ts): labeled approximate throughout.
if (probeEl) {
  const PROBE_IMAGE = { width: 1024, height: 512 }; // = preview size → HTTP cache hits
  let probeAbort: AbortController | undefined;
  let probeTarget: { lat: number; lon: number } | undefined;

  // The basemap's tile queue shares the browser with this sample. Hold it
  // for the life of the request, and only the sample that still owns the
  // panel may release it: a newer probe has already taken the hold.
  const whileSampling = <T>(
    abort: AbortController,
    work: Promise<T>
  ): Promise<T> => {
    setTerrainSampling(true);
    const release = (): void => {
      if (probeAbort === abort) setTerrainSampling(false);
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
  let notes!: typeof import("./probe/scienceNotes");
  let probeToolsPromise: Promise<void> | undefined;
  let drawerPromise: Promise<void> | undefined;

  function ensureDrawer(): Promise<void> {
    if (drawer) return Promise.resolve();
    drawerPromise ??= (async () => {
      const globe = canvas;
      if (!globe) return;
      const { RegionDrawer: Drawer } = await import("./scene/RegionDrawer");
      const next = new Drawer(globe, camera, {
        onModeChange: (armed) => {
          controls.enabled = !armed;
          regionButton?.setActive(armed);
          setStatus(armed ? "Drag a box, or press Enter at two corners" : "");
          if (armed) globe.focus();
        },
        onComplete: (bounds) => runRegionProbe(bounds),
        groundRadius: () => currentGroundRadius(),
      });
      drawer = next;
      regionDrawer = next;
      scene.add(next.object);
    })();
    return drawerPromise;
  }

  // Arming has to be synchronous: Enter on the draw button moves focus to
  // the globe before the next key, which is the second corner.
  drawerReady = ensureDrawer();

  function ensureProbeTools(): Promise<void> {
    if (probeToolsReady) return Promise.resolve();
    probeToolsPromise ??= (async () => {
      const [panelMod, samplerMod, notesMod] = await Promise.all([
        import("./ui/ProbePanel"),
        import("./probe/ProbeSampler"),
        import("./probe/scienceNotes"),
        ensureDrawer(),
      ]);
      notes = notesMod;
      const probeRoot = probeEl;
      if (!probeRoot) return;
      panel = new panelMod.ProbePanel(
        probeRoot,
        () => {
          probeAbort?.abort();
          probeShare = undefined;
          chartedPlace = undefined;
          // The reader closed the chart, so the link should stop reproducing it.
          // A layer switch closes the panel too, but that path does not come
          // through here: it reopens the same place on the new layer.
          clearSharedSearch();
          drawer?.clear();
          scheduleHashSync();
        },
        // Mode toggle (point ↔ area) re-samples the same location.
        () => {
          if (probeTarget) runProbe(probeTarget.lat, probeTarget.lon);
        },
        (message) => announcer.announce(message)
      );
      sampler = new samplerMod.ProbeSampler(PROBE_IMAGE);
      onStudyPhoto = (open) => {
        if (open) panel.foldForPhoto();
        else panel.unfoldPhoto();
      };
      probeToolsReady = true;
    })();
    return probeToolsPromise;
  }

  if (drawEl) {
    regionButton = new RegionButton(drawEl, (on) => {
      if (drawer) {
        drawer.setArmed(on);
        return;
      }
      void ensureDrawer().then(() => drawer?.setArmed(on));
    });
  }
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") drawer?.setArmed(false);
  });

  closeProbe = () => {
    probeAbort?.abort();
    probeShare = undefined;
    chartedPlace = undefined;
    drawer?.setArmed(false);
    drawer?.clear();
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
      onDemand(import("./probe/landCoverClassRead")),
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
      onDemand(import("./probe/landCoverRegionRead")),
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
    const layer = LAYERS[currentLayer];
    const mode = panel.mode;
    probeTarget = { lat, lon };
    chartedPlace = undefined; // a click replaces a place chart
    // The mode goes into the share hash with the coordinates: it selects which
    // statistic the series reports, and the CSV this same view stamps a
    // `view_url` into names that statistic in its own header.
    probeShare = { kind: "point", lat, lon, mode };
    drawer.clear(); // a point probe replaces any drawn-region chart
    exitStudyRegion();
    scheduleHashSync();
    const where =
      mode === "area"
        ? `~1° area around ${formatLatLng({ lat, lon })}`
        : formatLatLng({ lat, lon });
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
    if (!probeWasOpen) foldHudForOverlay?.();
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
        probeAbort?.abort();
        const abort = (probeAbort = new AbortController());
        readLandCoverClass(layer, months[currentIndex], lat, lon, mode, abort);
        return;
      }
      panel.setStatus(NO_NUMERIC_SERIES);
      return;
    }

    probeAbort?.abort();
    const abort = (probeAbort = new AbortController());
    const probeMonths = monthRangeForLayer(layer);
    const scale = notes.PROBE_SCALES[layer.id];
    panel.beginSeries(probeMonths, scale, { layerId: layer.id, latitude: lat });

    let lastDraw = 0;
    whileSampling(
      abort,
      sampler.sample(layer, probeMonths, lat, lon, {
        mode,
        signal: abort.signal,
        onValue: (index, value) => panel.setValue(index, value),
        onProgress: (done, total) => {
          // Silent: the counter ticks once per month, and announcing every
          // tick buries the result behind a queue of them. See setStatus.
          panel.setStatus(`Sampling ${done}/${total} months…`, {
            announce: false,
            busy: true,
          });
          const now = performance.now();
          if (now - lastDraw > 150 || done === total) {
            lastDraw = now;
            panel.refresh();
          }
        },
      })
    )
      .then(({ values, validFractions, transportFailureMonths }) => {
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
        const sstCensoring = notes.probeSstExtremeCensoring(layer.id, physical);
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
        const lstCensoring = notes.probeLstExtremeCensoring(layer.id, physical);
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
                imageWidth: PROBE_IMAGE.width,
                imageHeight: PROBE_IMAGE.height,
                generatedIso: new Date().toISOString(),
                toolVersion: __APP_VERSION__,
                viewUrl: currentShareUrl(),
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
                  ...notes.aerosolCeilingCensoringCsvHeaders(aerosolCensoring),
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
                    notes.aerosolCeilingBoundPrefix(aerosolCensoring, "mean") ||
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
      })
      .catch((err) => {
        if (isAbortError(err)) return;
        console.warn("RoamingEye: probe sampling failed", err);
        panel.setStatus("Sampling failed: check the connection and retry.");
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
      void ensureProbeTools().then(() => runRegionProbe(bounds, place));
      return;
    }
    const layer = LAYERS[currentLayer];
    probeTarget = undefined; // the mode toggle is hidden for region charts
    chartedPlace = undefined; // a click replaces a place chart
    const footprint = place ? "searched-boundary" : "drawn-region";
    // The box travels in the link with the chart it explains. A drawn region
    // is the box itself (`probe=`). A searched place's polygon is too large
    // for a hash, so the link carries `place=` instead and the restore below
    // reopens this same chart from one Nominatim lookup.
    if (!place) clearSharedSearch();
    probeShare = place ? undefined : { kind: "region", bounds };
    if (place) drawer.clear(); // a place's chart replaces a drawn box's
    // A new chart replaces the previous close-up. The drawn box offers the
    // action again; a searched place does not drape a photo.
    exitStudyRegion();
    scheduleHashSync();
    const regionProbeWasOpen = panel.isOpen;
    panel.open(
      plainLayerName(layer.id),
      place
        ? `${place.name} · mean inside the searched boundary`
        : // notes.normalizeLon: a box drawn across the antimeridian carries
          // continuous longitudes (east > 180); display them as real ones.
          `Drawn region · mean over ${formatLatLng({ lat: bounds.south, lon: notes.normalizeLon(bounds.west) })} → ` +
            formatLatLng({
              lat: bounds.north,
              lon: notes.normalizeLon(bounds.east),
            })
    );
    if (!regionProbeWasOpen) foldHudForOverlay?.();
    panel.setModeToggleVisible(false);
    if (!place) panel.setCloseUp(() => openDrawnStudy(bounds));
    if (layer.static) {
      panel.setStatus(NO_TIME_SERIES);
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
        probeAbort?.abort();
        const abort = (probeAbort = new AbortController());
        readLandCoverRegion(layer, months[currentIndex], bounds, abort);
        return;
      }
      panel.setStatus(NO_NUMERIC_SERIES);
      return;
    }

    probeAbort?.abort();
    const abort = (probeAbort = new AbortController());
    const probeMonths = monthRangeForLayer(layer);
    const scale = notes.PROBE_SCALES[layer.id];
    panel.beginSeries(probeMonths, scale, { layerId: layer.id });

    let lastDraw = 0;
    const sampleOptions = {
      signal: abort.signal,
      onValue: (index: number, value: number | null) =>
        panel.setValue(index, value),
      onProgress: (done: number, total: number) => {
        // Silent: the counter ticks once per month, and announcing every
        // tick buries the result behind a queue of them. See setStatus.
        panel.setStatus(`Sampling ${done}/${total} months…`, {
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
        // Unpacked here rather than in the parameter list: a fourth field
        // wraps the pattern, and reflowing it reindents this whole handler.
        const { values, validFractions, regionSampling } = sampled;
        const { transportFailureMonths } = sampled;
        const { geometrySampling, geometrySamplingStrategy } = sampled;
        if (abort.signal.aborted) return;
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
                imageWidth: PROBE_IMAGE.width,
                imageHeight: PROBE_IMAGE.height,
                generatedIso: new Date().toISOString(),
                toolVersion: __APP_VERSION__,
                viewUrl: currentShareUrl(),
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
        panel.setStatus("Sampling failed: check the connection and retry.");
      });
  };

  chartPlace = (result) => {
    adoptSearchResult(result, false);
    const geometry = result.geometry;
    const extent =
      geometry && isAreaGeometry(geometry) ? geometryBounds(geometry) : null;
    if (geometry && extent) runRegionProbe(extent, { ...result, geometry });
    else runProbe(result.lat, result.lon); // a point-like result has no area
    chartedPlace = result;
  };

  // A shared place link: one Nominatim /lookup for the outline (lighter than
  // the 1.3 MB admin-1 file, and it is the polygon that was searched, cities
  // included). The box in the hash is the outline when that lookup fails.
  // Deferred until the first imagery lands, same as a shared probe: the
  // chart's fetches would otherwise compete with boot.
  if (initialView.place) {
    const generation = placeGeneration;
    const restoreSharedPlace = (): void => {
      if (!firstLoadDone) {
        setTimeout(restoreSharedPlace, 300);
        return;
      }
      void finishSharedPlace(generation);
    };
    const finishSharedPlace = async (generation: number): Promise<void> => {
      const place = sharedPlace;
      if (!place || generation !== placeGeneration) return;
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
      if (!sharedPlace || generation !== placeGeneration) return;
      if (!isAreaGeometry(geometry) && sharedPlace.bbox) {
        geometry = bboxOutline(sharedPlace.bbox);
      }
      const result = resultFromSharedPlace(sharedPlace, geometry);
      // The place field in a link is the searched WGS84 point. The camera
      // field is already a globe angle and is applied on its own, so a link
      // that saved a view still opens on that view.
      const aim = globePlaceAim(result.lat, result.boundingBox);
      if (!initialView.camera) {
        const { flyToDistance, longitudesInGeometry } =
          await import("./lib/placeFrame");
        flyToView(
          aim.lat,
          result.lon,
          flyToDistance(aim.box, longitudesInGeometry(result.geometry))
        );
      }
      highlight.show({
        lat: aim.lat,
        lon: result.lon,
        geometry: result.geometry,
      });
      exitStudyRegion();
      runPlaceInsights(result);
    };
    restoreSharedPlace();
  }

  // Restore a shared probe: rerun the sampling at the linked point so the
  // recipient sees the same chart the sender did. Deferred until the first
  // globe imagery has landed: the probe's ~300 fetches would otherwise
  // compete with the initial load on the same connection pool.
  // A place link flies to the place and does not chart it. Restoring a probe
  // from the same link would start the sample the search no longer starts.
  if (initialView.probe && !initialView.place) {
    const target = initialView.probe;
    const restoreWhenReady = (): void => {
      if (!firstLoadDone) {
        setTimeout(restoreWhenReady, 300);
        return;
      }
      void ensureProbeTools().then(() => {
        if (target.kind === "region") {
          // Redraw the box first: nothing dragged it, and the chart's caption
          // names those corners as what it averaged over.
          drawer?.show(target.bounds);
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
  let probeDownX = 0;
  let probeDownY = 0;
  let probeSuppressed = false;
  canvas.addEventListener("pointerdown", (e) => {
    probeDownX = e.clientX;
    probeDownY = e.clientY;
    probeSuppressed = drawer?.active ?? false; // that gesture belongs to the drawer
  });
  canvas.addEventListener("pointerup", (e) => {
    if (markerTapClaimed(e)) return;
    if (probeSuppressed) return;
    // A live card (active fires) already answered this tap.
    if (e.defaultPrevented) return;
    if (Math.hypot(e.clientX - probeDownX, e.clientY - probeDownY) > 6) return;
    const rect = canvas.getBoundingClientRect();
    const hit = pickViewGround(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    if (!hit) return;
    clearSharedSearch();
    record("probe");
    runProbe(hit.place.lat, hit.place.lon);
  });

  // The keyboard equivalent of that click. A pointer names its own target;
  // a keyboard has to be given one, and the only point on the globe a
  // keyboard user has already aimed at is the one the arrow keys steer: the
  // camera's subpoint, dead centre of the view. The share hash keeps that
  // globe angle. The chart and a drawn corner store the WGS84 place under
  // it. The marker the search fly-to uses is shown on the globe angle, so
  // the answer is not only in the panel. A sighted keyboard user can see
  // which point was charted.
  canvas.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const hit = pickViewGround(0, 0);
    const aim = hit?.globe ?? aimLatLon();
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
        highlight.show({ lat: aim.lat, lon: aim.lon, geometry: null });
        setStatus("Corner set: turn the globe, then Enter");
      } else if (outcome === "rejected") {
        setStatus("Too small: turn further, then Enter");
      } else {
        highlight.clear(); // the outline is the region's own mark now
      }
      return;
    }
    if (!controls.enabled) return; // a flight owns the camera
    e.preventDefault(); // Space would otherwise scroll the page
    clearSharedSearch();
    highlight.show({ lat: aim.lat, lon: aim.lon, geometry: null });
    record("probe");
    runProbe(place.lat, place.lon);
  });
}

// --- Secondary panels -------------------------------------------------------
// The providers, software and fleet panels are reference material: none of it is
// needed to render the globe, and each drags in its own catalog and formatting
// code. They are loaded on first open instead of at boot, which keeps that code
// out of the entry chunk (see scripts/check-bundle-size.mjs).
//
// Clearing the cache on failure lets the next click call `import()` again.
// Whether that reaches the network depends on the browser: Chromium 156+ does
// not cache a failed module fetch, so the click re-requests; Safari and
// Firefox still keep the rejection, so it does not. Reloading is the remedy
// that works in every browser, which is what `name` is here to say: before
// this, the whole report was the global unhandled-rejection toast quoting a
// hashed bundle URL.
function lazyPanel(
  container: HTMLElement,
  link: HTMLElement,
  name: string,
  load: () => Promise<new (el: HTMLElement) => { open(): void }>
): void {
  let panel: Promise<{ open(): void }> | null = null;

  /**
   * Mark the pressed control as waiting on its chunk.
   *
   * Nothing of these panels is in the page until their chunk lands, so on a
   * slow connection the first press changed nothing the reader could see: no
   * state on the button, no content, seconds of it: and the ordinary response
   * to a control that looks dead is to press it again. Same two attributes the
   * toolbar uses for the same wait: `aria-busy` carries it to assistive tech,
   * `data-state` drives the styling and swallows the repeat presses.
   */
  const setPending = (pending: boolean): void => {
    if (pending) {
      link.dataset.state = "pending";
      link.setAttribute("aria-busy", "true");
    } else {
      delete link.dataset.state;
      link.removeAttribute("aria-busy");
    }
  };

  link.addEventListener("click", () => {
    // Already on the wire from an earlier press: a second open() queued behind
    // the same request would only re-run when the first one does.
    if (link.dataset.state === "pending") return;
    if (!panel) {
      setPending(true);
      panel = load().then((Panel) => new Panel(container));
      // Settled either way, the wait is over: the panel itself is now the
      // report on success, and the toast below is the one on failure.
      panel.then(
        () => setPending(false),
        () => {
          setPending(false);
          panel = null;
        }
      );
    }
    void panel.then(
      (p) => p.open(),
      () => {
        errorToast.show(`Couldn't load ${name}. Reload the page to try again.`);
      }
    );
  });
}

// --- "About this layer" ----------------------------------------------------
// The dock shows what's needed to read the globe; the scale's title, the
// caption and the source note are reference material, one level deeper. This
// opens them in place above the dock's row. It's a disclosure, so the button's
// `aria-expanded` is the whole announcement.
const hudInfoEl = document.querySelector<HTMLElement>("#hud-info");
if (hudInfoEl && controlsEl) {
  hudInfoEl.addEventListener("click", () => {
    const open = controlsEl.classList.toggle("is-details-open");
    hudInfoEl.setAttribute("aria-expanded", String(open));
    legend?.setDetailsOpen(open);
  });
}

// --- Folding the data panel away -------------------------------------------
// Phones are where even the dock competes with the middle of the view, and
// what it can give back there can only come out of content, which is the
// reader's call to make rather than a threshold to guess at. The button is
// rendered only inside the same media query as the collapsed state, so nothing
// here needs to watch the viewport: growing the window past it restores every
// row on its own.
const hudCollapseEl = document.querySelector<HTMLElement>("#hud-collapse");
if (hudCollapseEl && controlsEl) {
  // The chevron points the way the panel will move, so it reads as a direction
  // rather than as a state the label is already carrying.
  const CHEVRON_DOWN = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`;
  const CHEVRON_UP = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 15 6-6 6 6"/></svg>`;

  // Unfolded on a short screen, the dock can reach up into the header, and a
  // tap meant for the timeline lands on the actions pill instead. The header
  // yields while that is true (style.css, .dock-over-header). Measured, not a
  // breakpoint: the overlap turns on the width, the height, the pointer's
  // target sizes and how the dock's text wraps. Hidden parts keep their boxes,
  // so the measurement never feeds back into itself.
  const appEl = document.querySelector<HTMLElement>("#app");
  const brandEl = document.querySelector(".brand");
  const headerParts = [".search__field", "#actions"]
    .map((sel) => document.querySelector<HTMLElement>(sel))
    .filter((el): el is HTMLElement => el !== null);
  const syncHeader = (): void => {
    let meets = false;
    if (!controlsEl.classList.contains("is-collapsed")) {
      const dock = controlsEl.getBoundingClientRect();
      const boxes = headerParts.map((el) => el.getBoundingClientRect());
      if (brandEl) {
        // The heading spans the header; only its words can be covered.
        const words = document.createRange();
        words.selectNodeContents(brandEl);
        boxes.push(words.getBoundingClientRect());
      }
      meets = boxes.some(
        (b) =>
          b.width > 0 &&
          b.left < dock.right &&
          b.right > dock.left &&
          b.top < dock.bottom &&
          b.bottom > dock.top
      );
    }
    appEl?.classList.toggle("dock-over-header", meets);
  };
  new ResizeObserver(syncHeader).observe(controlsEl);
  window.addEventListener("resize", syncHeader);

  const applyCollapsed = (collapsed: boolean): void => {
    controlsEl.classList.toggle("is-collapsed", collapsed);
    // Folded, the play button goes with the timeline, so nothing on screen
    // could stop a playback left running.
    if (collapsed) timeSlider?.pause();
    syncHeader();
    hudCollapseEl.innerHTML = collapsed ? CHEVRON_UP : CHEVRON_DOWN;
    hudCollapseEl.setAttribute("aria-expanded", String(!collapsed));
    const onPhone = crowdedWidth?.matches ?? false;
    const label = collapsed
      ? onPhone
        ? "Show legend and data details"
        : "Show the scale and timeline"
      : onPhone
        ? "Hide legend and data details"
        : "Hide the scale and timeline";
    hudCollapseEl.setAttribute("aria-label", label);
    hudCollapseEl.title = label;
    // No announcement: `aria-expanded` already carries this, and announcing
    // what a state attribute reports is the chatter the overlay toggles
    // deliberately avoid.
  };
  collapseHudPanel = applyCollapsed;

  // Everywhere the reader has room, the panel opens with every row showing and
  // nothing folds on its own: that is the whole of the decision above. The one
  // exception is the height at which the panel stops fitting the window at all:
  // expanded it measures 266px against a viewport of 360 to 430px, so a phone
  // held in landscape does not merely lose the middle of the view, it pushes
  // the panel's own top off the screen: to -33px at 740x360 and -18px at
  // 667x375, which takes this very button with it and leaves no way back.
  // A default that cannot be reversed is not an offer, so below that height the
  // panel opens folded and the button is on screen to open it. Folding keeps
  // the layer selector and the provenance line, so the product ID and the month
  // are still rendered in the default state and no citation is behind a
  // gesture. This is the same media query the bottom app bar takes over at,
  // shared deliberately: the bar is what reserves the space the panel is short
  // of, so the two belong to one layout rather than to two thresholds.
  const SHORT_VIEWPORT = "(max-height: 460px)";
  const shortViewport = window.matchMedia?.(SHORT_VIEWPORT);
  const CROWDED_WIDTH = "(max-width: 540px)";
  const crowdedWidth = window.matchMedia?.(CROWDED_WIDTH);
  // Fold a phone while the welcome is up, and always on a short window.
  // A later visit on an upright phone opens with the colour scale.
  const welcomeComing = shouldOfferWelcome({
    welcomed: storiesWelcomed(),
    hasSessionLayer: storedSession.layer !== undefined,
    hash: window.location.hash,
    search: window.location.search,
  });
  applyCollapsed(
    !phoneDockShowsScale({
      width: window.innerWidth,
      height: window.innerHeight,
      welcome: welcomeComing,
    }) &&
      ((shortViewport?.matches ?? false) || (crowdedWidth?.matches ?? false))
  );
  hudCollapseEl.addEventListener("click", () =>
    applyCollapsed(!controlsEl.classList.contains("is-collapsed"))
  );

  // An overlay opening on top of the panel is the other case where the panel
  // has to yield, and on a phone held upright it is the sharper one. The probe
  // is a 346px dialog and the panel is 373px tall in a 844px viewport, so the
  // two cannot both have the middle of the screen: measured at 390x844 the
  // probe covers the panel from 347px to its own 620px bottom, which is exactly
  // where this button and the layer selector sit. Both were unreachable: a hit
  // test on the button returned the probe panel, and on the selector the
  // probe's chart canvas. Folding is what the panel already does when it is
  // short of room, and folded it sits at 625px, clear of the probe entirely.
  //
  // Scoped to the width where the collision is real. The probe is bottom-centred
  // and takes `bottom: 14rem` only below 540px; wider than that it is anchored
  // to the left at `top: 50%` and never reaches the bottom-centre panel. 540px
  // is also the fold's own width arm, so the gesture is offered exactly where
  // it is available: no new breakpoint, and a no-op if the reader has already
  // folded it.
  foldHudForOverlay = () => {
    if (!crowdedWidth?.matches) return;
    if (controlsEl.classList.contains("is-collapsed")) return;
    applyCollapsed(true);
  };
  // Rotating a phone into landscape is the same event as booting into it, and
  // it arrives at a panel that is already off the top of the screen. Only the
  // crossing INTO the short viewport folds: coming back out leaves the reader's
  // own choice alone, and above 720px the roomy layout ignores the state
  // anyway, so nothing has to be undone here.
  shortViewport?.addEventListener("change", (event) => {
    if (event.matches) applyCollapsed(true);
  });
}

if (providersPageEl && providersLinkEl) {
  lazyPanel(providersPageEl, providersLinkEl, "the data sources", () =>
    import("./ui/ProvidersPage").then((m) => m.ProvidersPage)
  );
  const holdSources = (): void => {
    holdViewHash = true;
    clearTimeout(hashTimer);
  };
  providersLinkEl.addEventListener(
    "click",
    () => {
      holdSources();
      if (sourceSlugFromHash(location.hash) === undefined) {
        history.replaceState(null, "", sourcesHash());
      }
    },
    true
  );
  window.addEventListener("hashchange", () => {
    if (sourceSlugFromHash(location.hash) === undefined) return;
    holdSources();
    providersLinkEl.click();
  });
  window.addEventListener("roamingeye:sources-closed", (event) => {
    const restore =
      (event as CustomEvent<{ restore?: boolean }>).detail?.restore !== false;
    holdViewHash = false;
    clearTimeout(hashTimer);
    if (restore) {
      history.replaceState(null, "", `#${encodeViewState(currentViewState())}`);
    }
  });
  window.addEventListener("roamingeye:locate-satellite", (event) => {
    const noradId = (event as CustomEvent<number>).detail;
    if (!Number.isInteger(noradId)) return;
    holdViewHash = false;
    clearTimeout(hashTimer);
    history.replaceState(null, "", `#${encodeViewState(currentViewState())}`);
    void ensureLiveSatellites().then((api) => api.followNorad(noradId));
  });
  if (sourceSlugFromHash(location.hash) !== undefined) {
    providersLinkEl.click();
  }
}

// --- Mobile compact chrome ---------------------------------------------------
const appShellEl = document.querySelector<HTMLElement>("#app");
const actionsEl = document.querySelector<HTMLElement>("#actions");
const attributionInfoEl =
  document.querySelector<HTMLElement>("#attribution-info");
const MOBILE_COMPACT = "(max-width: 540px)";
const mobileCompactMq = window.matchMedia?.(MOBILE_COMPACT);

type MountAnchor = { parent: Node; next: ChildNode | null };
const mobileActionAnchors = new Map<HTMLElement, MountAnchor>();

const STATUS_NOTICE_GAP_PX = 12;

/** Keep delay pills and the storm note above the dock and clear of Orbit. */
const syncStatusNotices = (): void => {
  const dock = document.querySelector<HTMLElement>(".overlay--bottom");
  if (!dock) return;
  let limit = dock.getBoundingClientRect().top;
  const hint = document.getElementById("time-hint");
  if (hint && !hint.hidden) {
    limit = Math.min(limit, hint.getBoundingClientRect().top);
  }
  const bottom = Math.max(
    STATUS_NOTICE_GAP_PX,
    Math.round(window.innerHeight - limit + STATUS_NOTICE_GAP_PX)
  );
  document.documentElement.style.setProperty(
    "--status-notice-bottom",
    `${bottom}px`
  );
  let side = 16;
  const tilt = document.querySelector<HTMLElement>(".tilt-dock");
  if (
    (mobileCompactMq?.matches ?? false) &&
    tilt &&
    getComputedStyle(tilt).display !== "none"
  ) {
    const rect = tilt.getBoundingClientRect();
    // A left-edge stack must not be measured as a right inset, or the
    // pill is squeezed to nothing. Only a column on the right reserves
    // that side.
    if (rect.width > 0 && rect.left > window.innerWidth * 0.5) {
      side = Math.max(
        side,
        Math.round(window.innerWidth - rect.left + STATUS_NOTICE_GAP_PX)
      );
    }
  }
  document.documentElement.style.setProperty(
    "--status-notice-side",
    `${side}px`
  );
};

const syncMobileDockHeight = (): void => {
  if (!appShellEl || !controlsEl || !mobileCompactMq?.matches) {
    syncStatusNotices();
    return;
  }
  const h = controlsEl.getBoundingClientRect().height;
  appShellEl.style.setProperty("--mobile-dock-height", `${Math.round(h)}px`);
  // The inspect card is mounted on document.body, so a variable on #app
  // never reaches it. The gap is the whole bottom dock, credits included,
  // which is taller than the timeline bar alone.
  const dock = document.querySelector(".overlay--bottom");
  const gap = dock?.getBoundingClientRect().height ?? h;
  document.documentElement.style.setProperty(
    "--phone-readout-gap",
    `${Math.round(gap)}px`
  );
  syncStatusNotices();
  const band = mobileGlobeChromeBand();
  if (!band) return;
  const { width, height } = viewCssSize();
  liftPhoneGlobeClearOfOrbit(band, width, height);
};

const syncMobileCompact = (): void => {
  const on = mobileCompactMq?.matches ?? false;
  appShellEl?.classList.toggle("mobile-compact-ui", on);
  if (!on) controls.maxDistance = MAX_CAMERA_DISTANCE;
  syncMobileDockHeight();
  toolbar?.syncChrome();
  requestAnimationFrame(() => {
    syncMobileDockHeight();
    fitMobileGlobeInChrome();
  });
};

mobileCompactMq?.addEventListener("change", syncMobileCompact);
syncMobileCompact();
const calmPhoneHint = (): void => {
  if (!(mobileCompactMq?.matches ?? false)) return;
  void import("./ui/phoneHint").then((m) => m.watchPhoneHint());
};
mobileCompactMq?.addEventListener("change", calmPhoneHint);
calmPhoneHint();
(
  window as Window & { __FIT_MOBILE_GLOBE__?: () => void }
).__FIT_MOBILE_GLOBE__ = fitMobileGlobeInChrome;
if (controlsEl) {
  const dockResize = new ResizeObserver(() => syncMobileDockHeight());
  dockResize.observe(controlsEl, { box: "border-box" });
  // The credits sit beside the timeline, not inside it. Wrapping them
  // grows the dock and moves N, 3D, and Orbit here up, without resizing
  // the timeline itself. The search bar is filled in after the first
  // frame, and that is the top of the band, so it has to ask again too.
  const dockEl = document.querySelector(".overlay--bottom");
  if (dockEl) dockResize.observe(dockEl, { box: "border-box" });
  const searchEl = document.querySelector(".search");
  if (searchEl) dockResize.observe(searchEl, { box: "border-box" });
}
window.addEventListener("resize", syncStatusNotices);
if (appShellEl) {
  new MutationObserver(syncStatusNotices).observe(appShellEl, {
    childList: true,
  });
}
const timeHintEl = document.getElementById("time-hint");
if (timeHintEl) {
  new MutationObserver(syncStatusNotices).observe(timeHintEl, {
    attributes: true,
    attributeFilter: ["hidden"],
  });
}
syncStatusNotices();

// A city, quake, volcano, or fire card opens on top of the phone sheet.
// Fold the sheet and the legend so the card is the thing on screen. The
// place chart has its own fold and must not be folded again after the
// reader opens the legend on purpose.
const yieldChromeForInspect = (): void => {
  if (!mobileCompactMq?.matches) return;
  const open = document.querySelector(
    ".entity-card:not([hidden]), .near-here:not([hidden])"
  );
  if (!open) return;
  toolbar?.closeSheet();
  foldHudForOverlay?.();
  syncMobileDockHeight();
};

const inspectChromeWatch = new MutationObserver((records) => {
  for (const record of records) {
    if (record.type === "childList") {
      for (const node of record.addedNodes) {
        if (!(node instanceof Element)) continue;
        if (
          node.classList.contains("entity-card") ||
          node.classList.contains("near-here")
        ) {
          yieldChromeForInspect();
          return;
        }
      }
      continue;
    }
    if (!(record.target instanceof Element)) continue;
    if (
      record.target.classList.contains("entity-card") ||
      record.target.classList.contains("near-here")
    ) {
      yieldChromeForInspect();
      return;
    }
  }
});
inspectChromeWatch.observe(document.body, {
  subtree: true,
  childList: true,
  attributes: true,
  attributeFilter: ["class", "hidden"],
});

if (attributionInfoEl && providersLinkEl) {
  attributionInfoEl.addEventListener("click", () => providersLinkEl.click());
}

// Software discovery is static and review-gated: the finder reads only the
// approved catalog artifact produced by the catalog agent fleet.
if (softwarePageEl && softwareLinkEl) {
  lazyPanel(softwarePageEl, softwareLinkEl, "the software finder", () =>
    import("./ui/SoftwareFinder").then((m) => m.SoftwareFinder)
  );
}

if (fleetPageEl && fleetLinkEl) {
  lazyPanel(fleetPageEl, fleetLinkEl, "the data status", () =>
    import("./ui/FleetDashboard").then((m) => m.FleetDashboard)
  );
}

// The footer link sits with the project links, which a phone hides, so the
// More menu carries a second way in. It forwards to the footer link so the
// chunk loading and the pending state stay in one place.
const dataStatusLinkEl =
  document.querySelector<HTMLElement>("#data-status-link");
if (dataStatusLinkEl && fleetLinkEl) {
  dataStatusLinkEl.addEventListener("click", () => fleetLinkEl.click());
}

// Same idea as Data status: the phone hides the footer, so More opens it.
const sourcesMenuLinkEl = document.querySelector<HTMLElement>("#sources-link");
if (sourcesMenuLinkEl && providersLinkEl) {
  sourcesMenuLinkEl.addEventListener("click", () => providersLinkEl.click());
}

// --- The actions pill's More menu --------------------------------------------
const moreButtonEl = document.querySelector<HTMLElement>("#more-button");
const moreMenuEl = document.querySelector<HTMLElement>("#more-menu");
const mapOverlaysLinkEl =
  document.querySelector<HTMLButtonElement>("#map-overlays-link");
const mapOverlaysDividerEl = document.querySelector<HTMLElement>(
  "#map-overlays-divider"
);
if (moreButtonEl && moreMenuEl) {
  new ActionMenu(moreButtonEl, moreMenuEl);
  const syncMobileActions = (): void => {
    if (!actionsEl) return;
    const on = mobileCompactMq?.matches ?? false;
    const mounts = ["#draw", "#compare", "#share"]
      .map((sel) => document.querySelector<HTMLElement>(sel))
      .filter((el): el is HTMLElement => el !== null);
    const sep = actionsEl.querySelector<HTMLElement>(".actions__sep");
    if (on) {
      for (const el of mounts) {
        if (!mobileActionAnchors.has(el)) {
          mobileActionAnchors.set(el, {
            parent: el.parentNode!,
            next: el.nextSibling,
          });
        }
        moreMenuEl.insertBefore(el, moreMenuEl.firstChild);
      }
      sep?.setAttribute("hidden", "");
    } else {
      for (const el of mounts) {
        const anchor = mobileActionAnchors.get(el);
        if (anchor) anchor.parent.insertBefore(el, anchor.next);
      }
      sep?.removeAttribute("hidden");
    }
    const showMapItem = on;
    mapOverlaysLinkEl?.toggleAttribute("hidden", !showMapItem);
    mapOverlaysDividerEl?.toggleAttribute("hidden", !showMapItem);
  };
  mobileCompactMq?.addEventListener("change", syncMobileActions);
  syncMobileActions();
  mapOverlaysLinkEl?.addEventListener("click", () => {
    toolbar?.openSheet();
    // The menu already closed itself before this handler (ActionMenu closes
    // on the item press). Clicking More again would open it back over the
    // sheet, which covered Close and the cards on the right.
  });
  // The theme row is built by a chunk that is not on the first-frame path.
  const mountMoreTools = (): void => {
    mountThemeToggle();
    mountExport();
  };
  moreButtonEl.addEventListener("pointerdown", mountMoreTools);
  moreButtonEl.addEventListener("focus", mountMoreTools);
}

// --- Keyboard shortcuts overlay -----------------------------------------------
const shortcutsPageEl = document.querySelector<HTMLElement>("#shortcuts-page");
if (shortcutsPageEl) {
  let shortcutsPromise: Promise<ShortcutsOverlay> | undefined;
  const shortcuts = (): Promise<ShortcutsOverlay> =>
    (shortcutsPromise ??= import("./ui/ShortcutsOverlay").then(
      ({ ShortcutsOverlay: Overlay }) => new Overlay(shortcutsPageEl)
    ));
  document
    .querySelector<HTMLElement>("#shortcuts-link")
    ?.addEventListener("click", () => {
      void shortcuts().then((overlay) => overlay.open());
    });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "?") return;
    const target = e.target as HTMLElement | null;
    // Don't hijack typing (e.g. the search box).
    if (
      target &&
      (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable)
    ) {
      return;
    }
    e.preventDefault();
    void shortcuts().then((overlay) => overlay.toggle());
  });
}

// --- Video clips ----------------------------------------------------------------
// Records a playback as a captioned video (ClipRecorder.ts, loaded on first
// use): the story card's Save video, and the More menu's for the layer on
// screen from the month on screen. Recording stops when the playback does, at
// its end or when the reader pauses, and the file downloads.
/** The layer's part of a clip's caption: what it measures, and its source. */
function clipLayerCaption() {
  const layer = LAYERS[currentLayer];
  const spec = LEGENDS[currentLayer];
  const dataset = layer.dataset;
  return {
    layerId: currentLayer,
    measures: spec.measures,
    legend:
      spec.kind === "classes"
        ? undefined
        : {
            measures: spec.measures,
            stops: spec.stops,
            ticks: legendTicks(currentLayer),
          },
    cite: dataset
      ? `NASA GIBS · ${dataset.shortName}${dataset.doi ? ` · doi:${dataset.doi}` : ""}`
      : `NASA GIBS · ${layer.wmsLayer}`,
  };
}

let clipBusy = false;
// The shot line and whether the tour being recorded has started. The scene
// player fills these in; the tour recorder reads them.
let shotCaption = "";
let tourStarted = false;
let resolveTourEnd: (() => void) | undefined;

function finishTour(): void {
  const resolve = resolveTourEnd;
  resolveTourEnd = undefined;
  resolve?.();
}

function nextTourEnd(): Promise<void> {
  return new Promise((resolve) => {
    resolveTourEnd = resolve;
  });
}

function clipApp(): ClipContext {
  return {
    source: renderer.domElement,
    onFrame: (draw) => {
      frameHooks.add(draw);
      return () => frameHooks.delete(draw);
    },
    ...clipLayerCaption(),
    month: () => months[currentIndex],
    monthLabel: () =>
      formatTimelineLabel(LAYERS[currentLayer], months[currentIndex]),
    isPlaying: () => playing,
    playbackEnded: nextPlaybackEnd,
    announce: (message) => announcer.announce(message),
    toast: (message) => errorToast.show(message),
    version: __APP_VERSION__,
  };
}

function saveClip(subject: ClipSubject): Promise<void> {
  if (clipBusy) return Promise.resolve();
  clipBusy = true;
  timelineEl?.classList.add("is-recording");
  return import("./ui/ClipRecorder")
    .then(
      (clip) => clip.saveClip(clipApp(), subject),
      () =>
        errorToast.show(
          "Couldn't load the video recorder. Check the connection and try again."
        )
    )
    .finally(() => {
      clipBusy = false;
      timelineEl?.classList.remove("is-recording");
    });
}

/** Play the tour from the start and record it. Cancel saves nothing. */
function recordStoryTour(
  story: Story,
  replay: () => void,
  signal: AbortSignal
): Promise<void> {
  if (clipBusy || signal.aborted) return Promise.resolve();
  clipBusy = true;
  tourStarted = false;
  resolveTourEnd = undefined;
  timelineEl?.classList.add("is-recording");
  const onAbort = () => stopStoryMotion();
  signal.addEventListener("abort", onAbort);
  return import("./ui/ClipRecorder")
    .then(
      (clip) =>
        clip.saveTour(
          {
            ...clipApp(),
            isPlaying: () => tourStarted,
            playbackEnded: nextTourEnd,
            line: () => shotCaption,
            signal,
          },
          {
            title: story.title,
            subtitle: plainLayerName(story.layer),
            slug: story.id,
            play: replay,
          }
        ),
      () =>
        errorToast.show(
          "Couldn't load the video recorder. Check the connection and try again."
        )
    )
    .finally(() => {
      signal.removeEventListener("abort", onAbort);
      clipBusy = false;
      tourStarted = false;
      timelineEl?.classList.remove("is-recording");
    });
}

document
  .querySelector<HTMLElement>("#clip-link")
  ?.addEventListener("click", () => {
    void saveClip({
      title: plainLayerName(currentLayer),
      slug: currentLayer,
      play: () => {
        timeSlider?.pause();
        timeSlider?.play();
      },
    });
  });

// --- Stories -------------------------------------------------------------------
// Curated time-lapses (lib/stories.ts) play as one eased spline
// (lib/scenes.ts, loaded with the player). The month, the layer, and the
// card caption change when the camera arrives on a shot. A first visit
// autoplays through the same runStory path. A shared `#story=…` link plays
// its story once the first imagery is up. The card, the scenes, and the
// player load only then, so they cost the entry chunk nothing.
const storiesEl = document.querySelector<HTMLElement>("#stories");
if (storiesEl) {
  // Overlays a story switched on, to switch back off when story mode ends.
  let storyOverlays: string[] = [];
  let scenePlayback:
    | {
        stop(): void;
        pause(): void;
        resume(): void;
        skip(): boolean;
        interrupt(): void;
        readonly paused: boolean;
        readonly ended: boolean;
      }
    | undefined;
  let sceneToken = 0;
  // A moving tour holds each month until a shot arrives, then pauses when
  // the spline ends so a saved video covers the flight and then stops.
  // Reduced motion keeps the ordinary month-by-month playback.
  const TOUR_MONTH_HOLD_MS = 600_000;
  let tourClock = false;
  let tourStop = 0;
  let lookBeforeScene: LookId | undefined;
  const dropScene = (): void => {
    sceneToken += 1;
    scenePlayback?.stop();
    scenePlayback = undefined;
    atlasStory = false;
  };
  stopStoryMotion = () => {
    dropScene();
    timeSlider?.pause();
    endFlight();
  };
  const restoreSceneLook = (): void => {
    if (lookBeforeScene === undefined) return;
    const previous = lookBeforeScene;
    lookBeforeScene = undefined;
    if (previous === currentLook) return;
    void looksReady?.then(() => applyLook?.(previous));
  };
  /** Apply a spline that landed during the call, before the render loop. */
  const landSpline = (): void => {
    const landed = flyer.takeGaze();
    if (landed) {
      gazePitch = clampPitch(landed.pitch);
      gazeHeading = wrapHeading(landed.heading);
      adoptFlyerNadir();
    }
    enforceCameraLimits();
    flyer.takeDone()?.();
  };
  /**
   * Tuck the dashboard while a story card is on screen. The welcome flight
   * has no story card, so it keeps the search field and the layer list.
   * Pausing stays tucked. The tour ending, or Exit, puts the panels back
   * exactly as they were.
   */
  const setTourCinema = (on: boolean): void => {
    const root = document.documentElement;
    if (on) root.dataset.tourCinema = "1";
    else delete root.dataset.tourCinema;
    if (!on) return;
    const active = document.activeElement;
    if (!(active instanceof HTMLElement)) return;
    if (
      !active.closest(
        ".toolbar, .actions, .search, .tilt-dock, .place-insights, .near-here, .probe, .answer-card, .entity-card"
      )
    ) {
      return;
    }
    document
      .querySelector<HTMLButtonElement>(
        '.stories__card:not([hidden]) button[title="Leave this tour"]'
      )
      ?.focus();
  };
  /** Fly a story's scene and play its months. Does not retire the welcome card. */
  const runStory = (story: Story): void => {
    dropScene();
    tourClock = false;
    if (document.querySelector(".stories__card:not([hidden])")) {
      setTourCinema(true);
    }
    // A recording waits until this play has actually started, not until a
    // shot from the tour we just stopped reports in.
    tourStarted = false;
    atlasStory = true;
    const token = sceneToken;
    // A story is its own view. Leaving a searched place in the hash would
    // reopen that chart on top of the story the link claims to play.
    clearSharedSearch();
    timeSlider?.pause();
    endFlight();
    void import("./scene/playScene").then(({ playScene }) => {
      if (token !== sceneToken) return;
      scenePlayback = playScene(story, {
        reduceMotion,
        caption: (text) => {
          shotCaption = text;
          storyCard?.setCaption(text);
        },
        shot: (index, count) => {
          tourStarted = true;
          storyCard?.setTourShot(index, count);
        },
        done: () => {
          if (!reduceMotion) timeSlider?.pause();
          finishTour();
        },
        phase: (phase) => {
          storyCard?.setPlayback(phase);
          if (phase === "ended") setTourCinema(false);
          if (phase === "paused") timeSlider?.pause();
          if (phase === "playing" && tourClock) {
            timeSlider?.resumeHold(tourStop, TOUR_MONTH_HOLD_MS);
          }
        },
        restore: restoreSceneLook,
        applyBeat: (playing, beat, index) => {
          if (currentLayer !== beat.layers.base) {
            switchLayer(beat.layers.base, { fromStory: true });
          } else if (index === 0) {
            closeProbe?.();
            compareControls?.exit();
          }
          for (const id of beat.layers.overlays ?? []) {
            if (toolbar?.press(id, true)) storyOverlays.push(id);
          }
          if (beat.look !== currentLook) {
            if (lookBeforeScene === undefined) lookBeforeScene = currentLook;
            installLooks();
            const next = beat.look;
            void looksReady?.then(() => applyLook?.(next));
          }
          const month = nearestMonthIndex(months, beat.time);
          if (index === 0) {
            const from = nearestMonthIndex(months, playing.from);
            const to = nearestMonthIndex(months, playing.to);
            tourStop = to;
            tourClock = !reduceMotion;
            // A moving tour keeps the play button on, and moves the month
            // itself when a shot arrives. Seeking later would pause it, and
            // a saved video ends on a pause.
            timeSlider?.playRange(
              from,
              to,
              reduceMotion ? undefined : TOUR_MONTH_HOLD_MS
            );
          }
          if (!reduceMotion) timeSlider?.showMonth(month);
          scheduleHashSync();
        },
        playPath: (cue, onTime) => {
          restoreNadirCamera();
          flyer.flyPath(
            cue.frames.map((frame) => ({
              lat: frame.lat,
              lon: frame.lon,
              alt: EARTH_RADIUS + frame.alt,
              pitch: frame.pitch,
              heading: frame.heading,
            })),
            cue.duration,
            {
              knots: cue.knots,
              clock: "ease-in-out",
              onProgress: onTime,
              onDone: cue.onDone,
            }
          );
          if (!flyer.isFlying) landSpline();
        },
        holdPath: (held) => flyer.holdPath(held),
        seekPath: (seconds) => {
          flyer.seekPath(seconds);
          if (!flyer.isFlying) landSpline();
        },
        fly: (cue) => {
          // A scene cue is already a camera angle, same as a share-link camera.
          flyToView(
            cue.lat,
            cue.lon,
            EARTH_RADIUS + cue.alt,
            cue.duration,
            { pitch: cue.tilt, heading: cue.heading },
            cue.onDone,
            cue.easing
          );
        },
      });
    });
  };
  const handlers: StoryCardHandlers = {
    save: (story, replay) =>
      saveClip({
        title: story.title,
        subtitle: plainLayerName(story.layer),
        slug: story.id,
        play: replay,
      }),
    record: (story, replay, signal) => recordStoryTour(story, replay, signal),
    announce: (message) => announcer.announce(message),
    pause: () => {
      if (!scenePlayback || scenePlayback.ended) return;
      if (scenePlayback.paused) scenePlayback.resume();
      else scenePlayback.pause();
    },
    skip: () => {
      scenePlayback?.skip();
    },
    play: (story) => {
      dismissIntro();
      runStory(story);
    },
    end: () => {
      setTourCinema(false);
      stopStoryMotion();
      for (const id of storyOverlays) toolbar?.press(id, false);
      storyOverlays = [];
      syncAtlasBorders();
      scheduleHashSync();
    },
  };
  let loadingCard: Promise<StoryCard | undefined> | undefined;
  const storyStatusEl = storiesEl.querySelector<HTMLElement>("#stories-status");
  const storyStatusText = storyStatusEl?.querySelector<HTMLElement>(
    ".stories__load-text"
  );
  const storyStatusRetry = storyStatusEl?.querySelector<HTMLButtonElement>(
    "#stories-status-retry"
  );
  let storyStatusTimer: ReturnType<typeof setTimeout> | undefined;
  let storyStatusRetryAction: (() => void) | undefined;
  const hideStoryStatus = (): void => {
    clearTimeout(storyStatusTimer);
    if (storyStatusEl) storyStatusEl.hidden = true;
  };
  const showStoryStatus = (
    kind: "loading" | "error",
    retry?: () => void
  ): void => {
    if (!storyStatusEl || !storyStatusText || !storyStatusRetry) return;
    clearTimeout(storyStatusTimer);
    storyStatusText.textContent =
      kind === "loading"
        ? "Loading story…"
        : "Couldn't load the story. Check your connection and try again.";
    storyStatusRetry.hidden = kind !== "error";
    storyStatusRetryAction = retry;
    storyStatusEl.hidden = false;
  };
  storyStatusRetry?.addEventListener("click", () => {
    const retry = storyStatusRetryAction;
    hideStoryStatus();
    retry?.();
  });
  const withCard = (use: (card: StoryCard) => void): void => {
    hideStoryStatus();
    // The card is its own chunk. A fast load should not flash a panel, but a
    // slow one must not leave the corner blank.
    if (!storyCard) {
      storyStatusTimer = setTimeout(() => showStoryStatus("loading"), 200);
    }
    loadingCard ??= import("./ui/StoryCard").then(
      ({ StoryCard: Card }) => {
        hideStoryStatus();
        return (storyCard = new Card(storiesEl, handlers));
      },
      () => {
        loadingCard = undefined; // the next ask tries again
        showStoryStatus("error", () => withCard(use));
        errorToast.show(
          "Couldn't load the stories. Check the connection and try again."
        );
        return undefined;
      }
    );
    void loadingCard.then((card) => {
      if (!card) return;
      hideStoryStatus();
      use(card);
    });
  };

  playStory = (id) => {
    dismissIntro();
    withCard((card) => card.showById(id));
  };
  // Search asks for a story by id. Same path as a view card: retire the intro.
  openStory = playStory;

  presentEvent = (event) => {
    if (!event.storyId) {
      seekEvent(event);
      return;
    }
    const storyId = event.storyId;
    withCard((card) => {
      if (!card.showById(storyId)) seekEvent(event);
    });
  };
  document
    .querySelector<HTMLElement>("#stories-link")
    ?.addEventListener("click", () => {
      dismissIntro();
      withCard((card) => card.show(0));
    });

  const intro = document.querySelector<HTMLElement>("#intro");
  const introCaption = intro?.querySelector<HTMLElement>(".intro__caption");
  const introSkip = intro?.querySelector<HTMLButtonElement>("#intro-skip");
  let welcomeAutoplayed = false;
  introSkip?.addEventListener("click", () => {
    const skippedAutoplay = welcomeAutoplayed;
    // The story rests near 16 degrees. On a phone that tilt folds the dock
    // on every frame, so Stop lands the globe flat, the way a later visit does.
    dismissIntro({ flattenPhone: true });
    // The tour has already stepped into older months. Stopping it means
    // "show me now": the newest published month.
    timeSlider?.seek(months.length - 1);
    if (skippedAutoplay) track("story_autoplay_skip");
  });
  intro
    ?.querySelectorAll<HTMLButtonElement>(".intro__example")
    .forEach((button) => {
      button.addEventListener("click", () => {
        const id = button.dataset.example;
        if (!id) return;
        dismissIntro();
        track("example_search_tap", { example: id });
        record("search");
        void import("./ui/welcomeExamples").then(
          ({ runWelcomeExample }) => {
            runWelcomeExample(id, {
              ...comparisonHost(),
              playStory,
            });
          },
          (err) => console.warn("RoamingEye: example search failed", err)
        );
      });
    });
  // A grab on the globe stops the welcome flight. The card stays, so the
  // examples are still one tap away, and the globe is theirs.
  canvas.addEventListener("pointerdown", () => {
    if (intro?.hidden !== false) return;
    stopStoryMotion();
  });
  onTourInterrupted = () => {
    if (!scenePlayback || scenePlayback.ended) return;
    scenePlayback.interrupt();
    if (!reduceMotion) timeSlider?.pause();
  };

  // A returning visitor has a session. A shared link has a hash or a query.
  // Either skips the welcome (lib/firstVisit.ts).
  const offerWelcome = shouldOfferWelcome({
    welcomed: storiesWelcomed(),
    hasSessionLayer: storedSession.layer !== undefined,
    hash: window.location.hash,
    search: window.location.search,
  });
  const placeIfWelcome = (): void => {
    if (intro?.hidden === false) placeWelcome();
  };
  window.addEventListener("resize", placeIfWelcome);
  afterFirstLoad.push(() => {
    const story = initialView.story;
    if (story) withCard((card) => card.showById(story));
    else if (offerWelcome && intro && introCaption && introSkip) {
      const mode = reduceMotion ? "still" : "playing";
      introCaption.textContent = introCaption.dataset[mode] ?? "";
      const label = introSkip.dataset[mode];
      if (label) introSkip.textContent = label;
      document.getElementById("app")?.classList.add("is-welcome");
      markStoriesWelcomed();
      showTimeHint();
      intro.hidden = false;
      // After the card is shown: while it was hidden it had no height, so a
      // measurement then could not see it covering the actions.
      placeWelcome();
      if (introCaption.textContent)
        announcer.announce(introCaption.textContent);
      if (!reduceMotion) {
        welcomeAutoplayed = true;
        track("story_autoplay_start");
        void import("./lib/stories").then(({ storyById }) => {
          const welcome = storyById(WELCOME_STORY_ID);
          if (welcome && intro.hidden === false) runStory(welcome);
        });
      }
    } else {
      // A shared link or a return visit can already be zoomed in. The
      // welcome path asks again when the card closes.
      syncNearHere();
    }
  });
}

// --- Uncaught-error surface -----------------------------------------------------
// Failures must be visible in the field, not just in the console. Expected
// noise (aborted fetches from scrubbing/typing fast) is filtered out.
// (errorToast is constructed early, up by the overlays, so the geolocation
// overlay can report a denied permission through it.)
window.addEventListener("error", (e) => {
  if (isBenignGlobeError(e.error) || isBenignGlobeError(e.message)) return;
  errorToast.show(`Something went wrong: ${e.message}`);
});
window.addEventListener("unhandledrejection", (e) => {
  if (isBenignGlobeError(e.reason)) return;
  // Offline fast-fails are expected while disconnected: the banner below
  // already tells that story; a toast per background prefetch would be spam.
  if (e.reason instanceof OfflineError) return;
  const message =
    e.reason instanceof Error ? e.reason.message : String(e.reason);
  errorToast.show(`Something went wrong: ${message}`);
});

// --- Connectivity awareness ------------------------------------------------------
// Field connectivity churns (trains, planes, remote sites). While offline the
// fetch layer fast-fails (see lib/net.ts OfflineError) and a quiet banner says
// why nothing new is loading; on reconnect the banner drops and the current
// view refreshes itself: failed months aren't cached, so a refreshGlobe()
// genuinely refetches.
// The `role="status"` root stays rendered and empty; the pill is what gets
// inserted. Toggling `hidden` on the region itself was silent to assistive
// technology: a `display: none` live region is outside the accessibility
// tree, and the banner's text never changed after construction, so going
// offline mutated nothing a screen reader could announce.
const offlineBanner = document.createElement("div");
offlineBanner.className = "offline-banner";
offlineBanner.setAttribute("role", "status");
document.body.appendChild(offlineBanner);

const offlineBannerPill = document.createElement("span");
offlineBannerPill.className = "offline-banner__pill";
offlineBannerPill.textContent = "Offline: showing last loaded imagery";

function setOfflineBannerShown(shown: boolean): void {
  // Guard: re-appending an identical node would re-announce it.
  if (shown === offlineBannerPill.isConnected) return;
  if (shown) offlineBanner.appendChild(offlineBannerPill);
  else offlineBannerPill.remove();
}

window.addEventListener("offline", () => {
  setOfflineBannerShown(true);
});
window.addEventListener("online", () => {
  setOfflineBannerShown(false);
  refreshGlobe();
  if (studyRegion.active) studyRegion.setMonth(months[currentIndex]);
});
if (!isOnline()) setOfflineBannerShown(true);

// --- WebGL context loss/recovery ---------------------------------------------
// A GPU reset, driver update, or aggressive mobile backgrounding can kill the
// context mid-session. preventDefault() on `lost` tells the browser we intend
// to handle restoration; three.js re-uploads GPU resources on `restored`, and
// a refreshGlobe() re-drives the texture pipeline for the current view.
canvas.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  setStatus("Graphics context lost: recovering…");
});
canvas.addEventListener("webglcontextrestored", () => {
  setStatus("");
  refreshGlobe();
});

// --- Adaptive resolution -------------------------------------------------------
// Weak GPUs (old lab machines, software rendering) can't hold 60 fps at full
// devicePixelRatio. Measure FPS over ~2 s windows and trade resolution for
// interactivity (pure decision logic in lib/perf.ts).
const MAX_PIXEL_RATIO = Math.min(window.devicePixelRatio, 2);
let fpsWindowStart = performance.now();
let fpsFrames = 0;
let lastFrameAt = performance.now();
let quickStepAt = 0;
const recentFrameMs: number[] = [];
function adaptResolution(now: number): void {
  const frameMs = now - lastFrameAt;
  lastFrameAt = now;
  // Ignore a hidden-tab gap. That is not the GPU.
  if (frameMs > 0 && frameMs < 500) {
    recentFrameMs.push(frameMs);
    if (recentFrameMs.length > 12) recentFrameMs.shift();
  }
  // One early step, then the 2 s window owns the rest. Stepping on every
  // short hitch walks the ratio to the floor during boot and never climbs
  // back, because a recovered 30 fps sits inside the hold band.
  const quick =
    now - quickStepAt < 2000
      ? renderer.getPixelRatio()
      : nextPixelRatioForFrames(renderer.getPixelRatio(), recentFrameMs);
  if (quick !== renderer.getPixelRatio()) {
    quickStepAt = now;
    recentFrameMs.length = 0;
    renderer.setPixelRatio(quick);
    syncRendererSize();
    fpsWindowStart = now;
    fpsFrames = 0;
    return;
  }
  fpsFrames++;
  const elapsed = now - fpsWindowStart;
  if (elapsed < 2000) return;
  const fps = (fpsFrames * 1000) / elapsed;
  fpsWindowStart = now;
  fpsFrames = 0;
  const current = renderer.getPixelRatio();
  const target = nextPixelRatio(current, fps, undefined, MAX_PIXEL_RATIO);
  if (target !== current) {
    renderer.setPixelRatio(target);
    // Same css size the camera was fitted to. A raw innerWidth/innerHeight
    // here can disagree with the visual viewport and stretch the limb.
    syncRendererSize();
  }
}

// The scene, then a look when one is selected. Natural draws the scene and
// stops, so the extra pass is not run and its chunk stays unloaded.
function drawScene(): void {
  syncShotFrame();
  applyPhoneGlobeShift();
  const draw = (gl: WebGLRenderer): void => {
    if (compare.showing) {
      compare.renderSplit(gl, scene, camera, [hdTiles.object]);
    } else {
      gl.render(scene, camera);
    }
  };
  if (presentLook) presentLook(draw);
  else draw(renderer);
}

let looksReady: Promise<void> | null = null;
let applyLook: ((id: LookId) => void) | null = null;
let setCinematic: ((on: boolean) => void) | null = null;
let openLookPicker: (() => void) | null = null;
function installLooks(): void {
  if (looksReady) return;
  const host = document.querySelector<HTMLElement>(
    ".toolbar__fold--settings .toolbar__list"
  );
  looksReady = import("./fx/mountLooks").then(({ mountLooks }) => {
    const handle = mountLooks({
      renderer,
      host,
      initial: currentLook,
      cinematic: cinematicOn,
      announce: (message) => announcer.announce(message),
      onChange: (id, cine) => {
        currentLook = id;
        cinematicOn = cine;
        setFootage(id !== "natural");
        const active = id !== "natural" || cine;
        presentLook = active ? (draw) => handle.present(draw) : null;
        scheduleHashSync();
      },
    });
    applyLook = (id) => handle.applyLook(id);
    setCinematic = (on) => handle.setCinematic(on);
    openLookPicker = () => handle.openPicker();
    const active = currentLook !== "natural" || cinematicOn;
    presentLook = active ? (draw) => handle.present(draw) : null;
  });
}

// City-zoom names (neighbourhoods, roads, parks, water). The module stays
// out of the entry chunk until the camera is close enough to need it.
type CityCartography = {
  update(
    view: {
      camera: PerspectiveCamera;
      lat: number;
      lon: number;
      pitchDeg: number;
      viewportWidthPx: number;
      viewportHeightPx: number;
    } | null
  ): void;
};
let cityCartography: CityCartography | null = null;
let cityCartographyBoot: Promise<void> | null = null;

function updateCityCartography(): void {
  if (camera.position.length() > 1.05) {
    cityCartography?.update(null);
    return;
  }
  if (!cityCartographyBoot) {
    cityCartographyBoot = import("./scene/cityLabels/CityLabelLayer")
      .then(({ CityLabelLayer }) => {
        cityCartography = new CityLabelLayer();
      })
      .catch((err: unknown) => {
        console.warn("RoamingEye: city labels failed to load", err);
        cityCartographyBoot = null;
      });
  }
  const aim = aimLatLon();
  void cityCartographyBoot.then(() => {
    cityCartography?.update({
      camera,
      lat: aim.lat,
      lon: aim.lon,
      pitchDeg: gazePitch,
      viewportWidthPx: window.innerWidth,
      viewportHeightPx: window.innerHeight,
    });
  });
}

// --- Render loop ------------------------------------------------------------
// Set while a close view has hidden the HD-tile patches so the terrain drape
// can show. Cleared by restoring the toolbar's own on/off choice.
let hdHeldForDrape = false;
let todayHeld = false;
let atmosphereHeldForClose = false;
const timer = new Timer();
let signalledReady = false;
let wasFlying = false;
const renderFrame = (): void => {
  timer.update();
  // A stalled frame (imagery, a screenshot, a hidden tab) must not skip a
  // tour. A quarter-second is enough for a slow machine and short of a shot.
  const delta = Math.min(Math.max(0, timer.getDelta()), 0.25);
  restoreNadirCamera();
  flyer.update(delta);
  const flown = flyer.takeGaze();
  if (flown) {
    gazePitch = clampPitch(flown.pitch);
    gazeHeading = wrapHeading(flown.heading);
    adoptFlyerNadir();
  }
  // Follow moves the camera here, before OrbitControls reads that position.
  liveFrame?.();
  // A flight owns the camera. A wheel glide coasts only once the flight
  // has handed it back; the controls update below adopts the new altitude.
  if (flyer.isFlying) zoomTarget = null;
  else tickAltitudeZoom(delta);
  const aim = vector3ToLatLng(camera.position);
  // Drag speed follows the camera altitude, so the ground under the cursor
  // tracks the drag at street-level zoom and orbit alike.
  controls.rotateSpeed = rotateSpeedForDistance(
    camera.position.length(),
    aim.lat
  );
  if (!flyer.isFlying) controls.update(); // flyer drives the camera while active
  // A flight owns the camera. Otherwise a thrown globe coasts on from here.
  if (flyer.isFlying) momentum.stop();
  else momentum.tick(performance.now());
  // OrbitControls only knows a spherical floor. Push back out to the ground
  // under this latitude, and pull the clip planes in so a street view is not
  // sliced off by the orbital near plane.
  enforceCameraLimits();
  // Flights move the camera without OrbitControls events: sync the shareable
  // hash once when a fly-to lands.
  if (wasFlying && !flyer.isFlying) {
    endFlight(); // landed: re-assert the drawer's hold on the drag if armed
    // A grab cancels the flight. A tour that landed on its own does not.
    if (flyer.takeInterrupted()) onTourInterrupted?.();
    scheduleHashSync();
    syncNearHere();
  }
  // A finished flight may start an orbit. Read it after the landing gaze is on.
  flyer.takeDone()?.();
  if (orbitArmed && !orbitPending && !flyer.isFlying) setOrbitArmed(false);
  wasFlying = flyer.isFlying;
  highlight.update(
    camera.position.length(),
    renderer.domElement.clientHeight || window.innerHeight,
    camera.fov,
    camera.position
  );
  frameComparePins(camera);
  // City dots follow the photograph on screen. Inside the science sphere,
  // or once that sphere has stopped drawing, the photograph is the ellipsoid.
  const cityAnchor =
    camera.position.length() < 1 || terrainDrawn ? "terrain" : "sphere";
  for (const overlay of overlays)
    overlay.update?.(camera, window.innerHeight, gazePitch, cityAnchor);
  updateCityCartography();
  // Up close the month is draped on the terrain, so the sphere must not
  // cover it. The mesh stays in the scene for the orbital photo. Hover,
  // probe, and region drawing use the ground pick, not this mesh. HD tiles
  // are sphere patches and would hide the relief, so they step aside for
  // the drape and return to whatever the toolbar asked.
  const groundAim = aimLatLon();
  const scienceDraped =
    terrainGlobe?.update(
      compare.showing,
      !overlayState.has("hd"),
      zoomTarget,
      gazePitch,
      geodeticLatitude(groundAim.lat),
      groundAim.lon
    ) ?? false;
  earth.material.colorWrite = !scienceDraped && !photoBase;
  earth.material.depthWrite = !scienceDraped && !photoBase;
  terrainDrawn = scienceDraped || photoBase;
  compareShowing = compare.showing;
  if (scienceDraped || photoBase) {
    hdTiles.object.visible = false;
    hdHeldForDrape = true;
  } else if (hdHeldForDrape) {
    hdTiles.object.visible = overlayState.has("hd");
    hdHeldForDrape = false;
  }
  // Today's Earth is a sphere of tiles, same as the HD patches. Step it
  // aside for the terrain drape and for a month comparison, then put it
  // back to whatever the toolbar asked for.
  const cover = terrainGlobe?.dataCover ?? 1;
  const photo = atlasPhotoView({
    todayEarth: todayEarthOn,
    dataCover: cover,
    wasPhoto: atlasPhoto,
  });
  const photoChanged = photo !== atlasPhoto;
  atlasPhoto = photo;
  // The month has faded, so the dock names the photo and drops the green
  // scale. Today's Earth and a live command keep the names they already set.
  const satellite = photo && !photoBase && !compare.showing && !todayEarthOn;
  if (satellite !== satelliteDock) {
    satelliteDock = satellite;
    if (satellite) timeSlider?.pause();
    legend?.setSatelliteView(satellite);
    if (!photoBase && !todayEarthOn) {
      layerSelector?.setStandIn(satellite ? "Satellite photo" : null);
    }
    updateProvenance();
  }
  if (atlasStory) atlasWasInStory = true;
  else if (atlasWasInStory || photoChanged) {
    atlasWasInStory = false;
    syncAtlasBorders();
  }
  // A live command keeps the daily photo up even when the camera is close
  // enough to drape. Hiding it there left a blurry base under the marks.
  const holdToday = (scienceDraped && !photoBase) || compare.showing;
  if (holdToday) {
    liveToday.object.visible = false;
    todayHeld = true;
  } else if (todayHeld || photoBase) {
    liveToday.object.visible = overlayState.has("today-earth");
    todayHeld = false;
  }
  // The glow is a shell around the globe. Inside it, the back faces cover
  // the whole view. Step aside up close and return to the toolbar's choice.
  if (camera.position.length() < ATMOSPHERE_HIDE_AT) {
    if (atmosphereOverlay.object.visible) atmosphereHeldForClose = true;
    atmosphereOverlay.object.visible = false;
  } else if (atmosphereHeldForClose) {
    atmosphereOverlay.object.visible = overlayState.has("atmosphere");
    atmosphereHeldForClose = false;
  }
  // HD tiles only ever stream the live month, so a comparison suppresses them
  // on both sides and both months render from their own full-globe texture :
  // a like-for-like split (see CompareController.renderSplit).
  drawScene();
  // Read the drawing buffer while it is still this frame's (a clip recording).
  // drawScene has already applied the look, so the clip gets that frame.
  for (const draw of frameHooks) draw();

  if (!signalledReady) {
    signalledReady = true;
    // The globe is already drawing. The ready flag waits for the More-menu
    // rows, which live in their own chunks, so a test that opens the menu
    // on the first tick still finds the export and theme buttons.
    void moreToolsReady.then(
      () => {
        window.__APP_READY__ = true;
      },
      () => {
        window.__APP_READY__ = true;
      }
    );
  }
  adaptResolution(performance.now());
};
const moreToolsReady = Promise.all([
  mountThemeToggle(),
  mountExport(),
  drawerReady,
]);
document
  .querySelector(".toolbar__fold--settings")
  ?.addEventListener("toggle", () => installLooks(), { once: true });
document.querySelector("#look-link")?.addEventListener("click", () => {
  installLooks();
  void looksReady?.then(() => openLookPicker?.());
});
if (currentLook !== "natural" || cinematicOn) installLooks();
renderer.setAnimationLoop(renderFrame);
window.__RENDER_ACTIVE__ = true;
if (initialView.camera) requestAnimationFrame(() => applyGaze());

// Stars, the scattering limb, and filmic grading load after this first frame.
requestAnimationFrame(() => {
  void import("./scene/skyBoot")
    .then(({ bootSky }) => {
      bootSky({
        scene,
        renderer,
        atmosphere: atmosphereOverlay.object,
        scienceOnTerrain: () => terrainGlobe?.scienceDraped === true,
      });
    })
    .catch((err: unknown) => {
      console.warn("RoamingEye: sky failed to load", err);
    });
});
// Read-only GPU-resource counters for the soak e2e (see e2e/soak.spec.ts):
// un-disposed textures/geometries survive GC and accumulate until the WebGL
// context dies, so the leak canary watches the renderer's own bookkeeping.
window.__RENDERER_STATS__ = () => ({
  textures: renderer.info.memory.textures,
  geometries: renderer.info.memory.geometries,
});

// Pageview is scheduled after the globe is already running. With the shipped
// config (Cloudflare selected, no beacon token) this returns immediately.
pageview();

// Pause rendering while the tab is hidden: no reason to burn GPU/battery on
// a globe nobody can see. Data work (freshness probe, in-flight sampling) is
// untouched; only drawing stops. The timer resets on resume so the hidden gap
// never lands as one giant delta (which would teleport an in-flight flight).
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    renderer.setAnimationLoop(null);
    window.__RENDER_ACTIVE__ = false;
  } else {
    timer.reset();
    // Restart the FPS window too. The hidden gap must not read as low FPS.
    fpsWindowStart = performance.now();
    fpsFrames = 0;
    lastFrameAt = fpsWindowStart;
    quickStepAt = 0;
    recentFrameMs.length = 0;
    renderer.setAnimationLoop(renderFrame);
    window.__RENDER_ACTIVE__ = true;
  }
});

// --- Resize handling --------------------------------------------------------
const onViewportChange = (): void => {
  if (window.matchMedia("(max-width: 540px)").matches) {
    requestAnimationFrame(() => fitMobileGlobeInChrome());
    return;
  }
  syncRendererSize();
  syncMobileViewOffset();
};
window.addEventListener("resize", onViewportChange);
window.visualViewport?.addEventListener("resize", onViewportChange);

// --- Helpers ----------------------------------------------------------------
/**
 * The status row doubles as the timeline's resting caption. Transient text
 * (loading, failures) wins while it lasts; the moment it clears, the row goes
 * back to saying how current the layer actually is: see ui/dataCurrency.ts
 * for why the silence there was read as a fault.
 */
function setStatus(text: string): void {
  if (!statusEl) return;
  if (!text && todayEarthOn) {
    const next =
      todayEarthHeard && !todayEarthDay
        ? "No recent photo. The usual map is showing."
        : "One recent day of satellite colour.";
    if (statusEl.textContent !== next) statusEl.textContent = next;
    if (statusEl.title !== "") statusEl.title = "";
    delete statusEl.dataset.currency;
    delete statusEl.dataset.transient;
    return;
  }
  const note = dataCurrencyNote(
    LAYERS[currentLayer],
    months[months.length - 1],
    utcYearMonth()
  );
  const next = text || note.text;
  // The row is aria-live: rewriting identical text re-announces it, and this
  // runs on every settled imagery load (i.e. every scrub).
  if (statusEl.textContent !== next) statusEl.textContent = next;
  const detail = text ? "" : note.detail;
  if (statusEl.title !== detail) statusEl.title = detail;
  // The status dot: green when the record is as new as the product can be,
  // amber for a publication delay, none while transient text holds the row.
  // `data-transient` is that same split for CSS: loading and failures need
  // a readable line, including on the phone dock that hides the resting note.
  const currency = text ? "" : note.fresh ? "fresh" : "delayed";
  if (currency) statusEl.dataset.currency = currency;
  else delete statusEl.dataset.currency;
  if (text) statusEl.dataset.transient = "1";
  else delete statusEl.dataset.transient;
}
