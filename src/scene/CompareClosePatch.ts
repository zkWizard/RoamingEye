import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  NearestFilter,
  SRGBColorSpace,
  Texture,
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
import type { Camera } from "three";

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

  constructor(private readonly maxAnisotropy: number) {
    this.thenMesh = makePatchMesh();
    this.nowMesh = makePatchMesh();
    this.object.add(this.thenMesh, this.nowMesh);
    this.object.visible = false;
    this.thenMesh.visible = false;
    this.nowMesh.visible = false;
  }

  /** Load or keep the close pictures for this camera, layer, and months. */
  sync(
    camera: Camera,
    layer: LayerConfig | undefined,
    pinned: YearMonth | undefined,
    live: YearMonth | undefined
  ): void {
    const distance = camera.position.length();
    if (!layer || !pinned || !live || !compareCloseWanted(distance)) {
      this.clear();
      return;
    }
    const aim = vector3ToLatLng(camera.position);
    const monthsKey = viewKey(layer, pinned, live);
    if (
      this.bounds &&
      this.ready &&
      this.key.startsWith(monthsKey) &&
      compareCloseCovers(this.bounds, aim.lat, aim.lon, distance)
    ) {
      this.object.visible = true;
      return;
    }
    const nextKey = `${monthsKey}:${aim.lat.toFixed(2)}:${aim.lon.toFixed(2)}:${distance.toFixed(2)}`;
    if (this.key === nextKey || this.queued?.key === nextKey) return;
    // A flight keeps changing the aim. Wait until the camera settles, then
    // ask for one close picture of each month.
    this.queued = {
      layer,
      pinned,
      live,
      bounds: compareCloseBounds(aim.lat, aim.lon, distance),
      key: nextKey,
    };
    if (this.pending) clearTimeout(this.pending);
    this.pending = setTimeout(() => {
      this.pending = undefined;
      const next = this.queued;
      this.queued = undefined;
      if (!next) return;
      this.key = next.key;
      this.load(next.layer, next.pinned, next.live, next.bounds);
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
    this.bounds = undefined;
    this.ready = false;
    this.hideSides();
    clearMap(this.thenMesh);
    clearMap(this.nowMesh);
  }

  private load(
    layer: LayerConfig,
    pinned: YearMonth,
    live: YearMonth,
    bounds: Bounds
  ): void {
    const seq = ++this.seq;
    this.abort?.abort();
    this.abort = new AbortController();
    const signal = this.abort.signal;
    this.ready = false;
    this.hideSides();
    const thenUrl = compareCloseUrl(layer, pinned, bounds);
    const nowUrl = compareCloseUrl(layer, live, bounds);
    void Promise.all([
      loadAbortableTexture(thenUrl, { signal, retries: 2 }),
      loadAbortableTexture(nowUrl, { signal, retries: 2 }),
    ])
      .then(async ([thenTexture, nowTexture]) => {
        if (seq !== this.seq) {
          thenTexture.dispose();
          nowTexture.dispose();
          return;
        }
        await paintCloseTexture(layer, thenTexture);
        await paintCloseTexture(layer, nowTexture);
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
      })
      .catch((err: unknown) => {
        if (
          signal.aborted ||
          isAbortError(err) ||
          isBenignGlobeError(err) ||
          seq !== this.seq
        ) {
          return;
        }
        this.ready = false;
        this.key = "";
        this.hideSides();
      });
  }

  private rebuild(bounds: Bounds): void {
    replaceGeometry(this.thenMesh, bounds);
    replaceGeometry(this.nowMesh, bounds);
  }
}

function viewKey(
  layer: LayerConfig,
  pinned: YearMonth,
  live: YearMonth
): string {
  return `${layer.id}:${pinned.year}-${pinned.month}-${pinned.day ?? ""}:${live.year}-${live.month}-${live.day ?? ""}`;
}

function makePatchMesh(): Mesh {
  const material = new MeshBasicMaterial({
    color: 0xffffff,
    side: DoubleSide,
    depthWrite: false,
    transparent: true,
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
  const radius = 1.0015;
  const positions: number[] = [];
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
      indices.push(a, c, b, b, c, d);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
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
  const material = mesh.material as MeshBasicMaterial;
  material.map?.dispose();
  material.map = texture;
  material.needsUpdate = true;
}

function clearMap(mesh: Mesh): void {
  const material = mesh.material as MeshBasicMaterial;
  material.map?.dispose();
  material.map = null;
}

async function paintCloseTexture(
  layer: LayerConfig,
  texture: Texture
): Promise<void> {
  if (layer.id === "water") {
    const { paintWaterTexture } = await import("../lib/waterPaint");
    paintWaterTexture(texture);
    return;
  }
  if (layer.id === "aerosol") {
    const { paintAerosolTexture } = await import("../lib/aerosolPaint");
    paintAerosolTexture(texture);
  }
}
