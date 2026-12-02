import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  SRGBColorSpace,
  Texture,
  type PerspectiveCamera,
} from "three";
import {
  geodeticLatLngToVector3,
  vector3ToGeodeticLatLng,
} from "../../lib/geo";
import { fallbackTileUrl } from "../../lib/tileFallback";
import { HttpError, isAbortError } from "../../lib/net";
import {
  ancestorOf,
  ancestorUvRect,
  clampedTileBounds,
  meshSegmentsForSpan,
  selectLodTiles,
  TileRetryLedger,
  tileBounds,
  textureBudgetBytes,
  TILE_TEXTURE_BYTES,
  type TileAddress,
  type UvRect,
} from "../../lib/tiles";
import { loadAbortableTexture } from "../../lib/textures";
import { GLOBE_RADIUS } from "../../overlays/types";
import { DataDelayNotice } from "../../ui/DataDelayNotice";
import { setLiveDetail } from "../satellites/menu";
import {
  recallToday,
  rememberToday,
  resolveLatestCompleteDay,
  satelliteViewLabel,
  timelineDayLabel,
  todayProbeAddress,
  todayTileIsImage,
  todayTileUrl,
  unavailableLabel,
  utcDay,
  type ResolvedDay,
} from "./day";
import type { TodayProduct } from "./sources";

/** Just above the monthly HD tiles (1.0008), just under the graticule (1.001). */
const DRAPE_RADIUS = GLOBE_RADIUS * 1.00092;
const MAX_INFLIGHT = 6;
const OVERLAY_ID = "today-earth";

interface ShownTile {
  mesh: Mesh;
  textureKey: string;
  provisional: boolean;
}

interface QueuedTile {
  key: string;
  url: string;
  tile: TileAddress;
}

/**
 * Yesterday's true-colour mosaic draped on the globe. A tile that never
 * arrives is left undrawn, so the monthly base imagery shows through.
 * A coarser tile of the same day stands in while a finer one loads.
 */
export class TodayEarthDrape {
  readonly object = new Group();
  private readonly label: HTMLElement;
  private readonly textures = new Map<string, Texture>();
  private readonly shown = new Map<string, ShownTile>();
  private readonly loading = new Set<string>();
  private readonly retries = new TileRetryLedger();
  private readonly budgetBytes = textureBudgetBytes(
    (navigator as Navigator & { deviceMemory?: number }).deviceMemory
  );
  private queue: QueuedTile[] = [];
  private wantedKeys = new Set<string>();
  private product: TodayProduct | null = null;
  private iso: string | null = null;
  private lockedTo = "";
  private pending: Promise<void> | null = null;
  private lastSignature = "";
  private lastUpdate = 0;
  private generation = 0;
  private abort = new AbortController();
  private readonly delay = new DataDelayNotice();

  constructor(private readonly maxAnisotropy: number) {
    this.object.name = "today-earth";
    this.object.renderOrder = 1;
    this.label = ensureLabel();
  }

  /**
   * Find the newest finished day and point the drape at it. A second
   * call on the same UTC date does not ask GIBS again.
   */
  activate(): Promise<void> {
    this.pending ??= this.resolve().finally(() => {
      this.pending = null;
    });
    return this.pending;
  }

  update(camera: PerspectiveCamera, viewportHeightPx: number): void {
    const on = this.object.parent?.visible ?? false;
    this.label.hidden = !on;
    this.delay.render(
      {
        feed: "trueColor",
        updatedAt: this.iso ? Date.parse(`${this.iso}T00:00:00.000Z`) : null,
      },
      on
    );
    if (!on || !this.product || !this.iso) return;
    const now = performance.now();
    if (now - this.lastUpdate < 250) return;
    this.lastUpdate = now;

    const distance = camera.position.length();
    const subpoint = vector3ToGeodeticLatLng(camera.position);
    const signature = [
      this.product.id,
      this.iso,
      subpoint.lat.toFixed(1),
      subpoint.lon.toFixed(1),
      distance.toFixed(2),
      viewportHeightPx,
    ].join(":");
    if (signature === this.lastSignature) return;
    this.lastSignature = signature;

    const wanted = selectLodTiles(
      {
        lat: subpoint.lat,
        lon: subpoint.lon,
        distance,
        fovDeg: camera.fov,
        aspect: camera.aspect,
        viewportHeightPx,
      },
      0,
      this.product.wmts.maxLevel
    );
    this.reconcile(wanted);
  }

  private async resolve(): Promise<void> {
    const today = utcDay(0);
    if (this.lockedTo === today && this.product && this.iso) {
      this.publish(satelliteViewLabel(this.iso), timelineDayLabel(this.iso));
      return;
    }
    const signal = this.abort.signal;
    const found = await resolveLatestCompleteDay(async (product, iso) => {
      if (signal.aborted) return false;
      return todayTileIsImage(
        fetch,
        todayTileUrl(product, iso, todayProbeAddress()),
        signal
      );
    });
    if (found) {
      await rememberToday(found);
      await this.apply(found);
      return;
    }
    const cached = await recallToday();
    if (cached) {
      await this.apply(cached);
      return;
    }
    this.clearDay();
    this.publish(unavailableLabel(), "");
  }

  private async apply(found: ResolvedDay): Promise<void> {
    this.generation += 1;
    this.abort.abort();
    this.abort = new AbortController();
    this.clearMeshes();
    this.dropTextures();
    this.queue = [];
    this.wantedKeys.clear();
    this.lastSignature = "";
    this.product = found.product;
    this.iso = found.iso;
    this.lockedTo = utcDay(0);
    this.publish(satelliteViewLabel(found.iso), timelineDayLabel(found.iso));

    const probe = todayProbeAddress();
    const key = this.keyFor(probe);
    if (this.textures.has(key) || this.loading.has(key)) return;
    const generation = this.generation;
    this.loading.add(key);
    try {
      const texture = await loadTodayTexture(
        todayTileUrl(found.product, found.iso, probe),
        this.abort.signal
      );
      if (generation !== this.generation) {
        texture.dispose();
        return;
      }
      this.hold(key, texture);
    } catch (err: unknown) {
      if (isAbortError(err)) return;
      // The day was published. This fetch can still fail. update() retries,
      // and a tile that never arrives leaves the monthly map visible.
    } finally {
      this.loading.delete(key);
    }
  }

  private publish(text: string, day = ""): void {
    this.label.textContent = text;
    setLiveDetail(OVERLAY_ID, text);
    document.dispatchEvent(
      new CustomEvent("roamingeye-today-earth", { detail: { day } })
    );
  }

  private clearDay(): void {
    this.generation += 1;
    this.abort.abort();
    this.abort = new AbortController();
    this.product = null;
    this.iso = null;
    this.lockedTo = "";
    this.clearMeshes();
    this.dropTextures();
    this.queue = [];
    this.wantedKeys.clear();
    this.lastSignature = "";
  }

  private dropTextures(): void {
    for (const texture of this.textures.values()) texture.dispose();
    this.textures.clear();
  }

  private reconcile(wanted: TileAddress[]): void {
    if (!this.product || !this.iso) return;
    const wantedByAddr = new Map(wanted.map((tile) => [addrKey(tile), tile]));
    for (const key of [...this.shown.keys()]) {
      if (!wantedByAddr.has(key)) this.removeShown(key);
    }
    this.wantedKeys = new Set(wanted.map((tile) => this.keyFor(tile)));
    this.queue = [];
    for (const [akey, tile] of wantedByAddr) {
      const key = this.keyFor(tile);
      const entry = this.shown.get(akey);
      if (entry && !entry.provisional && entry.textureKey === key) continue;
      const cached = this.textures.get(key);
      if (cached) {
        this.touch(key);
        this.show(tile, key, cached, null);
        continue;
      }
      if (
        !this.loading.has(key) &&
        this.retries.canAttempt(key, performance.now())
      ) {
        this.queue.push({
          key,
          url: todayTileUrl(this.product, this.iso, tile),
          tile,
        });
      }
      if (!entry) this.showAncestor(tile);
    }
    this.pump();
  }

  private showAncestor(tile: TileAddress): void {
    for (let up = 1; up <= tile.level; up += 1) {
      const ancestor = ancestorOf(tile, up);
      if (!ancestor) return;
      const key = this.keyFor(ancestor);
      const texture = this.textures.get(key);
      if (!texture) continue;
      this.touch(key);
      this.show(tile, key, texture, ancestorUvRect(tile, up), true);
      return;
    }
  }

  private pump(): void {
    while (this.loading.size < MAX_INFLIGHT && this.queue.length > 0) {
      const job = this.queue.shift();
      if (!job) break;
      const generation = this.generation;
      this.loading.add(job.key);
      loadTodayTexture(job.url, this.abort.signal)
        .then((texture) => {
          this.loading.delete(job.key);
          if (generation !== this.generation) {
            texture.dispose();
            return;
          }
          this.retries.recordSuccess(job.key);
          this.hold(job.key, texture);
          if (this.wantedKeys.has(job.key)) {
            this.show(job.tile, job.key, texture, null);
          }
          this.evict();
          this.pump();
        })
        .catch((err: unknown) => {
          this.loading.delete(job.key);
          if (generation !== this.generation || isAbortError(err)) {
            this.pump();
            return;
          }
          const delay = this.retries.recordFailure(job.key, performance.now());
          // No mesh of our own: the monthly imagery underneath stays visible.
          if (!this.shown.has(addrKey(job.tile))) this.showAncestor(job.tile);
          if (this.wantedKeys.has(job.key)) {
            window.setTimeout(() => {
              if (generation === this.generation) this.lastSignature = "";
            }, delay);
          }
          this.pump();
        });
    }
  }

  private show(
    tile: TileAddress,
    textureKey: string,
    texture: Texture,
    uvRect: UvRect | null,
    provisional = false
  ): void {
    const akey = addrKey(tile);
    this.removeShown(akey);
    const raw = tileBounds(tile);
    const bounds = clampedTileBounds(tile);
    const rect = uvRect ?? { u0: 0, v0: 0, u1: 1, v1: 1 };
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const segsU = meshSegmentsForSpan(bounds.east - bounds.west);
    const segsV = meshSegmentsForSpan(bounds.north - bounds.south);
    for (let i = 0; i <= segsV; i += 1) {
      const lat = bounds.south + ((bounds.north - bounds.south) * i) / segsV;
      const vFrac = (lat - raw.south) / (raw.north - raw.south);
      for (let j = 0; j <= segsU; j += 1) {
        const lon = bounds.west + ((bounds.east - bounds.west) * j) / segsU;
        const uFrac = (lon - raw.west) / (raw.east - raw.west);
        const point = geodeticLatLngToVector3(lat, lon, DRAPE_RADIUS);
        positions.push(point.x, point.y, point.z);
        uvs.push(
          rect.u0 + (rect.u1 - rect.u0) * uFrac,
          rect.v0 + (rect.v1 - rect.v0) * vFrac
        );
      }
    }
    const stride = segsU + 1;
    for (let i = 0; i < segsV; i += 1) {
      for (let j = 0; j < segsU; j += 1) {
        const a = i * stride + j;
        indices.push(a, a + stride, a + 1, a + 1, a + stride, a + stride + 1);
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    const mesh = new Mesh(
      geometry,
      new MeshBasicMaterial({
        map: texture,
        side: DoubleSide,
        toneMapped: false,
      })
    );
    this.shown.set(akey, { mesh, textureKey, provisional });
    this.object.add(mesh);
  }

  private hold(key: string, texture: Texture): void {
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = this.maxAnisotropy;
    this.textures.delete(key);
    this.textures.set(key, texture);
  }

  private touch(key: string): void {
    const texture = this.textures.get(key);
    if (!texture) return;
    this.textures.delete(key);
    this.textures.set(key, texture);
  }

  private evict(): void {
    let bytes = this.textures.size * TILE_TEXTURE_BYTES;
    if (bytes <= this.budgetBytes) return;
    const inUse = new Set<string>();
    for (const entry of this.shown.values()) inUse.add(entry.textureKey);
    for (const key of [...this.textures.keys()]) {
      if (bytes <= this.budgetBytes) break;
      if (inUse.has(key)) continue;
      this.textures.get(key)?.dispose();
      this.textures.delete(key);
      bytes -= TILE_TEXTURE_BYTES;
    }
  }

  private clearMeshes(): void {
    for (const key of [...this.shown.keys()]) this.removeShown(key);
  }

  private removeShown(akey: string): void {
    const entry = this.shown.get(akey);
    if (!entry) return;
    this.object.remove(entry.mesh);
    entry.mesh.geometry.dispose();
    (entry.mesh.material as MeshBasicMaterial).dispose();
    this.shown.delete(akey);
  }

  private keyFor(tile: TileAddress): string {
    return `${this.product?.id}:${this.iso}:${tile.level}:${tile.row}:${tile.col}`;
  }
}

async function loadTodayTexture(
  url: string,
  signal: AbortSignal
): Promise<Texture> {
  try {
    return await loadAbortableTexture(url, { signal, retries: 0 });
  } catch (err) {
    if (isAbortError(err) || signal.aborted) throw err;
    if (err instanceof HttpError && err.status === 404) throw err;
    const alt = fallbackTileUrl(url);
    if (!alt) throw err;
    return loadAbortableTexture(alt, { signal, retries: 0 });
  }
}

function addrKey(tile: TileAddress): string {
  return `${tile.level}:${tile.row}:${tile.col}`;
}

function ensureLabel(): HTMLElement {
  const existing = document.getElementById("today-earth-label");
  if (existing) return existing;
  const label = document.createElement("p");
  label.id = "today-earth-label";
  label.className = "today-earth-label";
  label.hidden = true;
  document.getElementById("app")?.append(label);
  return label;
}
