import { Group, Mesh, Object3D, PerspectiveCamera } from "three";
import {
  countryLabelOpacity,
  countryLineOpacity,
  oceanLabelOpacity,
  stateLineOpacity,
} from "../lib/atlasBorders";
import {
  COAST_GENERAL_DISTANCE,
  coastLodWeights,
  coastWideOptions,
  generalizeCoastLines,
} from "../lib/coastLod";
import {
  countryDisplayName,
  longestRingCentroid,
  OCEAN_LABELS,
  type AtlasPlace,
} from "../lib/atlasLabels";
import { parseBorderLines } from "../lib/borderLines";
import { geometryToRings, type GeoGeometry } from "../lib/geojson";
import { fetchJson } from "../lib/net";
import { ICONS } from "../ui/icons";
import { AtlasLabelLayer } from "./atlasLabelLayer";
import type { HaloStyle } from "./haloLines";
import { GLOBE_RADIUS, once, type MapOverlay } from "./types";

interface FeatureCollection {
  features: { properties?: { name?: string }; geometry: GeoGeometry }[];
}

/**
 * Coastlines and borders from Natural Earth (public domain).
 *
 * Country coasts load with the toggle and draw above the science colour, with
 * a light core and a dark edge so they read on a bright or a dark layer.
 * Far away that coast is a quieter copy of the same lines: a bend or an
 * island only a few pixels across is left out, so a ragged archipelago does
 * not turn into a scribble. State and province lines get the same quiet
 * copy, or their fine shores would draw the scribble back. The full line
 * fades in as the camera comes closer, and the two crossfade so the stroke
 * never pops or doubles.
 * State and province lines fade in once a country fills the view, then a
 * tighter set up close. US county lines are a further step, and only while
 * the view is over the United States. A few large country and ocean names
 * sit on the same view. Zoom fades the weight so a whole-Earth picture stays
 * quiet and a closer one stays crisp.
 */
/** Start fetching state lines just before they fade in. */
const STATE_ARM_DISTANCE = 3.05;
const DETAIL_DISTANCE = 1.5;
/** Close enough that a state fills the view and county lines are readable. */
const COUNTY_DISTANCE = 1.28;

const BORDER_STYLE: HaloStyle = {
  // Outer width of the stroke, in CSS pixels. The light core is inside it.
  widthPx: 2.15,
  core: 0xffffff,
  halo: 0x07090e,
};

export class BordersOverlay implements MapOverlay {
  readonly id = "borders";
  readonly label = "Borders";
  readonly detail = "Coastlines and borders on the data";
  readonly icon = ICONS.borders;
  readonly object = new Group();

  private countryMesh: Object3D | null = null;
  /** Full country rings, kept so the wide copy can be rebuilt for a new screen. */
  private countryLines: ReadonlyArray<
    ReadonlyArray<readonly [number, number]>
  > = [];
  /** Quieter coast, drawn only while the camera is far out. */
  private wideMesh: Object3D | null = null;
  private wideHeight = 0;
  private wideFov = 0;
  private states: Object3D | null = null;
  /** Full province lines, kept so the quiet copy can be rebuilt. */
  private stateLines: ReadonlyArray<ReadonlyArray<readonly [number, number]>> =
    [];
  private stateWide: Object3D | null = null;
  private stateWideHeight = 0;
  private stateWideFov = 0;
  private detailMesh: Object3D | null = null;
  private labels: AtlasLabelLayer | null = null;
  private statesStarted = false;
  private detailStarted = false;
  private halo: typeof import("./haloLines") | undefined;
  /** County sync, loaded only after the camera has moved in close. */
  private us?: (camera: PerspectiveCamera) => void;

  constructor(
    private readonly countriesUrl = `${import.meta.env.BASE_URL}data/countries.geojson`,
    private readonly statesUrl = `${import.meta.env.BASE_URL}data/admin1-lines.json`,
    private readonly detailUrl = `${import.meta.env.BASE_URL}data/admin1-detail.json`
  ) {
    this.object.visible = false;
  }

  private readonly loadOnce = once(() => this.loadCountries());

  ensureLoaded(): Promise<void> {
    return this.loadOnce();
  }

  update(
    camera: PerspectiveCamera,
    viewportHeightPx = window.innerHeight
  ): void {
    this.halo?.setHaloResolution(
      this.object,
      window.innerWidth,
      window.innerHeight
    );
    if (!this.object.visible) return;
    const distance = camera.position.length();
    const countries = countryLineOpacity(distance);
    const states = stateLineOpacity(distance);
    if (this.countryLines.length > 0 && this.halo) {
      this.rebuildWide(camera.fov, viewportHeightPx);
    }
    const weights = coastLodWeights(distance);
    // No wide mesh yet (or it failed): keep the full line, so the coast
    // never disappears.
    const detailOpacity = this.wideMesh
      ? countries * weights.detail
      : countries;
    const wideOpacity = this.wideMesh ? countries * weights.general : 0;
    if (this.countryMesh && this.halo) {
      this.halo.setHaloOpacity(this.countryMesh, detailOpacity);
    }
    if (this.wideMesh && this.halo) {
      this.halo.setHaloOpacity(this.wideMesh, wideOpacity);
    }
    if (distance < STATE_ARM_DISTANCE) {
      this.arm("statesStarted", "states", this.statesUrl, 1.0032, 1.55);
    }
    if (this.stateLines.length > 0 && this.halo) {
      this.rebuildStateWide(camera.fov, viewportHeightPx);
    }
    const stateDetail = this.stateWide ? states * weights.detail : states;
    const stateGeneral = this.stateWide ? states * weights.general : 0;
    if (this.states && this.halo) {
      this.halo.setHaloOpacity(this.states, stateDetail);
    }
    if (this.stateWide && this.halo) {
      this.halo.setHaloOpacity(this.stateWide, stateGeneral);
    }
    const showDetail = distance < DETAIL_DISTANCE && states > 0.2;
    if (showDetail) {
      this.arm("detailStarted", "detailMesh", this.detailUrl, 1.0036, 1.4);
    }
    if (this.detailMesh && this.halo) {
      this.halo.setHaloOpacity(this.detailMesh, showDetail ? states : 0);
    }
    if (distance < COUNTY_DISTANCE) {
      if (this.us) this.us(camera);
      else this.loadUs(camera);
    }
    this.labels?.update(
      camera,
      viewportHeightPx,
      countryLabelOpacity(distance) * countries,
      oceanLabelOpacity(distance) * countries
    );
  }

  private loadUs(camera: PerspectiveCamera): void {
    this.us = () => undefined;
    void import("./usCounties")
      .then((mod) => {
        this.us = (next) => mod.syncUsCounties(this.object, next);
        this.us(camera);
      })
      .catch(() => {
        this.us = undefined;
      });
  }

  private async loadCountries(): Promise<void> {
    const data = await fetchJson<FeatureCollection>(this.countriesUrl);
    const lines: ReturnType<typeof geometryToRings> = [];
    const places: AtlasPlace[] = [];
    for (const feature of data.features) {
      const rings = geometryToRings(feature.geometry);
      lines.push(...rings);
      const name = countryDisplayName(feature.properties?.name);
      if (!name) continue;
      const anchor = longestRingCentroid(rings);
      if (!anchor) continue;
      places.push({
        name,
        lat: anchor.lat,
        lon: anchor.lon,
        kind: "country",
      });
    }
    places.push(...OCEAN_LABELS);
    this.countryLines = lines;
    this.countryMesh = await this.addLines(
      lines,
      GLOBE_RADIUS * 1.003,
      BORDER_STYLE.widthPx
    );
    const height = typeof window === "undefined" ? 900 : window.innerHeight;
    this.rebuildWide(45, height);
    this.labels = new AtlasLabelLayer(places);
    this.object.add(this.labels.object);
  }

  private arm(
    flag: "statesStarted" | "detailStarted",
    slot: "states" | "detailMesh",
    url: string,
    lift: number,
    widthPx: number
  ): void {
    if (this[flag]) return;
    this[flag] = true;
    void this.fetchLines(url)
      .then(async (lines) => {
        const mesh = await this.addLines(lines, GLOBE_RADIUS * lift, widthPx);
        this[slot] = mesh;
        if (mesh) mesh.visible = true;
        if (slot === "states") {
          this.stateLines = lines;
          this.rebuildStateWide(
            this.wideFov || 45,
            this.wideHeight ||
              (typeof window === "undefined" ? 900 : window.innerHeight)
          );
        }
      })
      .catch(() => {
        this[flag] = false;
      });
  }

  private async fetchLines(
    url: string
  ): Promise<Array<Array<[number, number]>>> {
    return parseBorderLines(await fetchJson<unknown>(url));
  }

  /**
   * Build the quiet coast for this screen. The tolerance is the one at
   * {@link COAST_GENERAL_DISTANCE}, the closest the quiet line is shown
   * alone, so farther out it only gets cleaner. A small resize keeps the
   * mesh; a real one (turning a phone) rebuilds it.
   */
  private rebuildWide(fovDeg: number, viewportHeightPx: number): void {
    if (!this.halo || this.countryLines.length === 0) return;
    const height = Math.max(1, viewportHeightPx);
    const fov = Number.isFinite(fovDeg) && fovDeg > 1 ? fovDeg : 45;
    if (
      this.wideMesh &&
      Math.abs(height - this.wideHeight) / Math.max(this.wideHeight, 1) <
        0.12 &&
      Math.abs(fov - this.wideFov) < 0.5
    ) {
      return;
    }
    const lines = generalizeCoastLines(
      this.countryLines,
      coastWideOptions({
        distance: COAST_GENERAL_DISTANCE,
        fovDeg: fov,
        viewportHeightPx: height,
      })
    );
    const mesh = this.halo.haloLineMesh(lines, GLOBE_RADIUS * 1.003, {
      ...BORDER_STYLE,
    });
    this.disposeWide();
    this.wideHeight = height;
    this.wideFov = fov;
    this.wideMesh = mesh;
    if (mesh) this.object.add(mesh);
  }

  /** Same quiet treatment for province lines. Same width as the full set. */
  private rebuildStateWide(fovDeg: number, viewportHeightPx: number): void {
    if (!this.halo || this.stateLines.length === 0) return;
    const height = Math.max(1, viewportHeightPx);
    const fov = Number.isFinite(fovDeg) && fovDeg > 1 ? fovDeg : 45;
    if (
      this.stateWide &&
      Math.abs(height - this.stateWideHeight) /
        Math.max(this.stateWideHeight, 1) <
        0.12 &&
      Math.abs(fov - this.stateWideFov) < 0.5
    ) {
      return;
    }
    const lines = generalizeCoastLines(
      this.stateLines,
      coastWideOptions({
        distance: COAST_GENERAL_DISTANCE,
        fovDeg: fov,
        viewportHeightPx: height,
      })
    );
    const mesh = this.halo.haloLineMesh(lines, GLOBE_RADIUS * 1.0032, {
      ...BORDER_STYLE,
      widthPx: 1.55,
    });
    this.disposeMesh(this.stateWide);
    this.stateWideHeight = height;
    this.stateWideFov = fov;
    this.stateWide = mesh;
    if (mesh) this.object.add(mesh);
  }

  private disposeWide(): void {
    this.disposeMesh(this.wideMesh);
    this.wideMesh = null;
  }

  private disposeMesh(mesh: Object3D | null): void {
    if (!mesh) return;
    this.object.remove(mesh);
    mesh.traverse((child) => {
      const drawn = child as Mesh;
      drawn.geometry?.dispose();
      const material = drawn.material;
      if (Array.isArray(material)) material.forEach((item) => item.dispose());
      else material?.dispose();
    });
  }

  private async addLines(
    lines: ReadonlyArray<ReadonlyArray<readonly [number, number]>>,
    radius: number,
    widthPx: number
  ): Promise<Object3D | null> {
    this.halo ??= await import("./haloLines");
    const mesh = this.halo.haloLineMesh(lines, radius, {
      ...BORDER_STYLE,
      widthPx,
    });
    if (mesh) this.object.add(mesh);
    return mesh;
  }
}
