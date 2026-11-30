import {
  BufferGeometry,
  CanvasTexture,
  Float32BufferAttribute,
  Group,
  Line,
  LineBasicMaterial,
  LineLoop,
  Points,
  PointsMaterial,
  SRGBColorSpace,
  Vector3,
  type PerspectiveCamera,
} from "three";
import { fetchJson } from "../../lib/net";
import { latLngToVector3 } from "../../lib/geo";
import {
  GLOBE_RADIUS,
  once,
  type MapOverlay,
  type OverlaySelection,
} from "../../overlays/types";
import { ICONS } from "../../ui/icons";
import { EntityCard } from "../../ui/EntityCard";
import { pickNearest } from "../satellites/pick";
import { stormCardFields, stormTitle } from "./format";
import { cyclonesDataUrl, parseCyclonesBundle } from "./parse";
import { linePositionsFromLonLat, loopPositionsFromRing } from "./render";
import type { CycloneStorm, CyclonesBundle } from "./types";

const MARKER_COLOR = 0xff6b4a;
const TRACK_COLOR = 0xffc857;
const CONE_COLOR = 0xff8f6b;

let disc: CanvasTexture | undefined;

function discTexture(): CanvasTexture {
  if (disc) return disc;
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const half = size / 2;
    const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);
    gradient.addColorStop(0, "rgba(255,180,140,0.95)");
    gradient.addColorStop(0.55, "rgba(255,120,80,0.55)");
    gradient.addColorStop(1, "rgba(255,120,80,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  disc = texture;
  return texture;
}

export interface CyclonesHost {
  canvas: HTMLCanvasElement;
  camera: PerspectiveCamera;
}

/**
 * Active NHC tropical cyclones: position marker, forecast track, and cone.
 * Data is read from public/data/cyclones.json (NHC snapshot via GitHub Action).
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
  private marker: Points | null = null;
  private readonly scratch = new Vector3();
  private emptyNote: HTMLElement | null = null;

  constructor(
    object: Group,
    private readonly host: CyclonesHost,
    private readonly onEmpty: (message: string | null) => void,
    private readonly url = cyclonesDataUrl()
  ) {
    this.object = object;
    this.object.visible = false;
    this.card.onClose = () => this.card.hide();
    this.card.onFollow = () => {
      /* Follow is only for satellites; hide button via CSS class. */
    };
    this.card.root.classList.add("entity-card--no-follow");
  }

  ensureLoaded(): Promise<void> {
    return this.loadOnce();
  }

  get empty(): boolean {
    return this.storms.length === 0;
  }

  private async load(): Promise<void> {
    this.bundle = parseCyclonesBundle(await fetchJson<unknown>(this.url));
    this.storms = this.bundle.storms;
    this.clearGeometry();

    if (this.storms.length === 0) {
      this.onEmpty("No active tropical storms right now");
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
        const line = node as Line | Points;
        line.geometry?.dispose();
        const material = (line as { material?: { dispose?: () => void } })
          .material;
        material?.dispose?.();
      });
    }
    this.marker = null;
  }

  private addStormGeometry(storm: CycloneStorm): void {
    if (storm.track) {
      const positions = linePositionsFromLonLat(
        storm.track.coordinates,
        this.radius * 1.002
      );
      if (positions.length >= 6) {
        const geometry = new BufferGeometry();
        geometry.setAttribute(
          "position",
          new Float32BufferAttribute(positions, 3)
        );
        const line = new Line(
          geometry,
          new LineBasicMaterial({
            color: TRACK_COLOR,
            transparent: true,
            opacity: 0.85,
          })
        );
        line.renderOrder = 2;
        this.object.add(line);
      }
    }
    const outer = storm.cone?.coordinates[0];
    if (outer) {
      const positions = loopPositionsFromRing(outer, this.radius * 1.001);
      if (positions.length >= 9) {
        const geometry = new BufferGeometry();
        geometry.setAttribute(
          "position",
          new Float32BufferAttribute(positions, 3)
        );
        const loop = new LineLoop(
          geometry,
          new LineBasicMaterial({
            color: CONE_COLOR,
            transparent: true,
            opacity: 0.55,
          })
        );
        loop.renderOrder = 1;
        this.object.add(loop);
      }
    }
  }

  private rebuildMarkers(): void {
    const positions: number[] = [];
    for (const storm of this.storms) {
      const v = latLngToVector3(storm.lat, storm.lon, this.radius);
      positions.push(v.x, v.y, v.z);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    const marker = new Points(
      geometry,
      new PointsMaterial({
        color: MARKER_COLOR,
        size: 0.05,
        sizeAttenuation: true,
        map: discTexture(),
        transparent: true,
        depthWrite: false,
      })
    );
    marker.renderOrder = 3;
    this.marker = marker;
    this.object.add(marker);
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
    this.host.canvas.addEventListener("pointerup", (event) => {
      const start = pointer;
      pointer = null;
      if (!start || moved || event.button !== 0 || !this.object.visible) return;
      const hit = this.pickInternal(
        event.clientX,
        event.clientY,
        this.host.camera
      );
      if (!hit) return;
      this.card.show({
        title: hit.title,
        fields: hit.fields,
        following: false,
      });
    });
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
    if (!this.marker || this.storms.length === 0) return null;
    const rect = this.host.canvas.getBoundingClientRect();
    const pointerX = clientX - rect.left;
    const pointerY = clientY - rect.top;
    this.projectMarkers(camera, rect.width, rect.height);
    const index = pickNearest(this.screenPoints, pointerX, pointerY, 22);
    if (index === null) return null;
    const storm = this.storms[index];
    if (!storm) return null;
    const v = latLngToVector3(storm.lat, storm.lon, this.radius);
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
    if (this.emptyNote) {
      this.emptyNote.hidden = !this.object.visible || this.storms.length > 0;
    }
    if (!this.object.visible || !this.marker) return;
    void camera;
  }

  private ensureEmptyNote(): void {
    if (this.emptyNote) return;
    const host = document.querySelector("#app") ?? document.body;
    const note = document.createElement("div");
    note.className = "cyclones-empty";
    note.setAttribute("role", "status");
    note.textContent = "No active tropical storms right now";
    host.append(note);
    this.emptyNote = note;
    note.hidden = true;
  }

  private projectMarkers(
    camera: PerspectiveCamera,
    width: number,
    height: number
  ): void {
    const positions = this.marker!.geometry.getAttribute("position");
    const count = positions.count;
    if (this.screenPoints.length !== count) {
      this.screenPoints = new Array(count);
    }
    for (let index = 0; index < count; index += 1) {
      this.scratch.set(
        positions.getX(index),
        positions.getY(index),
        positions.getZ(index)
      );
      this.scratch.project(camera);
      const x = (this.scratch.x * 0.5 + 0.5) * width;
      const y = (-this.scratch.y * 0.5 + 0.5) * height;
      this.screenPoints[index] = { x, y };
    }
  }
}
