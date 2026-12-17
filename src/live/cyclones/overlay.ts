import {
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  Points,
  PointsMaterial,
  SRGBColorSpace,
  Vector3,
  type PerspectiveCamera,
} from "three";
import { geodeticLatLngToVector3 } from "../../lib/geo";
import {
  GLOBE_RADIUS,
  once,
  type MapOverlay,
  type OverlaySelection,
} from "../../overlays/types";
import {
  DataDelayNotice,
  ensureDataDelayStack,
} from "../../ui/DataDelayNotice";
import { ICONS } from "../../ui/icons";
import { EntityCard } from "../../ui/EntityCard";
import { pickNearest } from "../satellites/pick";
import {
  stormCardFields,
  stormGlyphInk,
  stormMarkerColor,
  stormNote,
  stormTitle,
} from "./format";
import { loadCycloneBundle } from "./fallback";
import { cyclonesDataUrl } from "./parse";
import {
  coneFillGeometry,
  headingArrow,
  linePositionsFromLonLat,
  loopPositionsFromRing,
  ribbonFromCenterline,
  triangleOnGlobe,
} from "./render";
import type { CycloneStorm, CyclonesBundle } from "./types";

/** Bright enough that night vision and noir still keep the shape. */
const TRACK_CORE = 0xffc94a;
const TRACK_EDGE = 0x2c1c0e;
const CONE_FILL = 0xfff4d8;
const CONE_EDGE = 0xfff6d4;
const CONE_EDGE_DARK = 0x3a2412;
const TRACK_EDGE_HALF = 0.016;
const TRACK_CORE_HALF = 0.01;
const ARROW_SHAFT_HALF = 0.005;
const CONE_EDGE_DARK_HALF = 0.006;
const CONE_EDGE_HALF = 0.0036;
/** Hide a label once the storm turns past the limb. */
const FRONT_FACING_DOT = 0.15;

const HURRICANE_GLYPH =
  `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">` +
  `<path d="M16 12.8 L16.9 12.6 L17.9 12.6 L18.9 13 L19.9 13.7 L20.7 14.7 L21.2 15.9 L21.3 17.3 L21.1 18.8 L20.5 20.2 L19.5 21.5 L18 22.5 L16.3 23.1 L14.4 23.3 L12.5 22.9 L10.6 22.1 L8.9 20.7 L7.7 18.8 L6.9 16.6 L6.7 14.2 L7.2 11.8 L8.3 9.4 L10.1 7.4 L12.3 5.9 L15 5 L17.9 4.7 L20.9 5.3 L23.6 6.6 L26 8.7" stroke="currentColor" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round"/>` +
  `<circle cx="16" cy="16" r="2.5" fill="currentColor"/>` +
  `</svg>`;

const EMPTY_STORM = "No hurricanes or tropical storms are active right now";

function createStormLegend(): HTMLElement {
  const root = document.createElement("section");
  root.className = "live-key";
  root.hidden = true;
  root.setAttribute("aria-label", "How to read a storm");
  const title = document.createElement("p");
  title.className = "live-key__title";
  title.textContent = "Storms";
  const path = document.createElement("p");
  path.className = "live-key__line";
  path.textContent = "The gold line is the path so far.";
  const cone = document.createElement("p");
  cone.className = "live-key__line";
  cone.textContent = "The pale area is where it may go next.";
  root.append(title, path, cone);
  const stack = document.querySelector("#legend-stack");
  (stack ?? document.querySelector("#app") ?? document.body).append(root);
  return root;
}

let dotTexture: CanvasTexture | undefined;

function trackDotTexture(): CanvasTexture {
  if (dotTexture) return dotTexture;
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 24, 0, Math.PI * 2);
    ctx.fillStyle = "#2c1c0e";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 14, 0, Math.PI * 2);
    ctx.fillStyle = "#fff6d0";
    ctx.fill();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  dotTexture = texture;
  return texture;
}

function surfaceMaterial(
  color: number,
  opacity: number,
  alwaysTransparent = false
): MeshBasicMaterial {
  return new MeshBasicMaterial({
    color,
    // A fully opaque mesh is drawn before every transparent one, which hid
    // the bright track core under its wider dark edge. Keep the core in the
    // transparent pass so render order can put it on top.
    transparent: alwaysTransparent || opacity < 1,
    opacity,
    depthWrite: false,
    side: DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
}

export interface CyclonesHost {
  canvas: HTMLCanvasElement;
  camera: PerspectiveCamera;
}

/**
 * Active NHC tropical cyclones: position marker, forecast track, and cone.
 * Data is the live hurricane map. The saved file is only a spare.
 */
export class CyclonesOverlay implements MapOverlay {
  readonly id = "cyclones";
  readonly label = "Cyclones";
  readonly detail = "Active Atlantic and East Pacific storms";
  readonly group = "live" as const;
  readonly icon = ICONS.cyclones;
  readonly object: Group;
  readonly reportsOwnLoadErrors = true;

  private readonly radius = GLOBE_RADIUS * 1.006;
  private readonly card = new EntityCard();
  private readonly loadOnce = once(() => this.load());
  private bundle: CyclonesBundle | null = null;
  private storms: CycloneStorm[] = [];
  private screenPoints: { x: number; y: number }[] = [];
  private readonly scratch = new Vector3();
  private readonly cameraDir = new Vector3();
  private emptyNote: HTMLElement | null = null;
  private readonly legend: HTMLElement;
  private readonly delay = new DataDelayNotice();
  private readonly markerLayer: HTMLDivElement;
  private readonly markerEls: HTMLElement[] = [];
  private readonly coneFills: MeshBasicMaterial[] = [];

  constructor(
    object: Group,
    private readonly host: CyclonesHost,
    private readonly onEmpty: (message: string | null) => void,
    private readonly url = cyclonesDataUrl()
  ) {
    this.object = object;
    this.object.visible = false;
    // Today's Earth is group order 1. A later group is what keeps the
    // track and the cone on top of that photo.
    this.object.renderOrder = 2;
    this.legend = createStormLegend();
    this.markerLayer = document.createElement("div");
    this.markerLayer.className = "cyclone-markers";
    this.markerLayer.hidden = true;
    this.markerLayer.setAttribute("aria-hidden", "true");
    (document.querySelector("#app") ?? document.body).append(this.markerLayer);
    this.card.onClose = () => this.card.hide();
    this.card.onFollow = () => {
      /* Follow is only for satellites; hide button via CSS class. */
    };
    this.card.root.classList.add("entity-card--no-follow");
  }

  ensureLoaded(): Promise<void> {
    return this.loadOnce();
  }

  /** Active storms already parsed. Empty until loaded. */
  nearbyBundle(): { storms: CycloneStorm[] } {
    return { storms: this.storms };
  }

  get empty(): boolean {
    return this.storms.length === 0;
  }

  private async load(): Promise<void> {
    this.bundle = await loadCycloneBundle(this.url);
    this.storms = this.bundle.storms;
    this.clearGeometry();

    if (this.storms.length === 0) {
      this.onEmpty(EMPTY_STORM);
      this.ensureEmptyNote();
      this.emptyNote!.hidden = false;
      return;
    }
    if (this.emptyNote) this.emptyNote.hidden = true;
    this.onEmpty(null);
    for (const storm of this.storms) {
      this.addStormGeometry(storm);
    }
    this.rebuildMarkers();
  }

  private clearGeometry(): void {
    while (this.object.children.length > 0) {
      const child = this.object.children[0]!;
      this.object.remove(child);
      child.traverse((node) => {
        const drawn = node as Mesh | Points;
        drawn.geometry?.dispose();
        const material = (drawn as { material?: { dispose?: () => void } })
          .material;
        material?.dispose?.();
      });
    }
    this.markerLayer.replaceChildren();
    this.markerEls.length = 0;
    this.coneFills.length = 0;
  }

  private addMesh(
    positions: Float32Array,
    indices: Uint32Array,
    material: MeshBasicMaterial,
    renderOrder: number
  ): void {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    geometry.setIndex(Array.from(indices));
    const mesh = new Mesh(geometry, material);
    mesh.renderOrder = renderOrder;
    mesh.frustumCulled = false;
    this.object.add(mesh);
  }

  private addStormGeometry(storm: CycloneStorm): void {
    const outer = storm.cone?.coordinates[0];
    if (outer) {
      const fill = coneFillGeometry(outer, this.radius * 1.001);
      if (fill) {
        const material = surfaceMaterial(CONE_FILL, 0.34);
        this.coneFills.push(material);
        this.addMesh(fill.positions, fill.indices, material, 1);
      }
      const outline = loopPositionsFromRing(outer, this.radius * 1.003);
      const edgeDark = ribbonFromCenterline(
        outline,
        this.radius * 1.003,
        CONE_EDGE_DARK_HALF
      );
      const edge = ribbonFromCenterline(
        outline,
        this.radius * 1.004,
        CONE_EDGE_HALF
      );
      if (edgeDark) {
        this.addMesh(
          edgeDark.positions,
          edgeDark.indices,
          surfaceMaterial(CONE_EDGE_DARK, 0.9),
          2
        );
      }
      if (edge) {
        this.addMesh(
          edge.positions,
          edge.indices,
          surfaceMaterial(CONE_EDGE, 0.95),
          3
        );
      }
    }
    if (!storm.track) return;
    const center = linePositionsFromLonLat(
      storm.track.coordinates,
      this.radius * 1.006
    );
    const edge = ribbonFromCenterline(
      center,
      this.radius * 1.006,
      TRACK_EDGE_HALF
    );
    const core = ribbonFromCenterline(
      center,
      this.radius * 1.008,
      TRACK_CORE_HALF
    );
    if (edge) {
      this.addMesh(
        edge.positions,
        edge.indices,
        surfaceMaterial(TRACK_EDGE, 1),
        4
      );
    }
    if (core) {
      this.addMesh(
        core.positions,
        core.indices,
        surfaceMaterial(TRACK_CORE, 1, true),
        5
      );
    }
    this.addHeadingArrow(storm);
  }

  /** A short gold arrow so the forecast heading reads at a wide frame. */
  private addHeadingArrow(storm: CycloneStorm): void {
    const track = storm.track?.coordinates;
    if (!track) return;
    const arrow = headingArrow(
      track,
      storm.movementDirDeg,
      storm.movementSpeedMph
    );
    if (!arrow) return;
    const radius = this.radius * 1.012;
    const shaft = ribbonFromCenterline(
      linePositionsFromLonLat(arrow.shaft, radius),
      radius,
      ARROW_SHAFT_HALF
    );
    if (shaft) {
      this.addMesh(
        shaft.positions,
        shaft.indices,
        surfaceMaterial(TRACK_CORE, 1, true),
        6
      );
    }
    const head = triangleOnGlobe(arrow.head, radius);
    if (head) {
      this.addMesh(
        head.positions,
        head.indices,
        surfaceMaterial(TRACK_CORE, 1, true),
        6
      );
    }
  }

  private rebuildMarkers(): void {
    this.markerLayer.replaceChildren();
    this.markerEls.length = 0;
    const dots: number[] = [];
    for (const storm of this.storms) {
      const el = document.createElement("div");
      el.className = "cyclone-marker";
      el.hidden = true;
      const fill = stormMarkerColor(storm);
      const icon = document.createElement("span");
      icon.className = "cyclone-marker__icon";
      icon.style.background = fill;
      icon.style.color = stormGlyphInk(fill);
      icon.innerHTML = HURRICANE_GLYPH;
      const name = document.createElement("span");
      name.className = "cyclone-marker__name";
      name.textContent = storm.name;
      el.append(icon, name);
      this.markerLayer.append(el);
      this.markerEls.push(el);
      const track = storm.track?.coordinates;
      const samples =
        track && track.length > 0 ? track : [[storm.lon, storm.lat]];
      for (const position of samples) {
        const point = geodeticLatLngToVector3(
          position[1],
          position[0],
          this.radius * 1.01
        );
        dots.push(point.x, point.y, point.z);
      }
    }
    if (dots.length >= 3) {
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new Float32BufferAttribute(dots, 3));
      const marker = new Points(
        geometry,
        new PointsMaterial({
          color: 0xffffff,
          size: 12,
          sizeAttenuation: false,
          map: trackDotTexture(),
          transparent: true,
          depthWrite: false,
          depthTest: true,
        })
      );
      marker.renderOrder = 6;
      marker.frustumCulled = false;
      this.object.add(marker);
    }
    this.wirePointer();
  }

  private wired = false;

  private wirePointer(): void {
    if (this.wired) return;
    this.wired = true;
    let pointer: { x: number; y: number } | null = null;
    let moved = false;
    this.host.canvas.addEventListener("pointerdown", (event) => {
      if (event.button !== 0 || !this.object.visible) return;
      pointer = { x: event.clientX, y: event.clientY };
      moved = false;
    });
    this.host.canvas.addEventListener("pointermove", (event) => {
      if (!pointer) return;
      if (
        Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) > 8
      ) {
        moved = true;
      }
    });
    this.host.canvas.addEventListener(
      "pointerup",
      (event) => {
        const start = pointer;
        pointer = null;
        if (!start || moved || event.button !== 0 || !this.object.visible)
          return;
        const hit = this.pickInternal(
          event.clientX,
          event.clientY,
          this.host.camera
        );
        if (!hit) return;
        this.card.show({
          title: hit.title,
          fields: hit.fields,
          note: stormNote(),
          following: false,
        });
        // A storm card is the answer for this tap, so the climate chart
        // stays closed.
        event.preventDefault();
      },
      true
    );
  }

  pick(
    clientX: number,
    clientY: number,
    camera: PerspectiveCamera,
    viewportWidth: number,
    viewportHeight: number
  ): OverlaySelection | null {
    void viewportWidth;
    void viewportHeight;
    return this.pickInternal(clientX, clientY, camera);
  }

  private pickInternal(
    clientX: number,
    clientY: number,
    camera: PerspectiveCamera
  ): OverlaySelection | null {
    if (this.storms.length === 0 || !this.object.visible) return null;
    const rect = this.host.canvas.getBoundingClientRect();
    const pointerX = clientX - rect.left;
    const pointerY = clientY - rect.top;
    this.projectMarkers(camera, rect.width, rect.height);
    const index = pickNearest(this.screenPoints, pointerX, pointerY, 36);
    if (index === null) return null;
    const storm = this.storms[index];
    if (!storm) return null;
    const v = geodeticLatLngToVector3(storm.lat, storm.lon, this.radius);
    const point = this.screenPoints[index];
    if (!point) return null;
    return {
      id: `cyclone:${storm.id}`,
      title: stormTitle(storm),
      lat: storm.lat,
      lon: storm.lon,
      x: v.x,
      y: v.y,
      z: v.z,
      screenDist: Math.hypot(point.x - pointerX, point.y - pointerY),
      fields: stormCardFields(storm),
    };
  }

  update(camera: PerspectiveCamera): void {
    this.delay.render(
      { feed: "cyclones", updatedAt: this.bundle?.generated || null },
      this.object.visible
    );
    if (this.emptyNote) {
      this.emptyNote.hidden = !this.object.visible || this.storms.length > 0;
    }
    const show = this.object.visible && this.storms.length > 0;
    this.legend.hidden = !show;
    this.markerLayer.hidden = !show;
    this.syncConeLook();
    if (!show) return;
    this.placeMarkers(camera);
  }

  /**
   * Night vision and the other grades crush a mid-tone tint, so the cone
   * goes lighter and a little less transparent while one of those is on.
   * Natural keeps a warm tint you can see the land through.
   */
  private syncConeLook(): void {
    const look = document.documentElement.dataset.look ?? "natural";
    const graded = look !== "natural";
    for (const material of this.coneFills) {
      material.color.setHex(graded ? 0xfff8e8 : CONE_FILL);
      material.opacity = graded ? 0.48 : 0.34;
      material.transparent = true;
      material.needsUpdate = true;
    }
  }

  private ensureEmptyNote(): void {
    if (this.emptyNote) return;
    const note = document.createElement("div");
    note.className = "cyclones-empty";
    note.setAttribute("role", "status");
    note.textContent = EMPTY_STORM;
    // Same stack as the delay pill, so the two sit one above the other
    // and the dock measurement can keep both off the timeline.
    ensureDataDelayStack().append(note);
    this.emptyNote = note;
    note.hidden = true;
  }

  private placeMarkers(camera: PerspectiveCamera): void {
    const rect = this.host.canvas.getBoundingClientRect();
    const origin = this.markerLayer.getBoundingClientRect();
    this.cameraDir.copy(camera.position).normalize();
    for (let index = 0; index < this.storms.length; index += 1) {
      const storm = this.storms[index]!;
      const el = this.markerEls[index];
      if (!el) continue;
      const normal = geodeticLatLngToVector3(storm.lat, storm.lon, 1);
      const facing = normal.dot(this.cameraDir) > FRONT_FACING_DOT;
      el.hidden = !facing;
      if (!facing) continue;
      this.scratch.copy(normal).project(camera);
      const x =
        rect.left - origin.left + (this.scratch.x * 0.5 + 0.5) * rect.width;
      const y =
        rect.top - origin.top + (-this.scratch.y * 0.5 + 0.5) * rect.height;
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-18px, -50%)`;
    }
  }

  private projectMarkers(
    camera: PerspectiveCamera,
    width: number,
    height: number
  ): void {
    if (this.screenPoints.length !== this.storms.length) {
      this.screenPoints = new Array(this.storms.length);
    }
    for (let index = 0; index < this.storms.length; index += 1) {
      const storm = this.storms[index]!;
      this.scratch.copy(
        geodeticLatLngToVector3(storm.lat, storm.lon, this.radius)
      );
      this.scratch.project(camera);
      const x = (this.scratch.x * 0.5 + 0.5) * width;
      const y = (-this.scratch.y * 0.5 + 0.5) * height;
      this.screenPoints[index] = { x, y };
    }
  }
}
