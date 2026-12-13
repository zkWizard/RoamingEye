import { Group, Object3D, PerspectiveCamera } from "three";
import { answerNamesOn } from "../lib/answerNames";
import {
  countryLabelOpacity,
  countryLineOpacity,
  COUNTY_ARM_DISTANCE,
  DETAIL_ARM_DISTANCE,
  oceanLabelOpacity,
  STATE_ARM_DISTANCE,
  stateMeshOpacity,
} from "../lib/atlasBorders";
import {
  BORDER_CASING,
  BORDER_CORE,
  BORDER_HALO,
  BORDER_LINE_WORDS,
  BORDER_WIDTH_PX,
  STATE_BORDER_CASING,
  STATE_BORDER_DETAIL_WIDTH_PX,
  STATE_BORDER_WIDTH_PX,
} from "../lib/borderStyle";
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
 * State and province lines stay off on a regional view and fade in once a
 * state is large enough to read. A phone waits longer, and those lines are
 * thinner than the country coasts. A coarser set hands off to a tighter set
 * as you move in, so the two meshes are never both at full strength. US
 * county lines are a further step, and only while the view is over the
 * United States. A few large country and ocean names sit on the same view.
 */

const BORDER_STYLE: HaloStyle = {
  // Outer width of the stroke, in CSS pixels. The light core is inside it.
  widthPx: BORDER_WIDTH_PX,
  core: BORDER_CORE,
  halo: BORDER_HALO,
  casing: BORDER_CASING,
};

export class BordersOverlay implements MapOverlay {
  readonly id = "borders";
  readonly label = "Borders";
  readonly detail = BORDER_LINE_WORDS;
  readonly icon = ICONS.borders;
  readonly object = new Group();

  private countryMesh: Object3D | null = null;
  private states: Object3D | null = null;
  private detailMesh: Object3D | null = null;
  private labels: AtlasLabelLayer | null = null;
  private statesStarted = false;
  private detailStarted = false;
  private halo: typeof import("./haloLines") | undefined;
  /** County sync, loaded only after the camera has moved in close. */
  private us?: (camera: PerspectiveCamera, viewportWidthPx: number) => void;

  constructor(
    private readonly countriesUrl = `${import.meta.env.BASE_URL}data/countries.geojson`,
    private readonly statesUrl = `${import.meta.env.BASE_URL}data/admin1-lines.json`,
    private readonly detailUrl = `${import.meta.env.BASE_URL}data/admin1-detail.json`
  ) {
    this.object.visible = false;
    // Today's Earth is its own group at order 1. A group left at 0
    // paints under that photo, so the lines vanish on the satellite view.
    this.object.renderOrder = 2;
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
    const viewportWidthPx = window.innerWidth;
    const countries = countryLineOpacity(distance);
    const lines = this.borderLinesOn();
    if (this.countryMesh) this.countryMesh.visible = lines;
    if (this.states) this.states.visible = lines;
    if (this.detailMesh) this.detailMesh.visible = lines;
    const states = stateMeshOpacity(distance, viewportWidthPx);
    if (this.countryMesh && this.halo) {
      this.halo.setHaloOpacity(this.countryMesh, countries);
    }
    if (distance < STATE_ARM_DISTANCE) {
      this.arm(
        "statesStarted",
        "states",
        this.statesUrl,
        1.0032,
        STATE_BORDER_WIDTH_PX,
        STATE_BORDER_CASING
      );
    }
    if (this.states && this.halo) {
      // Until the closer mesh has loaded, keep the coarse lines at the full
      // state strength so the handoff does not open a gap.
      const coarse = this.detailMesh
        ? states.coarse
        : states.coarse + states.detail;
      this.halo.setHaloOpacity(this.states, coarse);
    }
    if (distance < DETAIL_ARM_DISTANCE) {
      this.arm(
        "detailStarted",
        "detailMesh",
        this.detailUrl,
        1.0036,
        STATE_BORDER_DETAIL_WIDTH_PX,
        STATE_BORDER_CASING
      );
    }
    if (this.detailMesh && this.halo) {
      this.halo.setHaloOpacity(this.detailMesh, states.detail);
    }
    // Once the county module is in, keep calling it so a zoom-out can hide
    // the lines. The fetch itself waits until the view is close.
    if (this.us) this.us(camera, viewportWidthPx);
    else if (distance < COUNTY_ARM_DISTANCE) this.loadUs(camera);
    // Names on the true-colour photo are not dimmed by the coastline fade.
    // The lines are off, so that fade would hide a name that is still in range.
    const scale = lines ? countries : 1;
    this.labels?.update(
      camera,
      viewportHeightPx,
      countryLabelOpacity(distance) * scale,
      oceanLabelOpacity(distance) * scale
    );
  }

  /**
   * Coastlines stay off on the true-colour photo unless the reader turned
   * them on. A quake answer still asks for the names.
   */
  private borderLinesOn(): boolean {
    if (!answerNamesOn()) return true;
    const button = document.querySelector('[data-overlay="borders"]');
    return (
      button instanceof HTMLElement &&
      button.getAttribute("aria-pressed") === "true"
    );
  }

  private loadUs(camera: PerspectiveCamera): void {
    this.us = () => undefined;
    void import("./usCounties")
      .then((mod) => {
        this.us = (next, viewportWidthPx) =>
          mod.syncUsCounties(this.object, next, viewportWidthPx);
        this.us(camera, window.innerWidth);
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
    this.countryMesh = await this.addLines(
      lines,
      GLOBE_RADIUS * 1.003,
      BORDER_STYLE.widthPx
    );
    this.labels = new AtlasLabelLayer(places);
    this.object.add(this.labels.object);
  }

  private arm(
    flag: "statesStarted" | "detailStarted",
    slot: "states" | "detailMesh",
    url: string,
    lift: number,
    widthPx: number,
    casing: number
  ): void {
    if (this[flag]) return;
    this[flag] = true;
    void this.loadLineFile(url, GLOBE_RADIUS * lift, widthPx, casing)
      .then((mesh) => {
        this[slot] = mesh;
        if (mesh) mesh.visible = true;
      })
      .catch(() => {
        this[flag] = false;
      });
  }

  private async loadLineFile(
    url: string,
    radius: number,
    widthPx: number,
    casing: number
  ): Promise<Object3D | null> {
    const lines = parseBorderLines(await fetchJson<unknown>(url));
    return this.addLines(lines, radius, widthPx, casing);
  }

  private async addLines(
    lines: ReadonlyArray<ReadonlyArray<readonly [number, number]>>,
    radius: number,
    widthPx: number,
    casing: number = BORDER_CASING
  ): Promise<Object3D | null> {
    this.halo ??= await import("./haloLines");
    const mesh = this.halo.haloLineMesh(lines, radius, {
      ...BORDER_STYLE,
      widthPx,
      casing,
    });
    if (mesh) this.object.add(mesh);
    return mesh;
  }
}
