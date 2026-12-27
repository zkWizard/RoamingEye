import {
  Group,
  Material,
  Mesh,
  PerspectiveCamera,
  Scene,
  Vector2,
  WebGLRenderer,
} from "three";
import { TilesRenderer } from "3d-tiles-renderer";
import {
  ImageOverlayPlugin,
  TerrariumMeshPlugin,
  XYZTilesOverlay,
} from "3d-tiles-renderer/plugins";
import {
  clearFlightTarget,
  currentFlightTarget,
  flightDestinationAltitudeM,
  metresAboveEllipsoid,
  minimumCameraDistance,
  nadirMetresPerPixel,
  obliqueMetresPerPixel,
  TERRAIN_SURFACE_SCALE,
  photoOverlayResolution,
  scienceOverlayResolution,
  studyBaseErrorTarget,
  studyPhotoResolution,
  terrainErrorTarget,
  terrainHeightScale,
  WGS84_EQUATORIAL_RADIUS_M,
} from "../lib/cameraZoom";
import {
  isOsmBuilding,
  sharpenTerrainMaterial,
  sharpenTerrainObject,
} from "./terrainTextureSharpen";
import { vector3ToLatLng } from "../lib/geo";
import { cityWarmUrls, flightTileUrls, imageryZoom } from "../lib/flightTiles";
import {
  closeUpImageryPriority,
  imageryRequestPriority,
} from "../lib/imageryPriority";
import { fetchTileWithFallback } from "../lib/tileFallback";
import {
  gibsMercatorLevels,
  gibsMercatorTemplate,
  gibsNativeMetresPerPixel,
} from "../lib/tiles";
import {
  CLOSE_PHOTO_ENTER_MPP,
  closeUpPhotoAltitude,
  closeUpPhotoWanted,
  scienceDrapeAfterPhoto,
  scienceHoldForLayer,
  scienceOverlayOpacity,
  scienceShouldDrape,
  sharpMonthOverTerrain,
  sphereStepsAside,
} from "../lib/terrainView";
import {
  closePhotoLoadFailed,
  closePhotoPaintedSharp,
  countInViewLoading,
  FOCUS_HINT_SETTLE_MS,
  FOCUS_HINT_SHOW_AFTER_MS,
  FOCUS_HINT_WAIT_COPY,
  photoStillSharpening,
} from "../lib/focusHint";
import { photoCoverReady } from "../lib/photoCover";
import { gibsTime, type LayerConfig, type YearMonth } from "../lib/timeline";
import {
  cityParseJobs,
  holdCoarseParent,
  keepCityPhotoStream,
  queueNeedsPump,
  shouldStreamTiles,
  zoomCacheLimits,
} from "./terrainQueue";
import { installSeaSeamFeather } from "./seaTileFeather";

interface PumpableQueue {
  items?: unknown[];
  currJobs?: number;
  tryRunJobs?: () => void;
}

/** Esri World Imagery: keyless global satellite base map. */
const BASE_IMAGERY_URL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
/** AWS Open Data Terrarium elevation tiles (keyless, global, zoom 0–15). */
const TERRARIUM_URL =
  "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png";

/**
 * The terrain sits just inside the unit globe, so the science sphere and every
 * overlay drawn at radius >= 1 stay above the highest summit (Everest is
 * ~0.0014 units). 0.4% is ~25 km. Height stays at true scale: exaggeration
 * past ~3× would push Everest through that shell.
 */
const TERRAIN_SCALE = TERRAIN_SURFACE_SCALE;
/** Esri World Imagery publishes zooms 0–19. `levels` is the count, not the max. */
const IMAGERY_LEVELS = 20;
/**
 * Tile downloads per server from orbit. The library default is 25, which
 * crowded out a chart the visitor opened on purpose. Four is enough for a
 * whole-Earth view; a city or a street raises it (HTTP/2 multiplexes, and
 * the per-host cap of six only applies to HTTP/1). A chart still pauses
 * the queue, because that sample is hundreds of requests on its own.
 */
const STREAM_JOBS_PER_ORIGIN = 4;
/** Parallel imagery fetches once the view is a city, then a street. */
const CITY_JOBS_PER_ORIGIN = 8;
const STREET_JOBS_PER_ORIGIN = 12;
/**
 * Screen-space error used until the first frame measures the view. The live
 * target tightens as the camera comes down ({@link terrainErrorTarget}); 6 px
 * from orbit is what kept a whole-disc refine from running forever.
 */
const TERRAIN_ERROR_TARGET = 6;
/**
 * Tiles traversed synchronously per frame. Orbit stays modest so a whole-disc
 * refine cannot hitch; a close view walks the neighbourhood quickly enough
 * that the next zoom level is requested in the same gesture.
 */
const TILES_PROCESSED_ORBIT = 12;
const TILES_PROCESSED_CITY = 24;
const TILES_PROCESSED_STREET = 36;
/** Back off after a drape swap fails so a dead matrix does not retry every frame. */
const SWAP_RETRY_MS = 4000;
/**
 * The draped month is not worth a single request once it is this faint, and
 * it is not rebuilt until it would actually be visible again. The gap stops
 * a camera sitting on the boundary from creating and deleting the overlay
 * every frame.
 */
const SCIENCE_FADE_OUT = 0.02;
const SCIENCE_FADE_IN = 0.08;
/** Matches 3d-tiles-renderer's LOADING state. An in-flight tile can still be aborted. */
const TILE_LOADING = 2;

interface ScienceRequest {
  key: string;
  url: string;
  levels: number;
  /** Ground metres per texel at the level the overlay is allowed to fetch. */
  nativeMetres: number;
  layerId: string;
}

interface InitializableOverlay extends XYZTilesOverlay {
  whenReady(): Promise<void> | null;
}

/**
 * Streamed photographic globe: Esri imagery draped over Terrarium terrain,
 * refined to the level the view needs.
 *
 * From orbit the NASA composite stays on the unit sphere (transparent no-data,
 * so oceans show this mesh). Up close the same month is added as a second
 * overlay on the mesh itself — the sphere would otherwise hide the relief and
 * sit a fraction off the coastline. Compare mode never drapes: the split is
 * the sphere texture swapped, and a draped month would paint both sides alike.
 *
 * Tiles are ECEF metres (Z north); the app's globe is unit-radius with +Y
 * north, so the group is scaled and turned −90° about X.
 */
export class TerrainGlobe {
  readonly object: Group;
  /** This frame the science sphere should not draw; the mesh is carrying the month. */
  scienceDraped = false;
  /**
   * Opacity of the sharp month while it should stay in front of the mesh.
   * Null leaves those tiles under the toolbar, the same as from orbit.
   */
  sharpMonthOpacity: number | null = null;
  /**
   * 1 while a data colour covers the view, 0 when the satellite photo does.
   * Coastlines follow this so they step aside on the plain photo.
   */
  dataCover = 1;
  /** Live marks are the subject, so the science colour stays off. */
  private photoOnly = false;
  /**
   * Close enough that a coarse month would smear. The satellite photo is
   * the ground, and the dock can say so.
   */
  closePhoto = false;
  /** True while a close photo is still arriving. Share reads this, not the hint. */
  photoSharpening = false;
  /** A drawn close-up is up, so the margin around it stays a photograph. */
  private studyBase = false;

  private readonly tiles: TilesRenderer;
  private readonly terrain: TerrariumMeshPlugin;
  private readonly imageOverlays: ImageOverlayPlugin;
  private readonly baseImagery: XYZTilesOverlay;
  /** Last satellite composite size actually applied. 0 until the overlay inits. */
  private photoResolution = 0;
  private readonly bufferSize = new Vector2();
  private desired: ScienceRequest | null = null;
  private science: XYZTilesOverlay | null = null;
  private scienceKey = "";
  private scienceReady = false;
  private swapChain: Promise<void> = Promise.resolve();
  private swapQueued = false;
  private retryAt = 0;
  private generation = 0;
  private sampling = false;
  /** The science overlay was removed because the view no longer needs it. */
  private scienceHeldBack = false;
  /**
   * Terrain tiles whose picture is in the scene. The globe shell stays up
   * until this is at least one, so a close view never opens onto the stars
   * while the month's tiles are still waiting for a connection.
   */
  private surfaceMeshes = 0;
  /** Resolution the live overlay was built at. 0 until one exists. */
  private scienceResolution = 0;
  /** Resolution the current view needs. Raised as the camera backs out. */
  private overlayResolution = 256;
  /** Distance on the previous frame, so a flight is not treated as settled. */
  private prevDistance = 0;
  /** When the mesh last refined. A moving camera does not refine every frame. */
  private lastStreamAt = 0;
  /** Tile prefetch and the service worker wait until the first sharp picture. */
  private picturesReady = false;
  /** performance.now() deadline while a zoom out is still letting the camera move. */
  private zoomOutHold = 0;
  private cacheArmed = false;
  private readonly prefetchQueue: string[] = [];
  private prefetchActive = 0;
  private readonly prefetched = new Set<string>();
  private previewPrefetchKey = "";
  /** Previous science overlay, fading out while the new month fades in. */
  private fading: XYZTilesOverlay | null = null;
  private fadeStarted = 0;
  private focusEl: HTMLParagraphElement | null = null;
  private focusSince = 0;
  /** A stalled off-screen tile already used up the wait, so the line stays down. */
  private focusSettled = false;
  /** When close imagery first failed with nothing in view still loading. */
  private focusFailSince = 0;
  private photoCanvas = 256;
  /** True while a city photo is wanted, even before the first tile paints. */
  private closePhotoWanted = false;
  /**
   * Day and night shading, installed when the sun chunk loads. Re-applied to
   * every tile: 3d-tiles-renderer builds a fresh material per model.
   */
  private realLightPatch: ((material: Material) => void) | null = null;
  private readonly maxAnisotropy: number;
  private buildings:
    import("./osmBuildings/OsmBuildingsLayer").OsmBuildingsLayer | null = null;
  private buildingsBoot: Promise<void> | null = null;

  constructor(
    private readonly camera: PerspectiveCamera,
    private readonly renderer: WebGLRenderer,
    globeRadius: number
  ) {
    this.maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const tiles = new TilesRenderer();
    const baseImagery = this.prioritizeImagery(
      new XYZTilesOverlay({ url: BASE_IMAGERY_URL, levels: IMAGERY_LEVELS })
    );
    this.baseImagery = baseImagery;
    // Esri compresses each slippy tile on its own, so open sea picks up a
    // straight step on the join. The month stays sharp: only this photo is blended.
    installSeaSeamFeather(baseImagery);
    const imageOverlays = new ImageOverlayPlugin({
      renderer,
      // Leaf terrain tiles stop at z15. Splitting them is what lets the Esri
      // overlay keep going to z19 once the camera is close enough to need it.
      enableTileSplitting: true,
      overlays: [baseImagery],
    });
    const terrain = new TerrariumMeshPlugin({
      url: TERRARIUM_URL,
      maxZoom: 15,
    });
    this.installTerrainFetchFallback(terrain);
    // Terrain first, so its meshes exist before the imagery plugin wraps them.
    tiles.registerPlugin(terrain);
    tiles.registerPlugin(imageOverlays);
    // The plugin's recommended settings pin errorTarget at 1px, so the globe
    // keeps refining for the whole view. A few pixels of error still reads as
    // terrain up close, and the smaller queues keep the basemap from crowding
    // out the science fetches.
    tiles.errorTarget = TERRAIN_ERROR_TARGET;
    tiles.maxTilesProcessed = TILES_PROCESSED_ORBIT;
    tiles.downloadQueue.maxJobsPerOrigin = STREAM_JOBS_PER_ORIGIN;
    tiles.parseQueue.maxJobs = 2;
    // Parents stay on screen while their children download, so a zoom refines
    // a blurry photograph instead of opening a hole.
    tiles.loadAncestors = true;
    tiles.setCamera(camera);
    tiles.setResolutionFromRenderer(camera, renderer);
    // Mesh bounds omit the GPU displacement, so three.js's own frustum test
    // drops tiles whose summits cross it and the gap reads as a crack. The
    // tiles renderer already culls with the elevation-aware bounds.
    tiles.addEventListener("load-model", ({ scene }) => {
      this.surfaceMeshes += 1;
      scene.traverse((child) => {
        if (!(child instanceof Mesh)) return;
        child.frustumCulled = false;
        // Layer 1 receives the terrain fill light (see main.ts).
        child.layers.enable(1);
        sharpenTerrainMaterial(child.material, this.maxAnisotropy);
        this.applyRealLight(child.material);
      });
    });
    tiles.addEventListener("dispose-model", () => {
      this.surfaceMeshes = Math.max(0, this.surfaceMeshes - 1);
    });

    const group = tiles.group;
    group.rotation.x = -Math.PI / 2;
    group.scale.setScalar(
      (globeRadius * TERRAIN_SCALE) / WGS84_EQUATORIAL_RADIUS_M
    );
    group.name = "terrain-globe";
    this.tiles = tiles;
    this.terrain = terrain;
    this.imageOverlays = imageOverlays;
    this.object = group;
    const alreadySharp = (globalThis as { __Q__?: string }).__Q__ === "sharp";
    if (alreadySharp) this.armAfterSharp();
  }

  /**
   * Shade terrain imagery with the real sun. Called again for each tile from
   * the load-model handler, because the renderer swaps materials as tiles arrive.
   */
  setRealLightPatch(patch: (material: Material) => void): void {
    this.realLightPatch = patch;
    this.object.traverse((child) => {
      if (!(child instanceof Mesh) || isOsmBuilding(child)) return;
      sharpenTerrainMaterial(child.material, this.maxAnisotropy);
      this.applyRealLight(child.material);
    });
  }

  /** Re-apply anisotropic filtering when GPU textures were missed on a prior pass. */
  resharpenTextures(): void {
    sharpenTerrainObject(this.object, this.maxAnisotropy);
  }

  private applyRealLight(material: Material | Material[]): void {
    const patch = this.realLightPatch;
    if (!patch) return;
    if (Array.isArray(material)) {
      for (const entry of material) patch(entry);
    } else {
      patch(material);
    }
  }

  /**
   * Closest the camera may come here: street level over flat ground, and
   * above the loaded terrain where the ground rises.
   */
  minimumDistance(latDeg: number, lonDeg: number): number {
    const sampled = this.terrain.sampleCartographicElevation(
      (latDeg * Math.PI) / 180,
      (lonDeg * Math.PI) / 180
    );
    const elev =
      typeof sampled === "number" && Number.isFinite(sampled) ? sampled : 0;
    return minimumCameraDistance(latDeg, elev);
  }

  /**
   * A multi-month sample needs the connection and the main thread. Stop
   * queueing tiles until it finishes; in-flight downloads run out on their own.
   */
  setSampling(active: boolean): void {
    this.sampling = active;
    // Imagery overlays share this queue with the terrain meshes.
    // A city photo still needs those downloads while a place sample runs.
    const keepPhoto = keepCityPhotoStream({
      sampling: active,
      closePhotoWanted:
        this.closePhotoWanted ||
        this.closePhoto ||
        currentFlightTarget() != null,
    });
    this.tiles.downloadQueue.maxJobsPerOrigin = keepPhoto
      ? STREAM_JOBS_PER_ORIGIN
      : 0;
  }

  /** Hide the science colour so the satellite photo stays the base. */
  setPhotoOnly(on: boolean): void {
    this.photoOnly = on;
    if (on && this.science) this.science.opacity = 0;
    if (on) this.dataCover = 0;
  }

  /**
   * The drawn close-up is the subject. The month's colours step aside
   * wherever a terrain tile is already drawn, so the margin is the
   * satellite photo rather than Greenery or an empty black field.
   */
  setStudyBase(on: boolean): void {
    this.studyBase = on;
    if (on) this.dataCover = 0;
  }

  /** Remember the month to drape. The overlay is built only once the camera is close. */
  setScience(layer: LayerConfig, ym: YearMonth): void {
    if (!layer.wmts) {
      this.desired = null;
      this.retireScience();
      return;
    }
    const time = layer.static ? null : gibsTime(layer, ym);
    const key = `${layer.id}:${time ?? "static"}`;
    if (this.desired?.key === key) return;
    this.desired = {
      key,
      url: gibsMercatorTemplate(layer.wmsLayer, time, layer.wmts),
      levels: gibsMercatorLevels(layer.wmts),
      nativeMetres: gibsNativeMetresPerPixel(layer.wmts),
      layerId: layer.id,
    };
    if (this.scienceKey !== key) this.retireScience();
  }

  /**
   * Per-frame tile selection. Returns whether the science sphere should stop
   * drawing for this frame. `comparing` forces the sphere to stay, because
   * the split renders by swapping its texture.
   *
   * `holdScience` keeps the draped month opaque past its native resolution
   * (the sharper-imagery toggle is off). Otherwise the month fades out as
   * the screen outresolves it, and the satellite base shows through. The
   * sphere still steps aside in that band: it is coarser than the base, so
   * leaving it up would paint the fade back on.
   */
  update(
    comparing: boolean,
    holdScience = false,
    /**
     * Altitude a wheel zoom is gliding toward. The fetch decision uses it so
     * a zoom into the satellite photo does not spend the glide requesting a
     * science overlay that will be invisible on arrival.
     */
    previewDistance: number | null = null,
    pitchDeg = 0,
    /** Ground point the camera aims at (nadir while tilted). */
    groundLat?: number,
    groundLon?: number
  ): boolean {
    if (
      !this.picturesReady &&
      (globalThis as { __Q__?: string }).__Q__ === "sharp"
    ) {
      this.armAfterSharp();
    }
    const distance = this.camera.position.length();
    const { lat } = vector3ToLatLng(this.camera.position);
    const altitudeM = Math.max(1, metresAboveEllipsoid(distance, lat));
    this.renderer.getDrawingBufferSize(this.bufferSize);
    const obliqueMpp = obliqueMetresPerPixel(
      altitudeM,
      this.bufferSize.y,
      this.camera.fov,
      pitchDeg
    );
    this.terrain.heightScale = terrainHeightScale(obliqueMpp, pitchDeg);
    // A close city view hides the coarse month. Decide that before the
    // photo queues, or a landing just above street zoom keeps the flat
    // base colour while the dock already says the satellite photo is up.
    // A search flight already knows the landing height, so the photo can
    // start while the camera is still coming in. Keep the monthly globe
    // until a terrain tile has the satellite picture, or the switch
    // flashes white.
    const flightAim = currentFlightTarget();
    const towardDistance =
      flightAim != null && flightAim.distance < distance
        ? flightAim.distance
        : previewDistance != null && previewDistance < distance
          ? previewDistance
          : null;
    const photoAlt = closeUpPhotoAltitude(
      altitudeM,
      towardDistance == null
        ? null
        : flightDestinationAltitudeM(towardDistance, flightAim?.lat ?? lat)
    );
    const smear = scienceOverlayOpacity({
      altitudeMetres: photoAlt,
      nativeMetresPerPixel:
        this.desired?.nativeMetres ?? Number.POSITIVE_INFINITY,
      viewportHeightPx: this.bufferSize.y,
      fovDeg: this.camera.fov,
      hold: scienceHoldForLayer(this.desired?.layerId, false, photoAlt),
    });
    const photoMpp = nadirMetresPerPixel(
      photoAlt,
      Math.max(1, this.bufferSize.y),
      this.camera.fov
    );
    this.closePhoto = closeUpPhotoWanted({
      opacity: smear,
      wasPhoto: this.closePhoto,
      surfaceMeshes: this.surfaceMeshes,
      comparing,
      photoPainted: this.overlayHasPicture(this.baseImagery),
      metresPerPixel: photoMpp,
    });
    const photoResolution = this.studyBase
      ? studyPhotoResolution(obliqueMpp)
      : photoOverlayResolution(obliqueMpp);
    const arrivingClose =
      this.closePhoto || (photoMpp > 0 && photoMpp < CLOSE_PHOTO_ENTER_MPP);
    this.closePhotoWanted =
      arrivingClose || this.closePhoto || currentFlightTarget() != null;
    // Recomputed every frame: an orbital target never requests z19, and a
    // street-level target from orbit would refine the whole disc.
    // A drawn close-up sits above a coarse mosaic unless the base asks for
    // a finer zoom. Orbit and a city view keep the ordinary targets.
    this.tiles.errorTarget = this.studyBase
      ? studyBaseErrorTarget(obliqueMpp, pitchDeg)
      : terrainErrorTarget(obliqueMpp, pitchDeg);
    this.photoCanvas = arrivingClose
      ? Math.max(photoResolution, 512)
      : photoResolution;
    this.applyPhotoResolution(this.photoCanvas);
    // A wide city view composites many tiles. The shared queue of 10 leaves
    // the ones on screen unfinished, so the mesh stays the flat base colour
    // after the image bytes have already arrived.
    const compositing = this.imageOverlays as ImageOverlayPlugin & {
      processQueue?: { maxJobs: number };
    };
    if (compositing.processQueue) {
      compositing.processQueue.maxJobs =
        obliqueMpp < 80 || arrivingClose ? 24 : 10;
    }

    // Ask the predicate as if the drape were ready: that is the camera band,
    // including its hysteresis, and the cue to start (or keep) loading.
    const inBand = scienceShouldDrape({
      distance,
      lat,
      comparing: false,
      scienceReady: true,
      draped: this.scienceDraped,
    });
    const fadeFor = (metres: number): number =>
      scienceOverlayOpacity({
        altitudeMetres: metres,
        nativeMetresPerPixel:
          this.desired?.nativeMetres ?? Number.POSITIVE_INFINITY,
        viewportHeightPx: this.bufferSize.y,
        fovDeg: this.camera.fov,
        hold: scienceHoldForLayer(this.desired?.layerId, holdScience, metres),
      });
    const shown = fadeFor(altitudeM);
    const previewMetres =
      previewDistance == null
        ? altitudeM
        : Math.max(1, metresAboveEllipsoid(previewDistance, lat));
    const fade = fadeFor(Math.min(altitudeM, previewMetres));
    // The mesh texel is the photograph's. The science colour is a second
    // texture on that same tile, so a close view needs more texels or the
    // month is a blurry stretch of a coarse sample.
    const nativeMetres = this.desired?.nativeMetres;
    if (nativeMetres != null) {
      this.overlayResolution = scienceOverlayResolution(
        obliqueMpp,
        nativeMetres,
        pitchDeg
      );
    }

    // The sharp tiles are already the finest copy of this month. A mesh
    // texture at this distance is coarser, so keep that copy up and do not
    // spend the queue on a second one. A faded month is deleted, not merely
    // hidden: opacity 0 still downloads. The draped copy waits until a
    // photograph is drawn. Attaching it earlier makes the first mesh wait
    // on every month tile, and the sea stays empty.
    const photoGround = this.photoOnly || this.studyBase || this.closePhoto;
    const sharpOver = sharpMonthOverTerrain({
      sharpMonthOn: !holdScience,
      photoGround,
      inBand,
      monthOpacity: shown,
    });
    if (
      fade <= SCIENCE_FADE_OUT ||
      this.closePhoto ||
      (sharpOver != null && !comparing)
    ) {
      this.holdBackScience();
    } else if (
      inBand &&
      !this.sampling &&
      fade >= SCIENCE_FADE_IN &&
      scienceDrapeAfterPhoto(this.surfaceMeshes)
    ) {
      this.scheduleSwap();
    }

    const keepPhoto = keepCityPhotoStream({
      sampling: this.sampling,
      closePhotoWanted: this.closePhotoWanted,
    });
    if (keepPhoto) {
      const lodMpp = obliqueMpp;
      const street = lodMpp < 30;
      const city =
        !holdCoarseParent(lodMpp) ||
        arrivingClose ||
        currentFlightTarget() != null;
      // A city refine shows the tile under the camera once that tile has
      // loaded. An off-screen sibling still parsing must not keep the coarse
      // parent up, or the view stays one stretched texel.
      (
        this.tiles as TilesRenderer & { prioritizeInView?: boolean }
      ).prioritizeInView = city;
      this.tiles.downloadQueue.maxJobsPerOrigin = street
        ? STREET_JOBS_PER_ORIGIN
        : city
          ? CITY_JOBS_PER_ORIGIN
          : STREAM_JOBS_PER_ORIGIN;
      this.tiles.parseQueue.maxJobs = cityParseJobs({
        close: lodMpp < 80 || arrivingClose,
        street: lodMpp < 30,
        phone: typeof window !== "undefined" && window.innerWidth <= 540,
      });
      this.tiles.maxTilesProcessed = street
        ? TILES_PROCESSED_STREET
        : city
          ? TILES_PROCESSED_CITY
          : TILES_PROCESSED_ORBIT;
      this.tiles.setResolutionFromRenderer(this.camera, this.renderer);
      this.camera.updateMatrixWorld();
      const aimLatNow = groundLat ?? lat;
      const aimLonNow = groundLon ?? vector3ToLatLng(this.camera.position).lon;
      const zoomingOut =
        previewDistance != null && previewDistance > distance + 0.01;
      if (zoomingOut) this.zoomOutHold = performance.now() + 3500;
      const holdingZoom = performance.now() < this.zoomOutHold;
      const cache = this.tiles.lruCache as unknown as {
        itemSet?: { size: number };
        unloadPercent: number;
        maxSize: number;
        maxBytesSize: number;
      };
      const limits = zoomCacheLimits({
        holding: holdingZoom,
        itemCount: cache.itemSet?.size ?? 1,
      });
      cache.unloadPercent = limits.unloadPercent;
      cache.maxSize = limits.maxSize;
      cache.maxBytesSize = limits.maxBytes;
      const flightAim = currentFlightTarget();
      if (flightAim) {
        this.prefetchAhead(flightAim.lat, flightAim.lon, flightAim.distance);
      } else if (!holdingZoom) {
        this.prefetchAhead(aimLatNow, aimLonNow, previewDistance);
      }
      // A search flight passes every altitude on the way down. Updating on
      // every one of those frames queues a tile for each, and those parses
      // sit ahead of the city. Refine on the way, just not every frame, and
      // drop tiles the camera has already left.
      const frameMove = Math.abs(distance - this.prevDistance);
      this.prevDistance = distance;
      const gliding = previewDistance != null;
      // The first sharp photo still owns the connection. A flight that
      // has already been aimed can fetch the city; a cold view waits.
      const holdForPicture = !this.picturesReady && flightAim == null;
      const nearTarget =
        (flightAim != null && Math.abs(distance - flightAim.distance) < 0.1) ||
        (previewDistance != null &&
          Math.abs(distance - previewDistance) < 0.06);
      const now = performance.now();
      if (
        !holdForPicture &&
        shouldStreamTiles({
          frameMove,
          sinceLastMs: now - this.lastStreamAt,
          nearTarget,
          gliding,
        })
      ) {
        this.lastStreamAt = now;
        this.tiles.update();
        // The shared download queue arms a frame callback once, then will
        // not arm another while that flag stays set. The callback can sit
        // unrun while this loop keeps drawing, and every elevation parse
        // waits on it. The mesh that is already on screen stays the coarse
        // tile, so a city is one stretched texel. Start the waiting jobs
        // from this frame.
        this.pumpDownloads();
        // A zoom that has already moved on should not keep a connection
        // busy with the altitude it left. Queued tiles are dropped by the
        // renderer; in-flight ones are aborted here once they are no
        // longer on screen.
        if (frameMove > 0.004) this.cancelStaleDownloads();
      } else if (
        gliding &&
        previewDistance != null &&
        previewDistance > distance + 0.002
      ) {
        // A zoom out must not wait on the street tiles it is leaving.
        this.cancelStaleDownloads();
      }
      if (
        flightAim &&
        frameMove <= 0.004 &&
        Math.abs(distance - flightAim.distance) < 0.08
      ) {
        clearFlightTarget();
      }
      this.syncFocusHint(
        lodMpp,
        groundLat ?? lat,
        groundLon ?? vector3ToLatLng(this.camera.position).lon,
        comparing
      );
    } else {
      // Sampling pauses new downloads. The wait line still has to leave
      // once the picture in view is already sharp.
      this.syncFocusHint(
        obliqueMpp,
        groundLat ?? lat,
        groundLon ?? vector3ToLatLng(this.camera.position).lon,
        comparing
      );
    }

    const camLl = vector3ToLatLng(this.camera.position);
    const aimLat = groundLat ?? camLl.lat;
    const aimLon = groundLon ?? camLl.lon;
    this.updateBuildings({
      lat: aimLat,
      lon: aimLon,
      obliqueMpp,
      pitchDeg,
      cameraDistance: distance,
    });

    const ready = this.scienceReady && this.scienceKey === this.desired?.key;
    const draped = !comparing && inBand;
    const cover = draped && ready ? shown : 0;
    this.applyScienceOpacity(this.photoOnly || this.closePhoto ? 0 : cover);
    // The shell steps aside only once a terrain tile is actually drawn.
    // Marking the drape ready when the tiling scheme exists, before any
    // mesh, left the close view as stars and borders. A drawn close-up
    // uses the same rule outside the usual close band, so the margin
    // around the photo is the satellite picture.
    this.scienceDraped = sphereStepsAside({
      comparing,
      inBand,
      studyBase: this.studyBase,
      surfaceMeshes: this.surfaceMeshes,
      closePhoto: this.closePhoto,
    });
    // The mesh has the photograph. The sharp month stays in front of it
    // only once that mesh is actually drawn, so the sea is blue.
    this.sharpMonthOpacity =
      this.scienceDraped && !this.closePhoto && !this.photoOnly
        ? sharpOver
        : null;
    // The sharp tiles are the month on screen. Cover follows them, or the
    // label switches to the photograph while the greenery is still drawn.
    this.dataCover =
      this.photoOnly || this.studyBase || this.closePhoto
        ? 0
        : this.sharpMonthOpacity != null
          ? this.sharpMonthOpacity
          : draped
            ? ready
              ? shown
              : 0
            : 1;
    return this.scienceDraped;
  }

  dispose(): void {
    this.generation++;
    this.focusEl?.remove();
    this.focusEl = null;
    this.buildings?.dispose();
    this.buildings = null;
    this.tiles.dispose();
  }

  private updateBuildings(view: {
    lat: number;
    lon: number;
    obliqueMpp: number;
    pitchDeg: number;
    cameraDistance: number;
  }): void {
    const wants =
      view.pitchDeg >= 5 && view.obliqueMpp > 0 && view.obliqueMpp < 200;
    if (!wants) {
      if (this.buildings) this.buildings.root.visible = false;
      return;
    }
    if (!this.buildingsBoot) {
      this.buildingsBoot = import("./osmBuildings/OsmBuildingsLayer")
        .then(({ OsmBuildingsLayer }) => {
          this.buildings = new OsmBuildingsLayer(
            this.object,
            (latDeg, lonDeg) => {
              const sampled = this.terrain.sampleCartographicElevation(
                (latDeg * Math.PI) / 180,
                (lonDeg * Math.PI) / 180
              );
              return typeof sampled === "number" && Number.isFinite(sampled)
                ? sampled
                : null;
            },
            () => this.terrain.heightScale
          );
        })
        .catch((err: unknown) => {
          console.warn("RoamingEye: OSM buildings failed to load", err);
          this.buildingsBoot = null;
        });
    }
    void this.buildingsBoot?.then(() => {
      this.buildings?.update({
        ...view,
        camera: this.camera,
        viewportHeightPx: this.bufferSize.y,
      });
    });
  }

  private retireScience(): void {
    this.scienceReady = false;
    this.scienceDraped = false;
    this.sharpMonthOpacity = null;
    this.scienceResolution = 0;
    if (this.science) this.science.opacity = 0;
  }

  /**
   * Stop the science overlay from fetching. The month to drape is remembered,
   * so zooming back out builds it again.
   */
  private holdBackScience(): void {
    if (this.scienceHeldBack && !this.science) return;
    this.scienceHeldBack = true;
    this.scienceResolution = 0;
    if (!this.science && !this.swapQueued) return;
    this.generation++;
    const overlay = this.science;
    this.science = null;
    this.scienceKey = "";
    this.scienceReady = false;
    if (overlay) this.deleteQuietly(overlay);
    if (this.fading) {
      this.deleteQuietly(this.fading);
      this.fading = null;
    }
  }

  /**
   * Drop terrain tiles that are still downloading after the camera has moved
   * past them. The renderer already forgets tiles that are only queued.
   */
  private cancelStaleDownloads(): void {
    const tiles = this.tiles as unknown as {
      loadingTiles?: Set<{ internal?: { loadingState?: number } }>;
    };
    const loading = tiles.loadingTiles;
    if (!loading) return;
    const drop: object[] = [];
    for (const tile of loading) {
      if (
        tile.internal?.loadingState === TILE_LOADING &&
        !this.tiles.lruCache.isUsed(tile)
      ) {
        drop.push(tile);
      }
    }
    for (const tile of drop) this.tiles.lruCache.remove(tile);
  }

  /**
   * Cache immutable tile URLs and fetch the ones under the camera first.
   * The shared queue sorts a lower priority number first.
   */
  private prioritizeImagery(
    overlay: XYZTilesOverlay,
    paint: false | "rain" | "aerosol" | "water" = false
  ): XYZTilesOverlay {
    const queued = overlay as unknown as {
      fetchOptions: RequestInit;
      downloadQueue: {
        add: (
          url: string,
          item: { priority: number },
          callback: () => Promise<Response>,
          signal?: AbortSignal | null
        ) => Promise<Response>;
      };
      fetch: (url: string, options?: RequestInit) => Promise<Response>;
    };
    queued.fetchOptions = { cache: "force-cache" };
    const camera = this.camera;
    const downloadQueue = queued.downloadQueue;
    queued.fetch = (url: string, options: RequestInit = {}) => {
      const cam = vector3ToLatLng(camera.position);
      const aim = currentFlightTarget();
      const lat = aim?.lat ?? cam.lat;
      const lon = aim?.lon ?? cam.lon;
      const now = performance.now();
      const priority =
        this.closePhoto || aim != null
          ? closeUpImageryPriority(url, lat, lon, now)
          : imageryRequestPriority(url, lat, lon, now);
      const request: RequestInit = { ...options, cache: "force-cache" };
      // options is null when a tile is dropped mid-load and the plugin
      // calls fetch again. `options.signal` was the page-level TypeError.
      return downloadQueue.add(
        url,
        { priority },
        async () => {
          const response = await fetchTileWithFallback(url, request);
          if (!paint || !response.ok) return response;
          const type = response.headers.get("content-type") ?? "";
          if (
            type.includes("html") ||
            type.includes("xml") ||
            type.includes("json")
          ) {
            return response;
          }
          const blob = await response.blob();
          try {
            const painted =
              paint === "aerosol"
                ? await import("../lib/aerosolPaint").then(
                    ({ mercatorDegreesPerPixel, paintAerosolBlob }) => {
                      const zoom = /\/(\d+)\/\d+\/\d+\.png(?:\?|$)/.exec(url);
                      const z = zoom ? Number(zoom[1]) : 0;
                      return paintAerosolBlob(
                        blob,
                        mercatorDegreesPerPixel(z, 256)
                      );
                    }
                  )
                : paint === "water"
                  ? await import("../lib/waterPaint").then(
                      async ({ paintWaterBlob }) => {
                        const { mercatorTileBoundsFromUrl } =
                          await import("../lib/waterCoastMask");
                        return paintWaterBlob(
                          blob,
                          mercatorTileBoundsFromUrl(url) ?? undefined,
                          { projection: "mercator" }
                        );
                      }
                    )
                  : await import("../lib/rainRecolor").then(
                      ({ recolorRainBlob }) => recolorRainBlob(blob)
                    );
            const headers = new Headers(response.headers);
            headers.set("content-type", "image/png");
            return new Response(painted, {
              status: response.status,
              headers,
            });
          } catch {
            return new Response(blob, {
              status: response.status,
              headers: response.headers,
            });
          }
        },
        options?.signal ?? null
      );
    };
    return overlay;
  }

  /**
   * Run download jobs that are queued but idle. See {@link queueNeedsPump}.
   * Called from the render loop, which is the frame that is actually running.
   */
  private pumpDownloads(): void {
    const download = (
      this.tiles as unknown as {
        downloadQueue?: {
          originQueues?: Map<string, PumpableQueue>;
        };
      }
    ).downloadQueue;
    const origins = download?.originQueues;
    if (origins) {
      for (const queue of origins.values()) {
        if (
          !queueNeedsPump({
            waiting: queue.items?.length ?? 0,
            running: queue.currJobs ?? 0,
          })
        ) {
          continue;
        }
        // The frame callback that clears this flag never ran, so a later
        // schedule would be skipped. Drop it before starting the jobs.
        (queue as { scheduled?: boolean }).scheduled = false;
        try {
          queue.tryRunJobs?.();
        } catch {
          // A bad queued item must not stop the frame. The next one tries again.
        }
      }
    }
    // Parse waits on the photo overlay. If that queue's frame callback
    // never runs, the city stays on the coarse parent.
    const parse = (this.tiles as unknown as { parseQueue?: PumpableQueue })
      .parseQueue;
    if (
      parse &&
      queueNeedsPump({
        waiting: parse.items?.length ?? 0,
        running: parse.currJobs ?? 0,
      })
    ) {
      (parse as { scheduled?: boolean }).scheduled = false;
      try {
        parse.tryRunJobs?.();
      } catch {
        // A bad parse must not stop the frame. The next one tries again.
      }
    }
    const compositing = this.imageOverlays as ImageOverlayPlugin & {
      processQueue?: PumpableQueue;
    };
    const process = compositing.processQueue;
    if (
      process &&
      queueNeedsPump({
        waiting: process.items?.length ?? 0,
        running: process.currJobs ?? 0,
      })
    ) {
      (process as { scheduled?: boolean }).scheduled = false;
      try {
        process.tryRunJobs?.();
      } catch {
        // Same as the download queues above.
      }
    }
  }

  /**
   * Terrarium builds its own fetch inside loadRootTileset. Wrap that method
   * so elevation tiles use the second AWS host and the coarse-tile cache.
   */
  private installTerrainFetchFallback(terrain: TerrariumMeshPlugin): void {
    const plugin = terrain as TerrariumMeshPlugin & {
      loadRootTileset: () => Promise<unknown>;
      _source: {
        fetchData: (url: string, options?: RequestInit) => Promise<Response>;
      } | null;
      tiles: {
        downloadQueue: {
          add: (
            url: string,
            item: { priority: number },
            callback: () => Promise<Response>,
            signal?: AbortSignal | null
          ) => Promise<Response>;
        };
      };
    };
    const original = plugin.loadRootTileset.bind(plugin);
    plugin.loadRootTileset = async () => {
      const tileset = await original();
      const source = plugin._source;
      if (!source) return tileset;
      source.fetchData = (fetchUrl, options) => {
        const signal = options?.signal ?? null;
        return plugin.tiles.downloadQueue.add(
          fetchUrl,
          { priority: -performance.now() },
          () => fetchTileWithFallback(fetchUrl, options ?? {}),
          signal
        );
      };
      return tileset;
    };
  }

  private scheduleSwap(): void {
    this.scienceHeldBack = false;
    const desired = this.desired;
    if (!desired) return;
    // A coarser composite is replaced when the camera backs out and the same
    // mesh tile would stretch the month. Zooming in keeps the sharper one:
    // rebuilding on the way down would flicker, and the fade deletes it once
    // the screen outresolves the data.
    if (
      this.scienceReady &&
      this.scienceKey === desired.key &&
      this.scienceResolution >= this.overlayResolution
    ) {
      return;
    }
    if (this.swapQueued || performance.now() < this.retryAt) return;
    this.swapQueued = true;
    const generation = ++this.generation;
    const resolution = this.overlayResolution;
    this.swapChain = this.swapChain
      .then(() => this.runSwap(desired, generation, resolution))
      .catch((err: unknown) => {
        console.warn("RoamingEye: science drape failed to swap", err);
        this.retryAt = performance.now() + SWAP_RETRY_MS;
      })
      .finally(() => {
        this.swapQueued = false;
      });
  }

  private async runSwap(
    job: ScienceRequest,
    generation: number,
    resolution: number
  ): Promise<void> {
    if (generation !== this.generation || this.desired?.key !== job.key) return;
    const previous = this.science;
    const next = this.prioritizeImagery(
      new XYZTilesOverlay({
        url: job.url,
        levels: job.levels,
        opacity: 0,
      }),
      job.key.startsWith("precip:")
        ? "rain"
        : job.key.startsWith("aerosol:")
          ? "aerosol"
          : job.key.startsWith("water:")
            ? "water"
            : false
    ) as InitializableOverlay;
    this.pinOverlayResolution(next, resolution);
    this.imageOverlays.addOverlay(next);
    try {
      await next.whenReady();
    } catch (err) {
      this.deleteQuietly(next);
      throw err;
    }
    if (generation !== this.generation || this.desired?.key !== job.key) {
      this.deleteQuietly(next);
      return;
    }
    this.science = next;
    this.scienceKey = job.key;
    this.scienceResolution = resolution;
    this.scienceReady = true;
    if (this.fading && this.fading !== next) this.deleteQuietly(this.fading);
    if (previous && previous !== next) {
      this.fading = previous;
      this.fadeStarted = performance.now();
    } else {
      this.fading = null;
    }
  }

  /**
   * Size the Esri composite. The plugin copies its own resolution onto the
   * overlay once init finishes, so both have to move together. Until the
   * region source exists, the plugin field is what that copy will read.
   */
  private applyPhotoResolution(resolution: number): void {
    const plugin = this.imageOverlays as ImageOverlayPlugin & {
      resolution: number;
    };
    plugin.resolution = resolution;
    const target = this.baseImagery as XYZTilesOverlay & {
      regionImageSource?: { resolution: number } | null;
      setResolution?: (resolution: number) => void;
    };
    if (resolution === this.photoResolution) return;
    if (!target.regionImageSource || !target.setResolution) return;
    target.setResolution(resolution);
    this.photoResolution = resolution;
  }

  /**
   * Keep the science composite at `resolution` even when the imagery plugin
   * resets every overlay to its own 256. The plugin applies that reset after
   * init and before the first tile locks a texture, so the wrapper has to be
   * in place before the overlay is added.
   */
  private pinOverlayResolution(
    overlay: XYZTilesOverlay,
    resolution: number
  ): void {
    // The published types omit this setter. The runtime overlay uses it to
    // size the canvas that the month is drawn into.
    const target = overlay as XYZTilesOverlay & {
      setResolution: (resolution: number) => void;
    };
    const apply = target.setResolution.bind(target);
    target.setResolution = (value: number) => {
      apply(Math.max(value, resolution));
    };
  }

  /**
   * Overlay removal races tile loads in 3d-tiles-renderer 0.5.5. The patch
   * covers the null tile controller; this covers a throw so a swap cannot
   * take the render loop down with it.
   */
  private queueTilePrefetch(urls: readonly string[]): void {
    for (const url of urls) {
      if (this.prefetched.has(url)) continue;
      this.prefetched.add(url);
      this.prefetchQueue.push(url);
    }
    if (this.prefetched.size > 500) this.prefetched.clear();
    this.pumpPrefetch();
  }

  private pumpPrefetch(): void {
    while (this.prefetchActive < 6 && this.prefetchQueue.length > 0) {
      const url = this.prefetchQueue.shift();
      if (!url) return;
      this.prefetchActive += 1;
      void fetch(url, { cache: "force-cache" })
        .catch(() => {
          // A missed prefetch is just a slower tile later. The globe still asks.
        })
        .finally(() => {
          this.prefetchActive -= 1;
          this.pumpPrefetch();
        });
    }
  }

  /**
   * The first sharp globe picture is up. Tile prefetch and the service
   * worker start here, so they do not compete with that first download.
   */
  armAfterSharp(): void {
    this.picturesReady = true;
    // The sun and the night-light photo wait until the sharp globe photo
    // is up. Nothing here is referenced from the entry chunk.
    requestAnimationFrame(() => {
      const parent = this.object.parent;
      if (!parent) return;
      void import("./realLightBoot")
        .then(({ bootFromScene }) => {
          bootFromScene(parent as Scene, this);
        })
        .catch((err: unknown) => {
          console.warn("RoamingEye: sun lighting failed to load", err);
        });
    });
    if (this.cacheArmed) return;
    this.cacheArmed = true;
    void import("../boot/tileCache")
      .then(({ enableTileCache }) => enableTileCache())
      .catch(() => {
        // The HTTP cache still holds tiles fetched during this visit.
      });
  }

  private prefetchAhead(
    lat: number,
    lon: number,
    previewDistance: number | null
  ): void {
    if (!this.picturesReady) return;
    const aim = currentFlightTarget();
    const distance = aim?.distance ?? previewDistance;
    if (distance == null) return;
    const useLat = aim?.lat ?? lat;
    const useLon = aim?.lon ?? lon;
    const altitudeM = Math.max(1, metresAboveEllipsoid(distance, useLat));
    const height = Math.max(1, this.bufferSize.y || 900);
    const mpp = nadirMetresPerPixel(altitudeM, height, this.camera.fov);
    // A moving camera must not ask again every frame. One list per
    // destination and coarse zoom is enough for the cache.
    const key = `${useLat.toFixed(1)}:${useLon.toFixed(1)}:${Math.round(Math.log2(Math.max(1, mpp)))}`;
    if (key === this.previewPrefetchKey) return;
    this.previewPrefetchKey = key;
    const phone = typeof window !== "undefined" && window.innerWidth <= 540;
    const urls =
      mpp < 80
        ? cityWarmUrls(useLat, useLon, { phone, metresPerPixel: mpp })
        : flightTileUrls(useLat, useLon, mpp, phone ? 12 : 18);
    this.queueTilePrefetch(urls);
  }

  /** Fade a new month in over the one already on screen, instead of popping. */
  private applyScienceOpacity(cover: number): void {
    if (cover <= SCIENCE_FADE_OUT) {
      if (this.fading) {
        this.deleteQuietly(this.fading);
        this.fading = null;
      }
      if (this.science) this.science.opacity = 0;
      return;
    }
    if (this.fading && this.science) {
      const elapsed = performance.now() - this.fadeStarted;
      const t = Math.min(1, elapsed / 480);
      // The month already on screen stays up until the new picture has
      // something to draw. Removing it at the first frame opens a blank.
      this.science.opacity = cover * t;
      this.fading.opacity = cover;
      const drawn = this.overlayHasPicture(this.science);
      if (t >= 1 && (drawn || elapsed > 6000)) {
        this.deleteQuietly(this.fading);
        this.fading = null;
        this.science.opacity = cover;
      }
      return;
    }
    if (this.science) this.science.opacity = cover;
  }

  /** True once a terrain tile is on screen with the satellite picture. */
  get photoPainted(): boolean {
    return photoCoverReady({
      photoBase: true,
      surfaceMeshes: this.surfaceMeshes,
      photoPainted: this.overlayHasPicture(this.baseImagery),
    });
  }

  /** True once the new month has painted at least one tile. */
  private overlayHasPicture(overlay: XYZTilesOverlay): boolean {
    const plugin = this.imageOverlays as unknown as {
      overlayInfo?: Map<
        XYZTilesOverlay,
        { tileInfo?: Map<unknown, { target?: unknown }> }
      >;
    };
    const info = plugin.overlayInfo?.get(overlay);
    if (!info?.tileInfo) return false;
    for (const tile of info.tileInfo.values()) {
      if (tile.target) return true;
    }
    return false;
  }

  /**
   * Photo zoom requested and painted on the meshes covering the look-at
   * point. A coarse parent can already be painted while finer children are
   * still asking for the street tiles.
   */
  private overlayPhotoCover(
    overlay: XYZTilesOverlay,
    lat: number,
    lon: number
  ): { painted: number | null; requested: number | null } {
    const plugin = this.imageOverlays as unknown as {
      overlayInfo?: Map<
        XYZTilesOverlay,
        {
          tileInfo?: Map<
            unknown,
            { target?: unknown; range?: number[] | null }
          >;
        }
      >;
    };
    const info = plugin.overlayInfo?.get(overlay);
    const photo = overlay as XYZTilesOverlay & {
      isReady?: boolean;
      calculateLevel?: (range: number[]) => number;
    };
    if (
      !info?.tileInfo ||
      !photo.isReady ||
      typeof photo.calculateLevel !== "function"
    ) {
      return { painted: null, requested: null };
    }
    let painted: number | null = null;
    let requested: number | null = null;
    for (const [tile, state] of info.tileInfo) {
      if (!state.range || state.range.length < 4) continue;
      const box = (
        tile as {
          boundingVolume?: {
            region?: number[];
            cartographicRange?: number[];
          };
        }
      ).boundingVolume;
      const carto = box?.region ?? box?.cartographicRange;
      if (!carto || carto.length < 4) continue;
      const deg = Math.abs(carto[2]) > Math.PI;
      const la = deg ? lat : (lat * Math.PI) / 180;
      const lo = deg ? lon : (lon * Math.PI) / 180;
      if (!(
        lo >= carto[0] &&
        lo <= carto[2] &&
        la >= carto[1] &&
        la <= carto[3]
      )) {
        continue;
      }
      const level = photo.calculateLevel(state.range);
      if (!Number.isFinite(level)) continue;
      requested = requested == null ? level : Math.max(requested, level);
      if (!state.target) continue;
      painted = painted == null ? level : Math.max(painted, level);
    }
    return { painted, requested };
  }

  /**
   * True when a photo tile covering the look-at has errored. A coarse
   * parent with no error yet is the normal gap before street tiles load.
   */
  private closeImageryFailed(lat: number, lon: number): boolean {
    const plugin = this.imageOverlays as unknown as {
      overlayInfo?: Map<
        XYZTilesOverlay,
        {
          tileInfo?: Map<
            unknown,
            { failed?: boolean; range?: number[] | null }
          >;
        }
      >;
    };
    const info = plugin.overlayInfo?.get(this.baseImagery);
    if (!info?.tileInfo) return false;
    for (const [tile, state] of info.tileInfo) {
      if (!state.failed || !state.range || state.range.length < 4) continue;
      const box = (
        tile as {
          boundingVolume?: {
            region?: number[];
            cartographicRange?: number[];
          };
        }
      ).boundingVolume;
      const carto = box?.region ?? box?.cartographicRange;
      if (!carto || carto.length < 4) continue;
      const deg = Math.abs(carto[2]) > Math.PI;
      const la = deg ? lat : (lat * Math.PI) / 180;
      const lo = deg ? lon : (lon * Math.PI) / 180;
      if (
        lo >= carto[0] &&
        lo <= carto[2] &&
        la >= carto[1] &&
        la <= carto[3]
      ) {
        return true;
      }
    }
    return false;
  }

  private closePhotoIsSharp(
    metresPerPixel: number,
    lat: number,
    lon: number
  ): boolean {
    const cover = this.overlayPhotoCover(this.baseImagery, lat, lon);
    return closePhotoPaintedSharp({
      metresPerPixel,
      neededZoom: imageryZoom(metresPerPixel, lat),
      paintedZoom: cover.painted,
      requestedZoom: cover.requested,
      hasPicture: this.overlayHasPicture(this.baseImagery),
      photoResolution: this.photoCanvas,
    });
  }

  private showFocusHint(copy: string): void {
    if (!this.focusEl) {
      const el = document.createElement("p");
      el.className = "focus-hint";
      el.setAttribute("role", "status");
      document.body.appendChild(el);
      this.focusEl = el;
    }
    this.focusEl.textContent = copy;
    this.focusEl.hidden = false;
  }

  /**
   * A short line when a close photo is actually taking a moment.
   * A fast tile never shows it. The words stay off the search and the panel.
   */
  private syncFocusHint(
    metresPerPixel: number,
    lat: number,
    lon: number,
    comparing: boolean
  ): void {
    const tiles = this.tiles as unknown as {
      loadingTiles?: Iterable<unknown>;
    };
    const inViewLoading = tiles.loadingTiles
      ? countInViewLoading(tiles.loadingTiles)
      : 0;
    const close = metresPerPixel > 0 && metresPerPixel < 500;
    // A comparison hides the close photo, so the sharpening line would sit
    // on the two months. Clear the wait as soon as the swipe opens.
    if (comparing || !close) {
      this.focusSince = 0;
      this.focusSettled = false;
      this.focusFailSince = 0;
      this.photoSharpening = false;
      if (this.focusEl) this.focusEl.hidden = true;
      return;
    }
    // A city flight can already be inside the close band while the camera
    // is still coming in. Start the wait after landing, or the line gives
    // up a couple of seconds after Tokyo arrives.
    if (currentFlightTarget() != null) {
      this.focusSince = 0;
      this.focusSettled = false;
      this.focusFailSince = 0;
    }
    const sharp = this.closePhotoIsSharp(metresPerPixel, lat, lon);
    const now = performance.now();
    if (this.focusSince === 0) this.focusSince = now;
    // Wall time, so a slow renderer still gives up. The line stays up until
    // the close photo is painted, even if a hitch jumps this clock.
    const waitingMs = now - this.focusSince;
    if (waitingMs >= FOCUS_HINT_SETTLE_MS) this.focusSettled = true;
    const imageryFailed = !sharp && this.closeImageryFailed(lat, lon);
    if (imageryFailed && inViewLoading <= 0) {
      if (this.focusFailSince === 0) this.focusFailSince = now;
    } else {
      this.focusFailSince = 0;
    }
    const loadFailed = closePhotoLoadFailed({
      closeImageryFailed: imageryFailed,
      inViewLoading,
      failedForMs: this.focusFailSince === 0 ? 0 : now - this.focusFailSince,
      sharp,
    });
    const waiting = photoStillSharpening({
      metresPerPixel,
      inViewLoading,
      waitingMs,
      settled: this.focusSettled,
      closePhotoSharp: sharp,
      loadFailed,
    });
    this.photoSharpening = waiting;
    if (waiting) {
      if (waitingMs < FOCUS_HINT_SHOW_AFTER_MS) return;
      this.showFocusHint(FOCUS_HINT_WAIT_COPY);
      return;
    }
    // The wait gave up, or the close photo cannot load. Clear the line
    // instead of leaving Sharpening this photo on a soft picture.
    if (this.focusEl) this.focusEl.hidden = true;
  }

  private deleteQuietly(overlay: XYZTilesOverlay): void {
    try {
      this.imageOverlays.deleteOverlay(overlay);
    } catch (err) {
      console.warn("RoamingEye: retiring a science overlay failed", err);
    }
  }
}
