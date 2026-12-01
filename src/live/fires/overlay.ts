import {
  BufferGeometry,
  CanvasTexture,
  Float32BufferAttribute,
  Group,
  LineSegments,
  LineBasicMaterial,
  Points,
  PointsMaterial,
  Raycaster,
  Sphere,
  SRGBColorSpace,
  Vector2,
  Vector3,
  type PerspectiveCamera,
} from "three";
import { latLngToVector3, vector3ToLatLng } from "../../lib/geo";
import {
  GLOBE_RADIUS,
  once,
  type MapOverlay,
  type OverlaySelection,
} from "../../overlays/types";
import { ICONS } from "../../ui/icons";
import { EntityCard } from "../../ui/EntityCard";
import {
  detectionFields,
  detectionNote,
  detectionTitle,
  firesStatus,
  perimeterFields,
  perimeterNote,
} from "./format";
import { loadActiveFires } from "./load";
import { pointInRing } from "./parse";
import { ringsToSegments } from "./render";
import type { FireDetection, FirePerimeter } from "./types";

const HIT_PX = 14;
const PERIMETER_HIT_PX = 18;

const BUCKETS = [
  { id: "high", color: 0xffe14a, size: 0.055 },
  { id: "nominal", color: 0xff4a1a, size: 0.04 },
  { id: "low", color: 0xd08a62, size: 0.026 },
] as const;

type BucketId = (typeof BUCKETS)[number]["id"];

let sprite: CanvasTexture | undefined;

function fireSprite(): CanvasTexture {
  if (sprite) return sprite;
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const half = size / 2;
    const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);
    gradient.addColorStop(0, "rgba(255,255,255,0.95)");
    gradient.addColorStop(0.35, "rgba(255,255,255,0.8)");
    gradient.addColorStop(0.7, "rgba(255,255,255,0.28)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  sprite = texture;
  return texture;
}

export interface FiresHost {
  canvas: HTMLCanvasElement;
  camera: PerspectiveCamera;
}

/**
 * Active fires: VIIRS hot spots worldwide, and NIFC outlines in the US.
 * The card opens on a tap. Data loads the first time the layer is turned on.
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
  private detections: FireDetection[] = [];
  private perimeters: FirePerimeter[] = [];
  private positions = new Float32Array(0);

  constructor(
    object: Group,
    private readonly host: FiresHost,
    private readonly onDetail: (detail: string) => void
  ) {
    this.object = object;
    this.object.visible = false;
    this.card.onClose = () => this.card.hide();
    this.card.root.classList.add("entity-card--no-follow");
    this.wirePointer();
  }

  ensureLoaded(): Promise<void> {
    return this.loadOnce();
  }

  private async load(): Promise<void> {
    const bundle = await loadActiveFires();
    this.detections = bundle.detections;
    this.perimeters = bundle.perimeters;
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
    const positions = new Float32Array(this.detections.length * 3);
    const buckets: Record<BucketId, number[]> = {
      high: [],
      nominal: [],
      low: [],
    };
    for (let index = 0; index < this.detections.length; index += 1) {
      const detection = this.detections[index]!;
      const point = latLngToVector3(detection.lat, detection.lon, this.radius);
      positions[index * 3] = point.x;
      positions[index * 3 + 1] = point.y;
      positions[index * 3 + 2] = point.z;
      buckets[bucketFor(detection.confidence)].push(point.x, point.y, point.z);
    }
    this.positions = positions;
    const map = fireSprite();
    for (const bucket of BUCKETS) {
      const coords = buckets[bucket.id];
      if (coords.length === 0) continue;
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new Float32BufferAttribute(coords, 3));
      const points = new Points(
        geometry,
        new PointsMaterial({
          color: bucket.color,
          size: bucket.size,
          sizeAttenuation: true,
          map,
          transparent: true,
          depthWrite: false,
          toneMapped: false,
        })
      );
      points.renderOrder = 4;
      this.object.add(points);
    }
    const segments = ringsToSegments(
      this.perimeters.flatMap((perimeter) => perimeter.rings),
      this.lineRadius
    );
    if (segments.length >= 6) {
      const geometry = new BufferGeometry();
      geometry.setAttribute(
        "position",
        new Float32BufferAttribute(segments, 3)
      );
      const lines = new LineSegments(
        geometry,
        new LineBasicMaterial({
          color: 0xffc14a,
          transparent: true,
          opacity: 0.92,
          depthWrite: false,
          toneMapped: false,
        })
      );
      lines.renderOrder = 3;
      this.object.add(lines);
    }
  }

  private clearGeometry(): void {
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

  update(): void {
    if (!this.object.visible && !this.card.root.hidden) this.card.hide();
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
      const anchor = latLngToVector3(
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
    return vector3ToLatLng(hit);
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

function bucketFor(confidence: string | null): BucketId {
  const key = confidence?.trim().toLowerCase();
  if (key === "high" || key === "h") return "high";
  if (key === "low" || key === "l") return "low";
  return "nominal";
}
