import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  Points,
  Raycaster,
  ShaderMaterial,
  Sphere,
  Vector2,
  Vector3,
  type PerspectiveCamera,
} from "three";
import {
  geodeticLatLngToVector3,
  vector3ToGeodeticLatLng,
} from "../../lib/geo";
import {
  GLOBE_RADIUS,
  once,
  type MapOverlay,
  type OverlaySelection,
} from "../../overlays/types";
import { DataDelayNotice } from "../../ui/DataDelayNotice";
import { ICONS } from "../../ui/icons";
import { EntityCard } from "../../ui/EntityCard";
import {
  detectionFields,
  detectionNote,
  detectionTitle,
  firesStatus,
  firesUpdatedAtMs,
  perimeterFields,
  perimeterNote,
} from "./format";
import { loadActiveFires } from "./load";
import { pointInRing } from "./parse";
import {
  linePositionsFromLonLat,
  ribbonFromCenterline,
} from "../cyclones/render";
import {
  FIRE_POINT_FRAGMENT,
  FIRE_POINT_VERTEX,
  fireDrawOrder,
  fireIntensity,
  fireScreenFit,
} from "./style";
import type { FireDetection, FirePerimeter, FireRing } from "./types";

function createFireLegend(): HTMLElement {
  const root = document.createElement("section");
  root.className = "live-key";
  root.hidden = true;
  root.setAttribute("aria-label", "How to read the fires");
  const title = document.createElement("p");
  title.className = "live-key__title";
  title.textContent = "Fires";
  const dots = document.createElement("p");
  dots.className = "live-key__line";
  dots.textContent =
    "Orange dots are hot spots seen from space. A brighter dot is hotter.";
  const lines = document.createElement("p");
  lines.className = "live-key__line";
  lines.textContent =
    "Gold lines are the mapped edge of fires in the United States.";
  root.append(title, dots, lines);
  const stack = document.querySelector("#legend-stack");
  (stack ?? document.querySelector("#app") ?? document.body).append(root);
  return root;
}

const HIT_PX = 14;
const PERIMETER_HIT_PX = 18;

export interface FiresHost {
  canvas: HTMLCanvasElement;
  camera: PerspectiveCamera;
}

/**
 * Active fires: VIIRS hot spots worldwide, and NIFC outlines in the US.
 * Hot spots are one point cloud. Size and fade follow fire radiative power,
 * and the points grow as the camera comes closer. The card opens on a tap.
 * Data loads the first time the layer is turned on.
 */
export class FiresOverlay implements MapOverlay {
  readonly id = "fires";
  readonly label = "Active fires";
  readonly detail = "Hot spots worldwide, US fire outlines";
  readonly group = "live" as const;
  readonly icon = ICONS.fires;
  readonly object: Group;

  private readonly radius = GLOBE_RADIUS * 1.01;
  private readonly lineRadius = GLOBE_RADIUS * 1.004;
  private readonly card = new EntityCard();
  private readonly loadOnce = once(() => this.load());
  private readonly raycaster = new Raycaster();
  private readonly ndc = new Vector2();
  private readonly sphere = new Sphere(new Vector3(), GLOBE_RADIUS);
  private readonly scratch = new Vector3();
  private readonly delay = new DataDelayNotice();
  private updatedAt: number | null = null;
  private detections: FireDetection[] = [];
  private perimeters: FirePerimeter[] = [];
  private positions = new Float32Array(0);
  private heatMaterial: ShaderMaterial | null = null;
  private readonly legend: HTMLElement;

  constructor(
    object: Group,
    private readonly host: FiresHost,
    private readonly onDetail: (detail: string) => void
  ) {
    this.object = object;
    this.object.visible = false;
    // Today's Earth is group order 1. Hot spots have to paint after that
    // photo, or they only show along the edge of the globe.
    this.object.renderOrder = 2;
    this.legend = createFireLegend();
    this.card.onClose = () => this.card.hide();
    this.card.root.classList.add("entity-card--no-follow");
    this.wirePointer();
  }

  ensureLoaded(): Promise<void> {
    return this.loadOnce();
  }

  /** Hot spots and mapped fires already parsed. Empty until loaded. */
  nearbyBundle(): {
    detections: FireDetection[];
    perimeters: FirePerimeter[];
  } {
    return { detections: this.detections, perimeters: this.perimeters };
  }

  private async load(): Promise<void> {
    const bundle = await loadActiveFires();
    this.detections = bundle.detections;
    this.perimeters = bundle.perimeters;
    this.updatedAt = firesUpdatedAtMs({
      date: bundle.date,
      detections: bundle.detections,
    });
    this.draw();
    this.onDetail(
      firesStatus({
        detections: bundle.detections.length,
        perimeters: bundle.perimeters.length,
        date: bundle.date,
        perimetersFailed: bundle.perimetersFailed,
      })
    );
  }

  private draw(): void {
    this.clearGeometry();
    const count = this.detections.length;
    const positions = new Float32Array(count * 3);
    const heats = new Float32Array(count);
    for (let index = 0; index < count; index += 1) {
      const detection = this.detections[index]!;
      const point = geodeticLatLngToVector3(
        detection.lat,
        detection.lon,
        this.radius
      );
      positions[index * 3] = point.x;
      positions[index * 3 + 1] = point.y;
      positions[index * 3 + 2] = point.z;
      heats[index] = fireIntensity(detection.frp);
    }
    this.positions = positions;
    if (count > 0) {
      const order = fireDrawOrder(heats);
      const drawnPos = new Float32Array(count * 3);
      const drawnHeat = new Float32Array(count);
      for (let index = 0; index < count; index += 1) {
        const src = order[index]!;
        drawnPos[index * 3] = positions[src * 3]!;
        drawnPos[index * 3 + 1] = positions[src * 3 + 1]!;
        drawnPos[index * 3 + 2] = positions[src * 3 + 2]!;
        drawnHeat[index] = heats[src]!;
      }
      const geometry = new BufferGeometry();
      geometry.setAttribute(
        "position",
        new Float32BufferAttribute(drawnPos, 3)
      );
      geometry.setAttribute("aHeat", new Float32BufferAttribute(drawnHeat, 1));
      const material = new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
        uniforms: {
          uFit: { value: 1 },
          uPixelRatio: { value: 1 },
        },
        vertexShader: FIRE_POINT_VERTEX,
        fragmentShader: FIRE_POINT_FRAGMENT,
      });
      this.heatMaterial = material;
      const points = new Points(geometry, material);
      points.renderOrder = 4;
      this.object.add(points);
      this.syncPointScale();
    }
    for (const perimeter of this.perimeters) {
      for (const ring of perimeter.rings) {
        this.addOutline(ring);
      }
    }
  }

  /** A gold ribbon, because a 1px line disappears on the satellite photo. */
  private addOutline(ring: FireRing): void {
    const center = linePositionsFromLonLat(ring, this.lineRadius);
    const ribbon = ribbonFromCenterline(center, this.lineRadius, 0.0048);
    if (!ribbon) return;
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      "position",
      new Float32BufferAttribute(ribbon.positions, 3)
    );
    geometry.setIndex(Array.from(ribbon.indices));
    const mesh = new Mesh(
      geometry,
      new MeshBasicMaterial({
        color: 0xffc14a,
        transparent: true,
        opacity: 0.94,
        depthWrite: false,
        toneMapped: false,
        side: DoubleSide,
      })
    );
    mesh.renderOrder = 3;
    mesh.frustumCulled = false;
    this.object.add(mesh);
  }

  private clearGeometry(): void {
    this.heatMaterial = null;
    while (this.object.children.length > 0) {
      const child = this.object.children[0]!;
      this.object.remove(child);
      const geometry = (child as Points).geometry;
      geometry?.dispose();
      const material = (child as Points).material;
      if (Array.isArray(material)) material.forEach((item) => item.dispose());
      else material?.dispose();
    }
  }

  update(camera: PerspectiveCamera): void {
    this.delay.render(
      { feed: "fires", updatedAt: this.updatedAt },
      this.object.visible
    );
    this.legend.hidden = !this.object.visible;
    if (!this.object.visible && !this.card.root.hidden) this.card.hide();
    if (!this.heatMaterial || !this.object.visible) return;
    // Point size follows the view matrix already. This only tracks the
    // viewport, which changes when the window is resized.
    void camera;
    this.syncPointScale();
  }

  private syncPointScale(): void {
    const material = this.heatMaterial;
    if (!material) return;
    const canvas = this.host.canvas;
    const minSide = Math.min(canvas.clientWidth || 0, canvas.clientHeight || 0);
    material.uniforms.uFit!.value = fireScreenFit(minSide || 900);
    const ratio =
      typeof window === "undefined" ? 1 : window.devicePixelRatio || 1;
    material.uniforms.uPixelRatio!.value = Math.min(ratio, 2);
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
    if (!this.object.visible) return null;
    const rect = this.host.canvas.getBoundingClientRect();
    const pointerX = clientX - rect.left;
    const pointerY = clientY - rect.top;
    return this.pickLocal(pointerX, pointerY, rect.width, rect.height, camera);
  }

  private pickLocal(
    pointerX: number,
    pointerY: number,
    width: number,
    height: number,
    camera: PerspectiveCamera
  ): OverlaySelection | null {
    const detection = this.pickDetection(
      pointerX,
      pointerY,
      width,
      height,
      camera
    );
    const perimeter = this.pickPerimeter(
      pointerX,
      pointerY,
      width,
      height,
      camera
    );
    if (detection && perimeter) {
      return detection.screenDist <= perimeter.screenDist
        ? detection
        : perimeter;
    }
    return detection ?? perimeter;
  }

  private pickDetection(
    pointerX: number,
    pointerY: number,
    width: number,
    height: number,
    camera: PerspectiveCamera
  ): OverlaySelection | null {
    const cameraX = camera.position.x;
    const cameraY = camera.position.y;
    const cameraZ = camera.position.z;
    let best = -1;
    let bestDist = HIT_PX;
    const count = this.detections.length;
    for (let index = 0; index < count; index += 1) {
      const x = this.positions[index * 3]!;
      const y = this.positions[index * 3 + 1]!;
      const z = this.positions[index * 3 + 2]!;
      if (x * cameraX + y * cameraY + z * cameraZ <= 0) continue;
      this.scratch.set(x, y, z).project(camera);
      const sx = (this.scratch.x * 0.5 + 0.5) * width;
      const sy = (-this.scratch.y * 0.5 + 0.5) * height;
      const dist = Math.hypot(sx - pointerX, sy - pointerY);
      if (dist <= bestDist) {
        bestDist = dist;
        best = index;
      }
    }
    if (best < 0) return null;
    const detection = this.detections[best]!;
    return {
      id: `fire:${detection.id}`,
      title: detectionTitle(),
      lat: detection.lat,
      lon: detection.lon,
      x: this.positions[best * 3]!,
      y: this.positions[best * 3 + 1]!,
      z: this.positions[best * 3 + 2]!,
      screenDist: bestDist,
      fields: detectionFields(detection),
      note: detectionNote(detection),
    };
  }

  private pickPerimeter(
    pointerX: number,
    pointerY: number,
    width: number,
    height: number,
    camera: PerspectiveCamera
  ): OverlaySelection | null {
    const ground = this.groundPoint(pointerX, pointerY, width, height, camera);
    let best: OverlaySelection | null = null;
    for (const perimeter of this.perimeters) {
      const inside =
        ground !== null &&
        perimeter.rings.some((ring) =>
          pointInRing(ground.lon, ground.lat, ring)
        );
      const anchor = geodeticLatLngToVector3(
        perimeter.lat,
        perimeter.lon,
        this.lineRadius
      );
      const facing =
        anchor.x * camera.position.x +
          anchor.y * camera.position.y +
          anchor.z * camera.position.z >
        0;
      let screenDist = inside ? 10 : Number.POSITIVE_INFINITY;
      if (facing) {
        this.scratch.copy(anchor).project(camera);
        const sx = (this.scratch.x * 0.5 + 0.5) * width;
        const sy = (-this.scratch.y * 0.5 + 0.5) * height;
        const dist = Math.hypot(sx - pointerX, sy - pointerY);
        if (dist < screenDist && dist <= PERIMETER_HIT_PX) screenDist = dist;
      }
      if (!Number.isFinite(screenDist)) continue;
      if (best && screenDist >= best.screenDist) continue;
      best = {
        id: `perimeter:${perimeter.id}`,
        title: perimeter.name,
        lat: perimeter.lat,
        lon: perimeter.lon,
        x: anchor.x,
        y: anchor.y,
        z: anchor.z,
        screenDist,
        fields: perimeterFields(perimeter),
        note: perimeterNote(perimeter),
      };
    }
    return best;
  }

  private groundPoint(
    pointerX: number,
    pointerY: number,
    width: number,
    height: number,
    camera: PerspectiveCamera
  ): { lat: number; lon: number } | null {
    if (width <= 0 || height <= 0) return null;
    this.ndc.set((pointerX / width) * 2 - 1, -(pointerY / height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, camera);
    const hit = this.raycaster.ray.intersectSphere(this.sphere, this.scratch);
    if (!hit) return null;
    return vector3ToGeodeticLatLng(hit);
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
        const hit = this.pick(
          event.clientX,
          event.clientY,
          this.host.camera,
          0,
          0
        );
        if (!hit) return;
        this.card.show({
          title: hit.title,
          fields: hit.fields,
          note: hit.note,
          following: false,
        });
        // The globe's click also opens a climate chart. A fire card is the
        // answer for this tap, so that chart stays closed.
        event.preventDefault();
      },
      true
    );
  }
}
