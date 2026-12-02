import {
  CanvasTexture,
  Group,
  PerspectiveCamera,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector3,
} from "three";
import { latLngToVector3 } from "../lib/geo";
import {
  pickAtlasLabels,
  type AtlasPlace,
  type LabelCandidate,
} from "../lib/atlasLabels";
import { GLOBE_RADIUS } from "./types";

const FONT = '600 48px "Geist Variable", system-ui, sans-serif';

interface Painted {
  place: AtlasPlace;
  sprite: Sprite;
  aspect: number;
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
  private paintedFont = "";

  constructor(places: readonly AtlasPlace[]) {
    this.object.name = "atlas-labels";
    this.object.renderOrder = 3;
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
    this.scratch.length = 0;
    for (const entry of this.painted) {
      const facing =
        (entry.position.x * cam.x +
          entry.position.y * cam.y +
          entry.position.z * cam.z) /
        (GLOBE_RADIUS * camLen);
      this.projected.copy(entry.position).project(camera);
      const behind = this.projected.z < -1 || this.projected.z > 1;
      this.scratch.push({
        kind: entry.place.kind,
        facing: behind ? -1 : facing,
        x: (this.projected.x * 0.5 + 0.5) * width,
        y: (-this.projected.y * 0.5 + 0.5) * height,
      });
    }
    const on = pickAtlasLabels(this.scratch, {
      countryOpacity,
      oceanOpacity,
    });
    const worldPerPx =
      (2 * Math.tan((camera.fov * Math.PI) / 180 / 2) * camLen) / height;
    for (let i = 0; i < this.painted.length; i++) {
      const entry = this.painted[i];
      if (!entry) continue;
      const fade = entry.place.kind === "ocean" ? oceanOpacity : countryOpacity;
      const show = on[i] === true && fade > 0.05;
      entry.sprite.visible = show;
      if (!show) continue;
      const material = entry.sprite.material;
      material.opacity = fade;
      const px = entry.place.kind === "ocean" ? 15 : 18;
      const spriteH = px * worldPerPx;
      entry.sprite.scale.set(spriteH * entry.aspect, spriteH, 1);
    }
  }

  private add(place: AtlasPlace): void {
    const painted = paintName(place.name);
    const material = new SpriteMaterial({
      map: painted.texture,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      toneMapped: false,
    });
    const sprite = new Sprite(material);
    sprite.position.copy(
      latLngToVector3(place.lat, place.lon, GLOBE_RADIUS * 1.008)
    );
    sprite.renderOrder = 3;
    sprite.frustumCulled = false;
    sprite.visible = false;
    this.object.add(sprite);
    this.painted.push({
      place,
      sprite,
      aspect: painted.aspect,
      position: sprite.position.clone(),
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
    }
    this.paintedFont = FONT;
  }
}

function paintName(name: string): { texture: CanvasTexture; aspect: number } {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    canvas.width = 4;
    canvas.height = 4;
    const texture = new CanvasTexture(canvas);
    return { texture, aspect: 1 };
  }
  ctx.font = FONT;
  const textWidth = Math.ceil(ctx.measureText(name).width);
  const width = Math.max(8, textWidth + 32);
  const height = 72;
  canvas.width = width;
  canvas.height = height;
  ctx.font = FONT;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.miterLimit = 2;
  ctx.lineWidth = 8;
  ctx.strokeStyle = "rgba(6, 8, 14, 0.9)";
  ctx.strokeText(name, width / 2, height / 2 + 1);
  ctx.fillStyle = "#f6f3ec";
  ctx.fillText(name, width / 2, height / 2 + 1);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return { texture, aspect: width / height };
}
