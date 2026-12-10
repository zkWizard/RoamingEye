import {
  BufferGeometry,
  CanvasTexture,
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
import { loadAbortableBitmap } from "../../lib/textures";
import { GLOBE_RADIUS } from "../../overlays/types";
import { DataDelayNotice } from "../../ui/DataDelayNotice";
import { setLiveDetail } from "../satellites/menu";
import {
  recallToday,
  rememberToday,
  resolveLatestCompleteDay,
  satelliteViewLabel,
  timelineDayLabel,
  previousUtcDay,
  todayProbeAddress,
  todayTileIsImage,
  todayTileUrl,
  unavailableLabel,
  utcDay,
  type ResolvedDay,
} from "./day";
import { onGlobePixelSize } from "./gaps";
import {
  countOnGlobeHoles,
  fillTrueColorFromPrior,
  prepareTrueColorTile,
  PRIOR_FILL_MIN_HOLES,
} from "./seams";
import { TODAY_GAP_LABEL, type TodayProduct } from "./sources";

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
 * arrives is left undrawn, so the base imagery shows through. Black
 * pixels inside a tile are a gap (polar night, or a pass the satellite
 * missed). The previous day fills those when it has a picture, and what
 * is still empty fades into the base map instead of ending in a hard
 * cut. A coarser tile of the same day stands in while a finer one loads.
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
  private gapsNoted = false;
  private labelText = "";
  /** Sentinel so the first publish, even with an empty day, still notifies. */
  private publishedDay = "\0";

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
    this.gapsNoted = false;
    this.publish(satelliteViewLabel(found.iso), timelineDayLabel(found.iso));

    const probe = todayProbeAddress();
    const key = this.keyFor(probe);
    if (this.textures.has(key) || this.loading.has(key)) return;
    const generation = this.generation;
    this.loading.add(key);
    try {
      const loaded = await this.loadPunched(
        todayTileUrl(found.product, found.iso, probe),
        probe
      );
      if (generation !== this.generation) {
        loaded.texture.dispose();
        return;
      }
      this.hold(key, loaded.texture);
      if (loaded.gaps > 0) this.markGaps();
    } catch (err: unknown) {
      if (isAbortError(err)) return;
      // The day was published. This fetch can still fail. update() retries,
      // and a tile that never arrives leaves the monthly map visible.
    } finally {
      this.loading.delete(key);
    }
  }

  private publish(text: string, day = ""): void {
    this.labelText = text;
    this.renderLabel();
    setLiveDetail(OVERLAY_ID, text);
    if (day === this.publishedDay) return;
    this.publishedDay = day;
    document.dispatchEvent(
      new CustomEvent("roamingeye-today-earth", { detail: { day } })
    );
  }

  /** The date line grows a short note once a tile has unimaged ground. */
  private markGaps(): void {
    if (this.gapsNoted) return;
    this.gapsNoted = true;
    this.renderLabel();
  }

  private renderLabel(): void {
    let day = this.label.querySelector(".today-earth-label__day");
    let note = this.label.querySelector(".today-earth-label__note");
    if (!day || !note) {
      day = document.createElement("span");
      day.className = "today-earth-label__day";
      note = document.createElement("span");
      note.className = "today-earth-label__note";
      this.label.replaceChildren(day, note);
    }
    if (day.textContent !== this.labelText) day.textContent = this.labelText;
    note.textContent = this.gapsNoted ? TODAY_GAP_LABEL : "";
    note.toggleAttribute("hidden", !this.gapsNoted);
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
    this.gapsNoted = false;
    this.publishedDay = "\0";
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
      this.loadPunched(job.url, job.tile)
        .then((loaded) => {
          this.loading.delete(job.key);
          if (generation !== this.generation) {
            loaded.texture.dispose();
            return;
          }
          this.retries.recordSuccess(job.key);
          this.hold(job.key, loaded.texture);
          if (loaded.gaps > 0) this.markGaps();
          if (this.wantedKeys.has(job.key)) {
            this.show(job.tile, job.key, loaded.texture, null);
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
        transparent: true,
        // A faded swath edge has to blend with the base map. Fully empty
        // pixels are discarded so a hole does not darken what is behind it.
        alphaTest: 0.02,
        depthWrite: true,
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

  /**
   * Fetch one JPEG, fill its gaps from the previous day when that day has
   * a picture there, then fade whatever is still empty. `gaps` counts
   * on-globe pixels that stayed empty.
   */
  private async loadPunched(
    url: string,
    tile: TileAddress
  ): Promise<{ texture: Texture; gaps: number }> {
    const bitmap = await loadTodayBitmap(url, this.abort.signal);
    let prior: ImageBitmap | null = null;
    try {
      prior = await this.loadPriorBitmap(bitmap, tile);
      return textureFromPunchedBitmap(bitmap, prior, tile, this.maxAnisotropy);
    } finally {
      bitmap.close();
      prior?.close();
    }
  }

  /** The day before, only when this tile still has empty ground. */
  private async loadPriorBitmap(
    bitmap: ImageBitmap,
    tile: TileAddress
  ): Promise<ImageBitmap | null> {
    if (!this.product || !this.iso) return null;
    const holes = countBitmapHoles(bitmap, tile);
    if (holes < PRIOR_FILL_MIN_HOLES) return null;
    const priorUrl = todayTileUrl(this.product, previousUtcDay(this.iso), tile);
    try {
      return await loadTodayBitmap(priorUrl, this.abort.signal);
    } catch (err: unknown) {
      if (isAbortError(err) || this.abort.signal.aborted) throw err;
      return null;
    }
  }
}

/**
 * Copy a north-up JPEG into a canvas, fill gaps from the previous day,
 * and fade the edges. flipY on the canvas texture matches the tile UVs
 * (v = 0 at the south).
 */
function textureFromPunchedBitmap(
  bitmap: ImageBitmap,
  prior: ImageBitmap | null,
  tile: TileAddress,
  anisotropy: number
): { texture: Texture; gaps: number } {
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Today's Earth could not read a tile");
  ctx.drawImage(bitmap, 0, 0);
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const globe = onGlobePixelSize(tile, canvas.width, canvas.height);
  if (prior && prior.width === bitmap.width && prior.height === bitmap.height) {
    const priorCanvas = document.createElement("canvas");
    priorCanvas.width = prior.width;
    priorCanvas.height = prior.height;
    const priorCtx = priorCanvas.getContext("2d", { willReadFrequently: true });
    if (priorCtx) {
      priorCtx.drawImage(prior, 0, 0);
      const priorImage = priorCtx.getImageData(
        0,
        0,
        priorCanvas.width,
        priorCanvas.height
      );
      fillTrueColorFromPrior(
        image.data,
        priorImage.data,
        canvas.width,
        globe.cols,
        globe.rows
      );
    }
  }
  const gaps = prepareTrueColorTile(
    image.data,
    canvas.width,
    canvas.height,
    globe.cols,
    globe.rows
  );
  ctx.putImageData(image, 0, 0);
  const texture = new CanvasTexture(canvas);
  texture.anisotropy = anisotropy;
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return { texture, gaps };
}

/** How much empty ground a JPEG has, before paying for the previous day. */
function countBitmapHoles(bitmap: ImageBitmap, tile: TileAddress): number {
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return 0;
  ctx.drawImage(bitmap, 0, 0);
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const globe = onGlobePixelSize(tile, canvas.width, canvas.height);
  return countOnGlobeHoles(image.data, canvas.width, globe.cols, globe.rows);
}

async function loadTodayBitmap(
  url: string,
  signal: AbortSignal
): Promise<ImageBitmap> {
  try {
    return await loadAbortableBitmap(url, { signal, retries: 0 });
  } catch (err) {
    if (isAbortError(err) || signal.aborted) throw err;
    if (err instanceof HttpError && err.status === 404) throw err;
    const alt = fallbackTileUrl(url);
    if (!alt) throw err;
    return loadAbortableBitmap(alt, { signal, retries: 0 });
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
