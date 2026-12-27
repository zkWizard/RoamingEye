import {
  BufferGeometry,
  Float32BufferAttribute,
  FrontSide,
  Group,
  LinearFilter,
  Mesh,
  MeshStandardMaterial,
  NearestFilter,
  PerspectiveCamera,
  SRGBColorSpace,
  Texture,
  type Camera,
  type Material,
  type WebGLProgramParametersWithUniforms,
} from "three";
import {
  compareCloseBounds,
  compareCloseCovers,
  compareCloseUrl,
  compareCloseWanted,
} from "../lib/compareClose";
import { geodeticLatLngToVector3, vector3ToLatLng } from "../lib/geo";
import type { Bounds } from "../lib/imagery";
import { isAbortError, isBenignGlobeError } from "../lib/net";
import { scienceUsesNearest } from "../lib/scienceFilter";
import { loadAbortableTexture } from "../lib/textures";
import type { LayerConfig, YearMonth } from "../lib/timeline";

/**
 * Close comparison pictures for both months. The globe textures stay
 * underneath until both pictures arrive, so a slow answer never opens a hole.
 * Both sides use the same box and the same pixel size, so the swipe still
 * compares the months rather than the renderer.
 */
export class CompareClosePatch {
  readonly object = new Group();
  private readonly thenMesh: Mesh;
  private readonly nowMesh: Mesh;
  private bounds: Bounds | undefined;
  private key = "";
  private monthsKey = "";
  private failedKey = "";
  private seq = 0;
  private abort: AbortController | undefined;
  private ready = false;
  private pending: ReturnType<typeof setTimeout> | undefined;
  private queued:
    | {
        layer: LayerConfig;
        pinned: YearMonth;
        live: YearMonth;
        bounds: Bounds;
        key: string;
      }
    | undefined;

  constructor(
    private readonly maxAnisotropy: number,
    private readonly onReady?: () => void
  ) {
    this.thenMesh = makePatchMesh();
    this.nowMesh = makePatchMesh();
    this.object.add(this.thenMesh, this.nowMesh);
    this.object.visible = false;
    this.thenMesh.visible = false;
    this.nowMesh.visible = false;
  }

  /** Box the close picture covers, once both months have arrived. */
  clipBounds(): Bounds | undefined {
    return this.ready ? this.bounds : undefined;
  }

  /** Load or keep the close pictures for this camera, layer, and months. */
  sync(
    camera: Camera,
    layer: LayerConfig | undefined,
    pinned: YearMonth | undefined,
    live: YearMonth | undefined,
    aim?: { lat: number; lon: number }
  ): void {
    const distance = camera.position.length();
    if (!layer || !pinned || !live || !compareCloseWanted(distance)) {
      this.clear();
      return;
    }
    const point = aim ?? vector3ToLatLng(camera.position);
    const view = cameraView(camera);
    const monthsKey = viewKey(layer, pinned, live);
    if (this.monthsKey && this.monthsKey !== monthsKey) {
      this.dropPatch();
    }
    this.monthsKey = monthsKey;
    if (
      this.bounds &&
      this.ready &&
      compareCloseCovers(
        this.bounds,
        point.lat,
        point.lon,
        distance,
        view.fov,
        view.aspect
      )
    ) {
      this.object.visible = true;
      return;
    }
    const nextKey = `${monthsKey}:${point.lat.toFixed(4)}:${point.lon.toFixed(4)}:${distance.toFixed(4)}:${view.fov.toFixed(1)}:${view.aspect.toFixed(3)}`;
    if (this.key === nextKey || this.queued?.key === nextKey) return;
    if (this.failedKey === nextKey) return;
    // A flight keeps changing the aim. Wait until the camera settles, then
    // ask for one close picture of each month. The current patch stays up
    // until that replacement arrives, so a pan does not flash coarse cells.
    this.queued = {
      layer,
      pinned,
      live,
      bounds: compareCloseBounds(
        point.lat,
        point.lon,
        distance,
        view.fov,
        view.aspect
      ),
      key: nextKey,
    };
    if (this.pending) clearTimeout(this.pending);
    this.pending = setTimeout(() => {
      this.pending = undefined;
      const next = this.queued;
      this.queued = undefined;
      if (!next) return;
      this.key = next.key;
      this.load(next.layer, next.pinned, next.live, next.bounds, next.key);
    }, 280);
  }

  /** Draw one month's close picture. The other side stays hidden. */
  showSide(side: "then" | "now"): void {
    const on = this.ready;
    this.object.visible = on;
    this.thenMesh.visible = on && side === "then";
    this.nowMesh.visible = on && side === "now";
  }

  hideSides(): void {
    this.thenMesh.visible = false;
    this.nowMesh.visible = false;
    this.object.visible = false;
  }

  clear(): void {
    this.seq++;
    this.abort?.abort();
    this.abort = undefined;
    if (this.pending) clearTimeout(this.pending);
    this.pending = undefined;
    this.queued = undefined;
    this.key = "";
    this.monthsKey = "";
    this.failedKey = "";
    this.bounds = undefined;
    this.ready = false;
    this.hideSides();
    clearMap(this.thenMesh);
    clearMap(this.nowMesh);
  }

  /** Hide the current patch at once when the layer or months change. */
  private dropPatch(): void {
    this.seq++;
    this.abort?.abort();
    this.abort = undefined;
    if (this.pending) clearTimeout(this.pending);
    this.pending = undefined;
    this.queued = undefined;
    this.key = "";
    this.failedKey = "";
    this.bounds = undefined;
    this.ready = false;
    this.hideSides();
  }

  private load(
    layer: LayerConfig,
    pinned: YearMonth,
    live: YearMonth,
    bounds: Bounds,
    key: string
  ): void {
    const seq = ++this.seq;
    this.abort?.abort();
    this.abort = new AbortController();
    const signal = this.abort.signal;
    const keep = this.ready && this.monthsKey === viewKey(layer, pinned, live);
    if (!keep) {
      this.ready = false;
      this.hideSides();
    }
    const thenUrl = compareCloseUrl(layer, pinned, bounds);
    const nowUrl = compareCloseUrl(layer, live, bounds);
    void Promise.allSettled([
      loadAbortableTexture(thenUrl, { signal, retries: 2 }),
      loadAbortableTexture(nowUrl, { signal, retries: 2 }),
    ])
      .then(async (results) => {
        const thenResult = results[0];
        const nowResult = results[1];
        const thenTexture =
          thenResult.status === "fulfilled" ? thenResult.value : undefined;
        const nowTexture =
          nowResult.status === "fulfilled" ? nowResult.value : undefined;
        if (seq !== this.seq) {
          thenTexture?.dispose();
          nowTexture?.dispose();
          return;
        }
        if (!thenTexture || !nowTexture) {
          thenTexture?.dispose();
          nowTexture?.dispose();
          const reason =
            thenResult.status === "rejected"
              ? thenResult.reason
              : nowResult.status === "rejected"
                ? nowResult.reason
                : new Error("close picture failed");
          throw reason;
        }
        try {
          await paintCloseTexture(layer, thenTexture, bounds);
          await paintCloseTexture(layer, nowTexture, bounds);
        } catch (err) {
          thenTexture.dispose();
          nowTexture.dispose();
          throw err;
        }
        if (seq !== this.seq) {
          thenTexture.dispose();
          nowTexture.dispose();
          return;
        }
        this.bounds = bounds;
        this.rebuild(bounds);
        applyPatchTexture(
          this.thenMesh,
          thenTexture,
          layer,
          this.maxAnisotropy
        );
        applyPatchTexture(this.nowMesh, nowTexture, layer, this.maxAnisotropy);
        this.ready = true;
        this.failedKey = "";
        this.onReady?.();
      })
      .catch((err: unknown) => {
        if (seq !== this.seq) return;
        if (signal.aborted || isAbortError(err) || isBenignGlobeError(err)) {
          // A cancelled or transient miss must not pin this key with the
          // patch still missing. The next settled frame can ask again.
          if (this.key === key) this.key = "";
          return;
        }
        this.failedKey = key;
        this.key = "";
        if (!keep) {
          this.ready = false;
          this.hideSides();
        }
      });
  }

  private rebuild(bounds: Bounds): void {
    replaceGeometry(this.thenMesh, bounds);
    replaceGeometry(this.nowMesh, bounds);
  }
}

function cameraView(camera: Camera): { fov: number; aspect: number } {
  if (camera instanceof PerspectiveCamera) {
    return { fov: camera.fov, aspect: camera.aspect };
  }
  return { fov: 45, aspect: 1 };
}

function viewKey(
  layer: LayerConfig,
  pinned: YearMonth,
  live: YearMonth
): string {
  return `${layer.id}:${pinned.year}-${pinned.month}-${pinned.day ?? ""}:${live.year}-${live.month}-${live.day ?? ""}`;
}

function makePatchMesh(): Mesh {
  const material = new MeshStandardMaterial({
    color: 0xffffff,
    roughness: 1,
    metalness: 0,
    side: FrontSide,
    depthWrite: false,
    transparent: true,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const mesh = new Mesh(new BufferGeometry(), material);
  mesh.renderOrder = 2;
  mesh.frustumCulled = false;
  return mesh;
}

function replaceGeometry(mesh: Mesh, bounds: Bounds): void {
  mesh.geometry.dispose();
  mesh.geometry = patchGeometry(bounds);
}

function patchGeometry(bounds: Bounds): BufferGeometry {
  const segments = 32;
  const radius = 1;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const v = i / segments;
    const lat = bounds.south + (bounds.north - bounds.south) * v;
    for (let j = 0; j <= segments; j++) {
      const u = j / segments;
      const lon = bounds.west + (bounds.east - bounds.west) * u;
      const point = geodeticLatLngToVector3(lat, lon, radius);
      positions.push(point.x, point.y, point.z);
      const length = Math.hypot(point.x, point.y, point.z) || 1;
      normals.push(point.x / length, point.y / length, point.z / length);
      uvs.push(u, v);
    }
  }
  const stride = segments + 1;
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < segments; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

function applyPatchTexture(
  mesh: Mesh,
  texture: Texture,
  layer: LayerConfig,
  anisotropy: number
): void {
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = anisotropy;
  const nearest = Boolean(layer.categorical) || scienceUsesNearest(layer.id);
  texture.generateMipmaps = !nearest;
  texture.minFilter = nearest ? NearestFilter : LinearFilter;
  texture.magFilter = nearest ? NearestFilter : LinearFilter;
  texture.needsUpdate = true;
  const material = mesh.material as MeshStandardMaterial;
  material.map?.dispose();
  material.map = texture;
  material.needsUpdate = true;
}

function clearMap(mesh: Mesh): void {
  const material = mesh.material as MeshStandardMaterial;
  material.map?.dispose();
  material.map = null;
}

async function paintCloseTexture(
  layer: LayerConfig,
  texture: Texture,
  bounds: Bounds
): Promise<void> {
  try {
    if (layer.id === "precip") {
      const { recolorRainTexture } = await import("../lib/rainRecolor");
      recolorRainTexture(texture);
      return;
    }
    if (layer.id === "water") {
      const { paintWaterTexture } = await import("../lib/waterPaint");
      await paintWaterTexture(texture, bounds);
      return;
    }
    if (layer.id === "aerosol") {
      const { paintAerosolTexture } = await import("../lib/aerosolPaint");
      paintAerosolTexture(texture);
    }
  } catch {
    // The NASA colours still draw. A tint failure is not a missing month.
  }
}

interface ClipUniforms {
  enabled: { value: number };
  south: { value: number };
  north: { value: number };
  west: { value: number };
  east: { value: number };
}

const CLIP_KEY = "compareCloseClip";

/**
 * Hide the coarse globe picture under the close patch. Empty pixels in the
 * close picture then show the ground, not the old coarse cells.
 */
export function setGlobePatchClip(
  material: Material,
  bounds: Bounds | undefined
): void {
  const uniforms = clipUniforms(material);
  if (!bounds) {
    uniforms.enabled.value = 0;
    return;
  }
  uniforms.enabled.value = 1;
  uniforms.south.value = bounds.south;
  uniforms.north.value = bounds.north;
  uniforms.west.value = bounds.west;
  uniforms.east.value = bounds.east;
}

function clipUniforms(material: Material): ClipUniforms {
  const existing = material.userData[CLIP_KEY] as ClipUniforms | undefined;
  if (existing) return existing;
  const uniforms: ClipUniforms = {
    enabled: { value: 0 },
    south: { value: 0 },
    north: { value: 0 },
    west: { value: 0 },
    east: { value: 0 },
  };
  material.userData[CLIP_KEY] = uniforms;
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    installClip(shader, uniforms);
  };
  const previousKey = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => `${previousKey()}|compare-close-clip`;
  material.needsUpdate = true;
  return uniforms;
}

function installClip(
  shader: WebGLProgramParametersWithUniforms,
  uniforms: ClipUniforms
): void {
  shader.uniforms.uCompareClip = uniforms.enabled;
  shader.uniforms.uCompareSouth = uniforms.south;
  shader.uniforms.uCompareNorth = uniforms.north;
  shader.uniforms.uCompareWest = uniforms.west;
  shader.uniforms.uCompareEast = uniforms.east;
  shader.vertexShader = shader.vertexShader
    .replace("void main() {", "varying vec3 vCompareWorld;\nvoid main() {")
    .replace(
      "#include <project_vertex>",
      "#include <project_vertex>\nvCompareWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;"
    );
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "void main() {",
      `uniform float uCompareClip;
uniform float uCompareSouth;
uniform float uCompareNorth;
uniform float uCompareWest;
uniform float uCompareEast;
varying vec3 vCompareWorld;
void main() {`
    )
    .replace(
      "void main() {",
      `void main() {
  if (uCompareClip > 0.5) {
    vec3 n = normalize(vCompareWorld);
    float globeLat = degrees(atan(n.y, length(n.xz)));
    float lat = degrees(atan(tan(radians(globeLat)) / 0.9933056200098587));
    float lon = degrees(atan(n.z, -n.x)) - 180.0;
    lon = mod(lon + 180.0, 360.0) - 180.0;
    if (lat >= uCompareSouth && lat <= uCompareNorth && lon >= uCompareWest && lon <= uCompareEast) discard;
  }`
    );
}
