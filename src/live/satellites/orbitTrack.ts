import {
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  LinearFilter,
  Mesh,
  ShaderMaterial,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Uint32BufferAttribute,
  Vector3,
  type PerspectiveCamera,
} from "three";
import { latLngToVector3 } from "../../lib/geo";
import { shiftLabelOffMarks } from "../../lib/atlasLabels";
import {
  PATH_LABEL,
  groundMinutes,
  pathFade,
  pathRuns,
  pathTaper,
  pointAhead,
  surfaceRibbon,
  type PathPoint,
} from "./orbitPath";

/** Ground samples packed as lat, lon. Index PATH_BEHIND_MIN is now. */
function groundTrackPoints(
  packed: Float32Array | null,
  radius = 1.012
): PathPoint[] {
  if (!packed) return [];
  const count = Math.floor(packed.length / 2);
  const points: PathPoint[] = [];
  for (let index = 0; index < count; index += 1) {
    const lat = packed[index * 2];
    const lon = packed[index * 2 + 1];
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const minutes = groundMinutes(index);
    const at = latLngToVector3(lat, lon, radius);
    points.push({
      x: at.x,
      y: at.y,
      z: at.z,
      fade: pathFade(minutes),
      minutes,
      taper: pathTaper(minutes),
    });
  }
  return points;
}

/**
 * The station's ground track as a slim glowing line.
 *
 * The part behind the station fades to a point. Ahead, the line narrows
 * and eases out where the side panel covers the globe, so it does not
 * end as a cut bar. A small arrow sits ahead of the station, and a label
 * names the next 90 minutes. The same shift that keeps a country name
 * off a quake mark keeps this label off the icon.
 */

const VERTEX = /* glsl */ `
  attribute float fade;
  attribute float side;
  varying float vFade;
  varying float vSide;
  varying float vFacing;
  void main() {
    vec3 worldPos = (modelMatrix * vec4(position, 1.0)).xyz;
    vFacing = dot(normalize(worldPos), normalize(cameraPosition));
    vFade = fade;
    vSide = side;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  uniform vec3 uCore;
  uniform vec3 uHalo;
  uniform float uCover;
  uniform float uSoft;
  uniform float uResX;
  varying float vFade;
  varying float vSide;
  varying float vFacing;
  void main() {
    float limb = smoothstep(0.04, 0.30, vFacing);
    float d = abs(vSide);
    float core = exp(-d * d * 8.0);
    float glow = exp(-d * d * 4.2);
    float alpha = min(0.7, 0.58 * core + 0.36 * glow) * vFade * limb;
    if (uCover > 0.001 && uResX > 1.0) {
      float x = gl_FragCoord.x / uResX;
      float edge = 1.0 - uCover;
      float room = 1.0 - smoothstep(edge - uSoft, edge, x);
      alpha *= room;
    }
    if (alpha < 0.02) discard;
    vec3 color = mix(uHalo, uCore, clamp(core, 0.0, 1.0));
    gl_FragColor = vec4(color, alpha);
  }
`;

/** Full half-width in world units. The globe radius is 1. */
const BAND_HALF = 0.015;

function paintDisc(
  draw: (ctx: CanvasRenderingContext2D, size: number) => void,
  size: number
): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) draw(ctx, size);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

function satelliteTexture(): CanvasTexture {
  return paintDisc((ctx, size) => {
    const half = size / 2;
    ctx.translate(half, half);
    ctx.beginPath();
    ctx.arc(0, 0, 74, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(8, 14, 28, 0.72)";
    ctx.fill();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.lineWidth = 10;
    ctx.strokeStyle = "rgba(5, 10, 20, 0.92)";
    ctx.fillStyle = "#ffcc4d";
    ctx.fillRect(-62, -16, 34, 32);
    ctx.strokeRect(-62, -16, 34, 32);
    ctx.fillRect(28, -16, 34, 32);
    ctx.strokeRect(28, -16, 34, 32);
    ctx.beginPath();
    ctx.rect(-26, -22, 52, 44);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#1c4f86";
    ctx.fillRect(-12, -8, 24, 16);
  }, 160);
}

function arrowTexture(): CanvasTexture {
  return paintDisc((ctx, size) => {
    const half = size / 2;
    ctx.translate(half, half);
    ctx.beginPath();
    ctx.moveTo(46, 0);
    ctx.lineTo(-28, -34);
    ctx.lineTo(-12, 0);
    ctx.lineTo(-28, 34);
    ctx.closePath();
    ctx.fillStyle = "#e7f3ff";
    ctx.strokeStyle = "rgba(5, 10, 20, 0.92)";
    ctx.lineWidth = 10;
    ctx.lineJoin = "round";
    ctx.fill();
    ctx.stroke();
  }, 128);
}

function labelTexture(text: string): {
  texture: CanvasTexture;
  aspect: number;
} {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    canvas.width = 4;
    canvas.height = 4;
    return { texture: new CanvasTexture(canvas), aspect: 1 };
  }
  const font = '600 42px "Geist Variable", system-ui, sans-serif';
  ctx.font = font;
  const textWidth = Math.ceil(ctx.measureText(text).width);
  const width = textWidth + 36;
  const height = 72;
  const scale = 2;
  canvas.width = width * scale;
  canvas.height = height * scale;
  ctx.scale(scale, scale);
  ctx.font = font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineWidth = 8;
  ctx.strokeStyle = "rgba(6, 10, 18, 0.88)";
  ctx.strokeText(text, width / 2, height / 2 + 1);
  ctx.fillStyle = "#f4f7fb";
  ctx.fillText(text, width / 2, height / 2 + 1);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return { texture, aspect: width / height };
}

function makeSprite(texture: CanvasTexture): Sprite {
  const material = new SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
  });
  const sprite = new Sprite(material);
  sprite.frustumCulled = false;
  sprite.renderOrder = 30;
  sprite.visible = false;
  return sprite;
}

function ribbonMesh(points: readonly PathPoint[]): Mesh | null {
  const band = surfaceRibbon(points, BAND_HALF);
  if (!band) return null;
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new Float32BufferAttribute(band.positions, 3)
  );
  geometry.setAttribute("fade", new Float32BufferAttribute(band.fades, 1));
  geometry.setAttribute("side", new Float32BufferAttribute(band.sides, 1));
  geometry.setIndex(new Uint32BufferAttribute(band.indices, 1));
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    side: DoubleSide,
    toneMapped: false,
    uniforms: {
      uCore: { value: new Color("#e7f4ff") },
      uHalo: { value: new Color("#2f6fbe") },
      uCover: { value: 0 },
      uSoft: { value: 0.06 },
      uResX: { value: 1 },
    },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 24;
  return mesh;
}

export class OrbitTrack {
  readonly object = new Group();
  private ribbons: Mesh[] = [];
  private readonly icon: Sprite;
  private readonly arrow: Sprite;
  private readonly label: Sprite;
  private readonly labelAspect: number;
  private points: PathPoint[] = [];
  private showMarks = false;
  private panelCover = 0;
  private coverFrame = 0;
  private readonly scratch = new Vector3();
  private readonly right = new Vector3();
  private readonly up = new Vector3();
  private readonly station = new Vector3();
  private readonly ahead = new Vector3();

  constructor() {
    // The day's photo is its own group and paints after a group of order 0,
    // which hid the track under the picture. Sit above that photo.
    this.object.renderOrder = 6;
    this.icon = makeSprite(satelliteTexture());
    this.arrow = makeSprite(arrowTexture());
    const painted = labelTexture(PATH_LABEL);
    this.label = makeSprite(painted.texture);
    this.labelAspect = painted.aspect;
    this.object.add(this.icon, this.arrow, this.label);
  }

  /** True while the station icon is on, so the thin ring can step aside. */
  get showingIcon(): boolean {
    return this.icon.visible;
  }

  clear(): void {
    this.points = [];
    this.showMarks = false;
    this.icon.visible = false;
    this.arrow.visible = false;
    this.label.visible = false;
    for (const mesh of this.ribbons) {
      this.object.remove(mesh);
      mesh.geometry.dispose();
      const material = mesh.material;
      if (material instanceof ShaderMaterial) material.dispose();
    }
    this.ribbons = [];
  }

  /**
   * Draw the ground track. The icon, arrow, and label are for the
   * station. Other satellites get the ribbon only.
   */
  setGround(packed: Float32Array | null, station: boolean): void {
    this.clear();
    this.points = groundTrackPoints(packed);
    this.showMarks = station && this.points.length > 1;
    for (const run of pathRuns(this.points)) {
      const mesh = ribbonMesh(run);
      if (!mesh) continue;
      this.ribbons.push(mesh);
      this.object.add(mesh);
    }
    const now = pointAhead(this.points, 0);
    const arrow = pointAhead(this.points, 8);
    if (now) this.station.set(now.x, now.y, now.z);
    if (arrow) this.ahead.set(arrow.x, arrow.y, arrow.z);
    this.icon.visible = this.showMarks;
    this.arrow.visible = this.showMarks;
    this.label.visible = this.showMarks;
  }

  update(
    camera: PerspectiveCamera,
    width: number,
    height: number,
    stationAt?: { x: number; y: number; z: number }
  ): void {
    this.noteSidePanel(width, height);
    const viewW = Math.max(1, width);
    const soft = Math.min(0.09, 96 / viewW);
    const resX = viewW * (window.devicePixelRatio || 1);
    for (const mesh of this.ribbons) {
      const material = mesh.material;
      if (!(material instanceof ShaderMaterial)) continue;
      const cover = material.uniforms.uCover;
      const fade = material.uniforms.uSoft;
      const res = material.uniforms.uResX;
      if (cover) cover.value = this.panelCover;
      if (fade) fade.value = soft;
      if (res) res.value = resX;
    }
    if (stationAt && this.showMarks) {
      this.station.set(stationAt.x, stationAt.y, stationAt.z);
    }
    if (!this.showMarks) return;
    const viewH = Math.max(1, height);
    const camLen = Math.max(1e-4, camera.position.length());
    const fov = (camera.fov * Math.PI) / 180;
    const worldPerPx = (2 * Math.tan(fov / 2) * camLen) / viewH;
    const axes = camera.matrixWorld.elements;
    this.right.set(axes[0] ?? 1, axes[1] ?? 0, axes[2] ?? 0).normalize();
    this.up.set(axes[4] ?? 0, axes[5] ?? 1, axes[6] ?? 0).normalize();

    this.icon.position.copy(this.station);
    this.icon.scale.setScalar(44 * worldPerPx);
    this.arrow.scale.setScalar(22 * worldPerPx);

    const stationPx = this.project(camera, this.station, width, height);
    const aheadPx = this.project(camera, this.ahead, width, height);
    const dx = aheadPx.x - stationPx.x;
    const dy = aheadPx.y - stationPx.y;
    const len = Math.hypot(dx, dy) || 1;
    const dirX = dx / len;
    const dirY = dy / len;
    const arrowMat = this.arrow.material;
    if (arrowMat instanceof SpriteMaterial) {
      arrowMat.rotation = Math.atan2(dirY, dirX);
    }
    // Keep the arrow and the name beside the station. A point many
    // minutes ahead falls off this close view.
    const arrowX = stationPx.x + dirX * 58;
    const arrowY = stationPx.y + dirY * 58;
    this.arrow.position
      .copy(this.station)
      .addScaledVector(this.right, (arrowX - stationPx.x) * worldPerPx)
      .addScaledVector(this.up, -(arrowY - stationPx.y) * worldPerPx);
    let px = -dirY;
    let py = dirX;
    if (py > 0) {
      px = -px;
      py = -py;
    }
    const labelH = 18;
    const labelW = labelH * this.labelAspect;
    const half = { w: labelW * 0.42, h: labelH * 0.45 };
    const gap = 28 + half.h;
    const shifted = shiftLabelOffMarks(
      { x: stationPx.x + px * gap, y: stationPx.y + py * gap },
      half,
      [{ x: stationPx.x, y: stationPx.y, radius: 26 }],
      8
    );
    this.label.position
      .copy(this.station)
      .addScaledVector(this.right, (shifted.x - stationPx.x) * worldPerPx)
      .addScaledVector(this.up, -(shifted.y - stationPx.y) * worldPerPx);
    this.label.scale.set(labelW * worldPerPx, labelH * worldPerPx, 1);
  }

  /** Right-hand side panel, as a fraction of the view. A bottom sheet is not one. */
  private noteSidePanel(width: number, height: number): void {
    this.coverFrame += 1;
    if (this.coverFrame % 12 !== 1) return;
    const panel = document.getElementById("toolbar");
    if (!panel || panel.hidden) {
      this.panelCover = 0;
      return;
    }
    const style = getComputedStyle(panel);
    if (style.display === "none" || style.visibility === "hidden") {
      this.panelCover = 0;
      return;
    }
    const rect = panel.getBoundingClientRect();
    if (
      rect.width < 80 ||
      rect.height < 120 ||
      rect.left < width * 0.5 ||
      rect.top > height * 0.42
    ) {
      this.panelCover = 0;
      return;
    }
    const covered = (width - rect.left) / Math.max(1, width);
    this.panelCover = Math.min(0.42, Math.max(0, covered));
  }

  private project(
    camera: PerspectiveCamera,
    point: Vector3,
    width: number,
    height: number
  ): { x: number; y: number } {
    this.scratch.copy(point).project(camera);
    return {
      x: (this.scratch.x * 0.5 + 0.5) * width,
      y: (-this.scratch.y * 0.5 + 0.5) * height,
    };
  }
}
