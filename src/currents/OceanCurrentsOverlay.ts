import { Group, Vector3, type Mesh, type PerspectiveCamera } from "three";
import { geodeticLatLngToVector3 } from "../lib/geo";
import { ICONS } from "../ui/icons";
import { claimMarkerTap, welcomeInspectBlocked } from "../overlays/inspectTap";
import {
  GLOBE_RADIUS,
  once,
  type MapOverlay,
  type OverlaySelection,
} from "../overlays/types";
import { markerTapIsCoarse, markerTapSlopPx } from "../overlays/markerPick";
import {
  COOL_COLOR,
  COOL_GLOW,
  currentById,
  OCEAN_CURRENTS,
  WARM_COLOR,
  WARM_GLOW,
  type OceanCurrent,
} from "./dataset";
import {
  glowLineMesh,
  setGlowOpacity,
  setGlowResolution,
  setGlowTime,
} from "./glowLines";
import { mountCurrentsPanel, type CurrentsPanel } from "./panel";
import { pickNearestCurrent, smoothCurrentPath, type PathSample } from "./path";
import {
  defaultCurrentsState,
  selectCurrent,
  selectedCurrent,
  setCurrentFilter,
  visibleCurrents,
  type CurrentFilter,
  type CurrentsViewState,
} from "./state";

export const CURRENTS_FLY_EVENT = "roamingeye:fly-view";

interface DrawnCurrent {
  current: OceanCurrent;
  samples: PathSample[];
}

/**
 * Warm and cool ocean currents as glowing flow lines, with a compact
 * list, filter, and plain-language card.
 */
export class OceanCurrentsOverlay implements MapOverlay {
  readonly id = "currents";
  readonly label = "Ocean currents";
  readonly detail = "Warm and cool flows on the sea";
  readonly icon = ICONS.currents;
  readonly object = new Group();

  private state: CurrentsViewState = defaultCurrentsState();
  private panel: CurrentsPanel | null = null;
  private warmMesh: Mesh | null = null;
  private coolMesh: Mesh | null = null;
  private drawn: DrawnCurrent[] = [];
  private startedAt = 0;
  private tapsInstalled = false;
  private camera: PerspectiveCamera | null = null;
  private readonly radius = GLOBE_RADIUS * 1.006;
  private readonly projected = new Vector3();

  constructor() {
    this.object.visible = false;
    this.object.renderOrder = 2;
    this.object.name = "ocean-currents";
  }

  private readonly loadOnce = once(() => this.load());

  ensureLoaded(): Promise<void> {
    return this.loadOnce();
  }

  update(camera: PerspectiveCamera, viewportHeightPx: number): void {
    this.camera = camera;
    const shown = this.isShown();
    this.panel?.setVisible(shown);
    if (!shown) return;
    const width = typeof window === "undefined" ? 1 : window.innerWidth;
    if (this.warmMesh)
      setGlowResolution(this.warmMesh, width, viewportHeightPx);
    if (this.coolMesh)
      setGlowResolution(this.coolMesh, width, viewportHeightPx);
    const time =
      typeof performance === "undefined"
        ? 0
        : (performance.now() - this.startedAt) / 1000;
    if (this.warmMesh) setGlowTime(this.warmMesh, time);
    if (this.coolMesh) setGlowTime(this.coolMesh, time);
    this.syncMeshes();
  }

  pick(
    x: number,
    y: number,
    camera: PerspectiveCamera,
    viewportWidth: number,
    viewportHeight: number
  ): OverlaySelection | null {
    if (!this.isShown() || this.drawn.length === 0) return null;
    const slop = markerTapSlopPx(markerTapIsCoarse());
    const projected = this.drawn
      .filter((row) =>
        visibleCurrents(this.state.filter).some(
          (current) => current.id === row.current.id
        )
      )
      .map((row) => ({
        id: row.current.id,
        samples: row.samples.map((sample) =>
          this.projectSample(sample, camera, viewportWidth, viewportHeight)
        ),
      }));
    const hit = pickNearestCurrent(projected, x, y, slop);
    if (!hit) return null;
    const current = currentById(hit.id);
    if (!current) return null;
    const world = geodeticLatLngToVector3(
      current.focus.lat,
      current.focus.lon,
      this.radius
    );
    return {
      id: `current:${current.id}`,
      title: current.name,
      lat: current.focus.lat,
      lon: current.focus.lon,
      x: world.x,
      y: world.y,
      z: world.z,
      screenDist: hit.dist,
      fields: [
        { label: "Kind", value: current.kind === "warm" ? "Warm" : "Cool" },
        { label: "Weather", value: current.weather },
      ],
      note: current.fact,
    };
  }

  private isShown(): boolean {
    return this.object.visible && (this.object.parent?.visible ?? true);
  }

  private async load(): Promise<void> {
    this.startedAt = typeof performance === "undefined" ? 0 : performance.now();
    this.drawn = OCEAN_CURRENTS.map((current) => ({
      current,
      samples: smoothCurrentPath(current.path, 8),
    }));
    this.rebuildMeshes();
    if (typeof document !== "undefined") {
      this.panel = mountCurrentsPanel({
        onFilter: (filter) => this.applyFilter(filter),
        onSelect: (id) => this.choose(id, true),
        onCloseCard: () => this.choose(null, false),
      });
      this.panel.render(this.state, selectedCurrent(this.state));
      this.panel.setVisible(this.isShown());
      this.installTaps();
    }
  }

  private rebuildMeshes(): void {
    if (this.warmMesh) {
      this.object.remove(this.warmMesh);
      this.warmMesh.geometry.dispose();
      this.warmMesh = null;
    }
    if (this.coolMesh) {
      this.object.remove(this.coolMesh);
      this.coolMesh.geometry.dispose();
      this.coolMesh = null;
    }
    const warm = glowLineMesh(
      OCEAN_CURRENTS.filter((current) => current.kind === "warm").map(
        (current) => current.path
      ),
      this.radius,
      { widthPx: 9.5, core: WARM_COLOR, glow: WARM_GLOW }
    );
    const cool = glowLineMesh(
      OCEAN_CURRENTS.filter((current) => current.kind === "cool").map(
        (current) => current.path
      ),
      this.radius,
      { widthPx: 9.5, core: COOL_COLOR, glow: COOL_GLOW }
    );
    if (warm) {
      this.warmMesh = warm.mesh;
      this.object.add(warm.mesh);
    }
    if (cool) {
      this.coolMesh = cool.mesh;
      this.object.add(cool.mesh);
    }
    this.syncMeshes();
  }

  private syncMeshes(): void {
    const filter = this.state.filter;
    const selected = this.state.selectedId;
    if (this.warmMesh) {
      const on = filter !== "cool";
      setGlowOpacity(this.warmMesh, on ? (selected ? 0.92 : 1) : 0);
    }
    if (this.coolMesh) {
      const on = filter !== "warm";
      setGlowOpacity(this.coolMesh, on ? (selected ? 0.92 : 1) : 0);
    }
  }

  private applyFilter(filter: CurrentFilter): void {
    this.state = setCurrentFilter(this.state, filter);
    this.syncMeshes();
    this.panel?.render(this.state, selectedCurrent(this.state));
  }

  private choose(id: string | null, fly: boolean): void {
    this.state = selectCurrent(this.state, id);
    this.syncMeshes();
    const current = selectedCurrent(this.state);
    this.panel?.render(this.state, current);
    if (fly && current && typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent(CURRENTS_FLY_EVENT, {
          detail: {
            lat: current.focus.lat,
            lon: current.focus.lon,
            distance: current.focus.distance,
          },
        })
      );
    }
  }

  private projectSample(
    sample: PathSample,
    camera: PerspectiveCamera,
    width: number,
    height: number
  ): { x: number; y: number; facing: boolean } {
    const world = geodeticLatLngToVector3(sample.lat, sample.lon, this.radius);
    const facing =
      world.dot(camera.position) >
      0.08 * world.length() * camera.position.length();
    this.projected.copy(world).project(camera);
    return {
      x: (this.projected.x * 0.5 + 0.5) * width,
      y: (-this.projected.y * 0.5 + 0.5) * height,
      facing: facing && this.projected.z < 1,
    };
  }

  private installTaps(): void {
    if (this.tapsInstalled || typeof document === "undefined") return;
    const canvas = document.querySelector<HTMLCanvasElement>("#globe");
    if (!canvas) return;
    this.tapsInstalled = true;
    let down: { x: number; y: number } | null = null;
    let dragged = false;
    canvas.addEventListener(
      "pointerdown",
      (event) => {
        if (event.button !== 0) return;
        down = { x: event.clientX, y: event.clientY };
        dragged = false;
      },
      true
    );
    canvas.addEventListener(
      "pointermove",
      (event) => {
        if (!down) return;
        if (Math.hypot(event.clientX - down.x, event.clientY - down.y) > 10) {
          dragged = true;
        }
      },
      true
    );
    canvas.addEventListener(
      "pointerup",
      (event) => {
        const start = down;
        const moved = dragged;
        down = null;
        if (!start || moved || event.button !== 0) return;
        if (!this.isShown() || welcomeInspectBlocked()) return;
        const camera = this.camera;
        if (!camera) return;
        const rect = canvas.getBoundingClientRect();
        const hit = this.pick(
          event.clientX - rect.left,
          event.clientY - rect.top,
          camera,
          rect.width,
          rect.height
        );
        if (!hit) return;
        claimMarkerTap(event);
        const id = hit.id.replace(/^current:/, "");
        this.choose(id, true);
      },
      true
    );
  }
}
