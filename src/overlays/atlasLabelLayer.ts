import {
  CanvasTexture,
  Group,
  LinearFilter,
  PerspectiveCamera,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector3,
} from "three";
import { READABLE_LABEL_OPACITY } from "../lib/atlasBorders";
import { geodeticLatLngToVector3 } from "../lib/geo";
import { labelMarks } from "../lib/labelMarks";
import {
  globeDiskPx,
  labelClearsFrame,
  labelInsideDisk,
  pickAtlasLabels,
  settleLabelOffCompare,
  shiftLabelOffMarks,
  type AtlasPlace,
  type CompareBlock,
  type LabelCandidate,
  type ScreenRect,
} from "../lib/atlasLabels";
import { GLOBE_RADIUS } from "./types";

const FONT = '700 44px "Geist Variable", system-ui, sans-serif';

interface ShownLabel {
  name: string;
  x: number;
  y: number;
  halfW: number;
  halfH: number;
}

declare global {
  interface Window {
    /** Country and ocean pills drawn this frame, in screen pixels. */
    __ATLAS_LABELS__?: ShownLabel[];
  }
}

interface Painted {
  place: AtlasPlace;
  sprite: Sprite;
  aspect: number;
  /** Share of the sprite that is ink, not the clear padding. */
  inkX: number;
  inkY: number;
  position: Vector3;
}

/**
 * A handful of country and ocean names, drawn as sprites so a saved PNG and
 * a recorded tour include them. The WebGL canvas is what those captures
 * read. DOM labels would be left behind.
 */
export class AtlasLabelLayer {
  readonly object = new Group();
  private readonly painted: Painted[] = [];
  private readonly scratch: LabelCandidate[] = [];
  private readonly projected = new Vector3();
  private readonly origin = new Vector3();
  private readonly look = new Vector3();
  private readonly right = new Vector3();
  private readonly up = new Vector3();
  private paintedFont = "";

  constructor(places: readonly AtlasPlace[]) {
    this.object.name = "atlas-labels";
    // A child group left at 0 would reset the draw order and put the
    // names back under Today's Earth. Markers stay above the names.
    this.object.renderOrder = 2;
    for (const place of places) this.add(place);
    void document.fonts?.ready.then(() => {
      if (this.paintedFont === FONT) return;
      this.repaint();
    });
  }

  update(
    camera: PerspectiveCamera,
    viewportHeightPx: number,
    countryOpacity: number,
    oceanOpacity: number
  ): void {
    const height = Math.max(1, viewportHeightPx);
    const width =
      typeof window === "undefined" ? height : window.innerWidth || height;
    const cam = camera.position;
    const camLen = Math.max(1e-4, cam.length());
    const fov = (camera.fov * Math.PI) / 180;
    const worldPerPx = (2 * Math.tan(fov / 2) * camLen) / height;
    const chrome = labelChrome();
    const nadir = this.looksAtOrigin(camera);
    const disk = nadir
      ? this.screenDisk(camera, width, height, camLen, fov)
      : null;
    this.scratch.length = 0;
    for (const entry of this.painted) {
      const facing =
        (entry.position.x * cam.x +
          entry.position.y * cam.y +
          entry.position.z * cam.z) /
        (GLOBE_RADIUS * camLen);
      this.projected.copy(entry.position).project(camera);
      const behind = this.projected.z < -1 || this.projected.z > 1;
      const x = (this.projected.x * 0.5 + 0.5) * width;
      const y = (-this.projected.y * 0.5 + 0.5) * height;
      const px = entry.place.kind === "ocean" ? 15 : 18;
      const halfW = (px * entry.aspect * entry.inkX) / 2;
      const halfH = (px * entry.inkY) / 2;
      let onDisk: boolean;
      if (disk) {
        // Screen space: the outer degrees of the globe are only a few
        // pixels, so a name can sit "inside" the angle and still cross
        // the limb. The letters themselves have to clear that edge.
        onDisk = labelInsideDisk({ x, y, halfW, halfH }, disk, 10);
      } else {
        const spread = Math.atan2(
          Math.hypot(halfW, halfH) * worldPerPx,
          GLOBE_RADIUS
        );
        const theta = Math.acos(Math.min(1, Math.max(-1, facing)));
        const limb = Math.acos(Math.min(0.999, GLOBE_RADIUS / camLen));
        onDisk = theta + spread < limb - 0.1;
      }
      const inFrame = labelClearsFrame(
        { x, y, halfW, halfH },
        { width, height },
        chrome
      );
      this.scratch.push({
        kind: entry.place.kind,
        facing: behind || !onDisk || !inFrame ? -1 : facing,
        x,
        y,
        halfW,
        halfH,
      });
    }
    const on = pickAtlasLabels(this.scratch, {
      countryOpacity,
      oceanOpacity,
    });
    const marks = this.screenMarks(camera, width, height);
    const axes = camera.matrixWorld.elements;
    this.right.set(axes[0] ?? 1, axes[1] ?? 0, axes[2] ?? 0).normalize();
    this.up.set(axes[4] ?? 0, axes[5] ?? 1, axes[6] ?? 0).normalize();
    const obstacles = compareObstacles();
    const placed: ScreenRect[] = [];
    const shown: number[] = [];
    for (let i = 0; i < this.painted.length; i++) {
      const entry = this.painted[i];
      if (!entry) continue;
      const fade = entry.place.kind === "ocean" ? oceanOpacity : countryOpacity;
      // Below the readable floor the letters are a ghost on the coast.
      const show = on[i] === true && fade >= READABLE_LABEL_OPACITY;
      entry.sprite.visible = show;
      if (show) shown.push(i);
    }
    shown.sort(
      (a, b) => (this.scratch[b]?.facing ?? 0) - (this.scratch[a]?.facing ?? 0)
    );
    const reports: ShownLabel[] = [];
    for (const i of shown) {
      const entry = this.painted[i];
      const candidate = this.scratch[i];
      if (!entry || !candidate) continue;
      const fade = entry.place.kind === "ocean" ? oceanOpacity : countryOpacity;
      const material = entry.sprite.material;
      material.opacity = fade;
      const px = entry.place.kind === "ocean" ? 15 : 18;
      const spriteH = px * worldPerPx;
      entry.sprite.scale.set(spriteH * entry.aspect, spriteH, 1);
      const raw = {
        w: (px * entry.aspect * entry.inkX) / 2,
        h: (px * entry.inkY) / 2,
      };
      // A sprite on the surface is closer than the globe's centre, so the
      // painted pill is wider than the same scale at the camera distance.
      const gap = Math.hypot(
        cam.x - entry.position.x,
        cam.y - entry.position.y,
        cam.z - entry.position.z
      );
      const persp = camLen / Math.max(1e-3, gap);
      const painted = { w: raw.w * persp, h: raw.h * persp };
      let markDx = 0;
      let markDy = 0;
      if (marks.length > 0) {
        const shifted = shiftLabelOffMarks(
          { x: candidate.x, y: candidate.y },
          raw,
          marks
        );
        markDx = shifted.x - candidate.x;
        markDy = shifted.y - candidate.y;
      }
      const marked = {
        x: candidate.x + markDx * persp,
        y: candidate.y + markDy * persp,
      };
      const blocks: CompareBlock[] =
        obstacles.length > 0 ? [...obstacles, ...placed] : [];
      const settled =
        blocks.length > 0
          ? settleLabelOffCompare(marked, painted, {
              blocks,
              viewport: { width, height },
              chrome,
              disk,
              frameHalf: raw,
            })
          : marked;
      if (!settled) {
        entry.sprite.visible = false;
        continue;
      }
      placed.push({
        left: settled.x - painted.w,
        top: settled.y - painted.h,
        right: settled.x + painted.w,
        bottom: settled.y + painted.h,
      });
      reports.push({
        name: entry.place.name,
        x: settled.x,
        y: settled.y,
        halfW: painted.w,
        halfH: painted.h,
      });
      const dx = markDx + (settled.x - marked.x) / persp;
      const dy = markDy + (settled.y - marked.y) / persp;
      entry.sprite.position
        .copy(entry.position)
        .addScaledVector(this.right, dx * worldPerPx)
        .addScaledVector(this.up, -dy * worldPerPx);
    }
    if (typeof window !== "undefined") window.__ATLAS_LABELS__ = reports;
  }

  /** Quake marks in screen pixels, so a country name can step off them. */
  private screenMarks(
    camera: PerspectiveCamera,
    width: number,
    height: number
  ): { x: number; y: number; radius: number }[] {
    const out: { x: number; y: number; radius: number }[] = [];
    for (const mark of labelMarks()) {
      const at = geodeticLatLngToVector3(mark.lat, mark.lon, GLOBE_RADIUS);
      this.projected.copy(at).project(camera);
      if (this.projected.z < -1 || this.projected.z > 1) continue;
      out.push({
        x: (this.projected.x * 0.5 + 0.5) * width,
        y: (-this.projected.y * 0.5 + 0.5) * height,
        radius: mark.radiusPx,
      });
    }
    return out;
  }

  private add(place: AtlasPlace): void {
    const painted = paintName(place.name);
    const material = new SpriteMaterial({
      map: painted.texture,
      transparent: true,
      depthWrite: false,
      // A billboard centered on the surface fails the depth test on one
      // side, which slices the word ("anada", "d States"). Draw the whole
      // name. The picker keeps it off the limb.
      depthTest: false,
      toneMapped: false,
    });
    const sprite = new Sprite(material);
    sprite.position.copy(
      geodeticLatLngToVector3(place.lat, place.lon, GLOBE_RADIUS * 1.008)
    );
    sprite.renderOrder = 3;
    sprite.frustumCulled = false;
    sprite.visible = false;
    this.object.add(sprite);
    this.painted.push({
      place,
      sprite,
      aspect: painted.aspect,
      inkX: painted.inkX,
      inkY: painted.inkY,
      position: sprite.position.clone(),
    });
  }

  /** True when the lens points at the centre, so the disk math holds. */
  private looksAtOrigin(camera: PerspectiveCamera): boolean {
    camera.getWorldDirection(this.look);
    this.origin.copy(camera.position);
    const len = this.origin.length();
    if (len < 1e-4) return false;
    this.origin.multiplyScalar(-1 / len);
    return this.look.dot(this.origin) > 0.985;
  }

  private screenDisk(
    camera: PerspectiveCamera,
    width: number,
    height: number,
    camLen: number,
    fov: number
  ): { cx: number; cy: number; radius: number } {
    this.origin.set(0, 0, 0).project(camera);
    const cx = (this.origin.x * 0.5 + 0.5) * width;
    const cy = (-this.origin.y * 0.5 + 0.5) * height;
    return globeDiskPx({
      camLen,
      fovRad: fov,
      height,
      cx,
      cy,
      radius: GLOBE_RADIUS,
    });
  }

  private repaint(): void {
    for (const entry of this.painted) {
      const next = paintName(entry.place.name);
      const material = entry.sprite.material;
      material.map?.dispose();
      material.map = next.texture;
      material.needsUpdate = true;
      entry.aspect = next.aspect;
      entry.inkX = next.inkX;
      entry.inkY = next.inkY;
    }
    this.paintedFont = FONT;
  }
}

/** The split line, the date badges, and the drag handle, while comparing. */
function compareObstacles(): CompareBlock[] {
  if (typeof document === "undefined") return [];
  const divider = document.getElementById("compare-divider");
  if (!(divider instanceof HTMLElement)) return [];
  if (!divider.classList.contains("is-visible")) return [];
  const strip = divider.getBoundingClientRect();
  if (strip.width < 2 || strip.height < 2) return [];
  const mid = strip.left + strip.width / 2;
  // The painted stroke is 2px. A few pixels either side, plus the
  // clearance in settleLabelOffCompare, keep the letters off that stroke.
  const blocks: CompareBlock[] = [
    {
      left: mid - 3,
      top: strip.top,
      right: mid + 3,
      bottom: strip.bottom,
      seam: true,
    },
  ];
  for (const el of divider.querySelectorAll(
    ".compare-divider__chip, .compare-divider__handle"
  )) {
    if (!(el instanceof HTMLElement)) continue;
    const box = el.getBoundingClientRect();
    if (box.width < 2 || box.height < 2) continue;
    blocks.push({
      left: box.left,
      top: box.top,
      right: box.right,
      bottom: box.bottom,
    });
  }
  return blocks;
}

const CHROME = [
  "#stories",
  "#toolbar",
  ".overlay--bottom",
  ".search",
  ".actions",
  ".tilt-dock",
  ".corner-stack",
  ".brand",
  ".answer-card",
];

/** Panels that would cover a name. Empty or hidden chrome is ignored. */
function labelChrome(): ScreenRect[] {
  if (typeof document === "undefined") return [];
  const rects: ScreenRect[] = [];
  for (const selector of CHROME) {
    const el = document.querySelector(selector);
    if (!(el instanceof HTMLElement) || el.hidden) continue;
    const style = getComputedStyle(el);
    if (
      style.display === "none" ||
      style.visibility === "hidden" ||
      Number(style.opacity) === 0
    ) {
      continue;
    }
    const box = el.getBoundingClientRect();
    if (box.width < 8 || box.height < 8) continue;
    rects.push({
      left: box.left,
      top: box.top,
      right: box.right,
      bottom: box.bottom,
    });
  }
  return rects;
}

function paintName(name: string): {
  texture: CanvasTexture;
  aspect: number;
  inkX: number;
  inkY: number;
} {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    canvas.width = 4;
    canvas.height = 4;
    const texture = new CanvasTexture(canvas);
    return { texture, aspect: 1, inkX: 1, inkY: 1 };
  }
  const scale = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
  ctx.font = FONT;
  const textWidth = Math.ceil(ctx.measureText(name).width);
  const padX = 18;
  const padY = 10;
  const width = Math.max(8, textWidth + padX * 2);
  const height = 44 + padY * 2;
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  ctx.scale(scale, scale);
  ctx.font = FONT;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const radius = height / 2;
  ctx.beginPath();
  ctx.moveTo(radius, 0);
  ctx.arcTo(width, 0, width, height, radius);
  ctx.arcTo(width, height, 0, height, radius);
  ctx.arcTo(0, height, 0, 0, radius);
  ctx.arcTo(0, 0, width, 0, radius);
  ctx.closePath();
  ctx.fillStyle = "rgba(8, 14, 22, 0.9)";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(8, 14, 22, 0.75)";
  ctx.stroke();
  ctx.fillStyle = "#f4f8ff";
  ctx.fillText(name, width / 2, height / 2 + 1);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return {
    texture,
    aspect: width / height,
    // The canvas is the pill, so the collision box is the whole name.
    inkX: 1,
    inkY: 1,
  };
}
