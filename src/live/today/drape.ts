import {
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  LinearFilter,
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
import { cloudDetailKept, onCloudDetail } from "./cloudDetail";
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
import { calmTrueColor, GLARE_MIN_PIXELS } from "./glint";
import { polarArchivePlan } from "./polarArchive";
import { blendPolarNight, resetPolarCuts, stackPolarArchives } from "./polar";
import { applyPolarShade } from "./polarShade";
import { fillTrueColorFromPrior, prepareTrueColorTile } from "./seams";
import { TODAY_GAP_LABEL, type TodayProduct } from "./sources";
import {
  applyDatelineBlend,
  copySeamColumns,
  datelineFeatherPx,
  datelineSide,
  oppositeDatelineColumn,
  sealOverhangPadding,
  type DatelineSide,
} from "./wrapSeam";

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

interface SeamHold {
  texture: Texture;
  polar: Texture | null;
  width: number;
  height: number;
  cols: number;
  rows: number;
  feather: number;
  edge: Uint8ClampedArray;
  polarEdge: Uint8ClampedArray | null;
}

/**
 * Yesterday's true-colour mosaic draped on the globe. A tile that never
 * arrives is left undrawn, so the base imagery shows through. Black
 * pixels inside a tile are a gap (a pass the satellite missed, or winter
 * polar night). The previous day fills a missed pass when it has a
 * picture. Polar night is filled from an older true-colour day, so the
 * cap keeps ice, land, and cloud. The dusk follows latitude and fades
 * into that older day, so a tile edge does not leave a hard cut. Anything
 * still empty fades into the base map. Pale
 * glare on open water is mixed back toward the previous day.
 * A coarser tile of the same day stands in while a finer one loads.
 */
export class TodayEarthDrape {
  readonly object = new Group();
  private readonly label: HTMLElement;
  private readonly textures = new Map<string, Texture>();
  /** Older true-colour day sampled by the polar dusk, keyed with the daily tile. */
  private readonly polarBases = new Map<string, Texture>();
  /** Original antimeridian columns, so a later tile can crossfade the join. */
  private readonly seams = new Map<
    string,
    { west?: SeamHold; east?: SeamHold }
  >();
  private readonly shown = new Map<string, ShownTile>();
  private readonly loading = new Set<string>();
  private readonly retries = new TileRetryLedger();
  private readonly budgetBytes = textureBudgetBytes(
    (navigator as Navigator & { deviceMemory?: number }).deviceMemory
  );
  private queue: QueuedTile[] = [];
  private wantedTiles: TileAddress[] = [];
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
  /** Short date of the day glare was filled from, or empty. */
  private glareFrom = "";
  private labelText = "";
  /** Sentinel so the first publish, even with an empty day, still notifies. */
  private publishedDay = "\0";
  private publishedGlare = "\0";

  constructor(private readonly maxAnisotropy: number) {
    this.object.name = "today-earth";
    this.object.renderOrder = 1;
    this.label = ensureLabel();
    onCloudDetail(() => {
      if (!this.product || !this.iso) return;
      void this.apply({ product: this.product, iso: this.iso });
    });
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
      // Finer than this, the storm tile is thrown out for the budget and
      // the stand-in is a blur. Level 4 still has the cloud swirl.
      cloudDetailKept()
        ? Math.min(4, this.product.wmts.maxLevel)
        : this.product.wmts.maxLevel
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
    resetPolarCuts();
    this.clearMeshes();
    this.dropTextures();
    this.queue = [];
    this.wantedTiles = [];
    this.wantedKeys.clear();
    this.lastSignature = "";
    this.product = found.product;
    this.iso = found.iso;
    this.lockedTo = utcDay(0);
    this.gapsNoted = false;
    this.glareFrom = "";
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
        loaded.polarBase?.dispose();
        return;
      }
      this.hold(key, loaded.texture, loaded.polarBase);
      this.noteDateline(probe, loaded);
      if (loaded.gaps > 0) this.markGaps();
      if (loaded.filled >= GLARE_MIN_PIXELS) this.markGlare();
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
    if (day === this.publishedDay && this.glareFrom === this.publishedGlare) {
      return;
    }
    this.publishedDay = day;
    this.publishedGlare = this.glareFrom;
    document.dispatchEvent(
      new CustomEvent("roamingeye-today-earth", {
        detail: { day, glareFrom: this.glareFrom },
      })
    );
  }

  /** The date line grows a short note once a tile has unimaged ground. */
  private markGaps(): void {
    if (this.gapsNoted) return;
    this.gapsNoted = true;
    this.renderLabel();
  }

  /** Say which day filled the glare, once a tile actually copied it. */
  private markGlare(): void {
    if (this.glareFrom || !this.iso) return;
    this.glareFrom = timelineDayLabel(previousUtcDay(this.iso));
    this.renderLabel();
    this.publish(this.labelText, timelineDayLabel(this.iso));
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
    const noteText = todayLabelNote(this.gapsNoted, this.glareFrom);
    note.textContent = noteText;
    note.toggleAttribute("hidden", noteText === "");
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
    this.wantedTiles = [];
    this.wantedKeys.clear();
    this.lastSignature = "";
    this.gapsNoted = false;
    this.glareFrom = "";
    resetPolarCuts();
    this.publishedDay = "\0";
    this.publishedGlare = "\0";
  }

  private dropTextures(): void {
    for (const texture of this.textures.values()) texture.dispose();
    for (const texture of this.polarBases.values()) texture.dispose();
    this.textures.clear();
    this.polarBases.clear();
    this.seams.clear();
  }

  private reconcile(wanted: TileAddress[]): void {
    if (!this.product || !this.iso) return;
    const wantedByAddr = new Map(wanted.map((tile) => [addrKey(tile), tile]));
    for (const key of [...this.shown.keys()]) {
      if (!wantedByAddr.has(key)) this.removeShown(key);
    }
    this.wantedTiles = wanted;
    this.wantedKeys = new Set(wanted.map((tile) => this.keyFor(tile)));
    this.queue = [];
    for (const [akey, tile] of wantedByAddr) {
      const key = this.keyFor(tile);
      const entry = this.shown.get(akey);
      const cached = this.textures.get(key);
      if (cached && this.pairReady(tile)) {
        if (entry && !entry.provisional && entry.textureKey === key) continue;
        this.touch(key);
        this.show(tile, key, cached, null);
        continue;
      }
      if (
        !cached &&
        !this.loading.has(key) &&
        this.retries.canAttempt(key, performance.now())
      ) {
        this.queue.push({
          key,
          url: todayTileUrl(this.product, this.iso, tile),
          tile,
        });
      }
      if (cached) this.touch(key);
      if (!entry || entry.provisional) this.showAncestor(tile);
    }
    this.queueRoots();
    this.queue.sort((a, b) => tileRank(a.tile) - tileRank(b.tile));
    this.pump();
  }

  /**
   * The probe only fetches the western level-0 tile. Eastern children then
   * have nothing to stand on, so the base colour shows until every fine
   * tile arrives. Ask for the level-0 tile that actually covers each
   * wanted child, ahead of those children.
   */
  private queueRoots(): void {
    if (!this.product || !this.iso) return;
    const seen = new Set(this.queue.map((job) => job.key));
    for (const tile of this.wantedTiles) {
      const root = ancestorOf(tile, tile.level) ?? tile;
      const key = this.keyFor(root);
      if (this.textures.has(key) || this.loading.has(key) || seen.has(key)) {
        continue;
      }
      if (!this.retries.canAttempt(key, performance.now())) continue;
      seen.add(key);
      this.queue.push({
        key,
        url: todayTileUrl(this.product, this.iso, root),
        tile: root,
      });
    }
  }

  /**
   * A date-line tile waits until the other side exists, so the join is not
   * half a picture. A side that is not wanted, or that is waiting out a
   * failed fetch, does not hold its partner on the coarse stand-in.
   */
  private pairReady(tile: TileAddress): boolean {
    if (!datelineSide(tile)) return true;
    const opposite = {
      level: tile.level,
      row: tile.row,
      col: oppositeDatelineColumn(tile),
    };
    const key = this.keyFor(opposite);
    if (this.textures.has(key) || !this.wantedKeys.has(key)) return true;
    if (this.loading.has(key)) return false;
    return !this.retries.canAttempt(key, performance.now());
  }

  /** Show a loaded parent anywhere a fine tile is still missing. */
  private coverFromAncestors(): void {
    if (!this.product || !this.iso) return;
    for (const tile of this.wantedTiles) {
      const akey = addrKey(tile);
      const entry = this.shown.get(akey);
      const key = this.keyFor(tile);
      const own = this.textures.get(key);
      if (own && this.pairReady(tile)) {
        if (!entry || entry.provisional || entry.textureKey !== key) {
          this.show(tile, key, own, null);
        }
        continue;
      }
      if (!entry || entry.provisional) this.showAncestor(tile);
    }
  }

  private showAncestor(tile: TileAddress): void {
    for (let up = 1; up <= tile.level; up += 1) {
      const ancestor = ancestorOf(tile, up);
      if (!ancestor) return;
      const key = this.keyFor(ancestor);
      const texture = this.textures.get(key);
      if (!texture) continue;
      const entry = this.shown.get(addrKey(tile));
      if (entry?.provisional && entry.textureKey === key) return;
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
            loaded.polarBase?.dispose();
            return;
          }
          this.retries.recordSuccess(job.key);
          this.hold(job.key, loaded.texture, loaded.polarBase);
          this.noteDateline(job.tile, loaded);
          if (loaded.gaps > 0) this.markGaps();
          if (loaded.filled >= GLARE_MIN_PIXELS) this.markGlare();
          if (this.wantedKeys.has(job.key) && this.pairReady(job.tile)) {
            this.show(job.tile, job.key, loaded.texture, null);
          }
          this.coverFromAncestors();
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
    // The two date-line edges are the same meridian. A hair of overlap
    // covers the crack between the meshes. The overlapped columns already
    // share one colour, so the extra strip does not show as a second edge.
    const side = datelineSide(tile);
    const overlap = side ? 0.06 : 0;
    const westEdge = bounds.west - (side === "west" ? overlap : 0);
    const eastEdge = bounds.east + (side === "east" ? overlap : 0);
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
        const lon = westEdge + ((eastEdge - westEdge) * j) / segsU;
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
    const material = new MeshBasicMaterial({
      map: texture,
      side: DoubleSide,
      toneMapped: false,
      transparent: true,
      // A faded swath edge has to blend with the base map. Fully empty
      // pixels are discarded so a hole does not darken what is behind it.
      alphaTest: 0.02,
      depthWrite: true,
      polygonOffset: cloudDetailKept(),
      polygonOffsetFactor: cloudDetailKept() ? -tile.level : 0,
      polygonOffsetUnits: cloudDetailKept() ? -tile.level : 0,
    });
    applyPolarShade(material, this.polarBases.get(textureKey) ?? null);
    const mesh = new Mesh(geometry, material);
    if (cloudDetailKept()) mesh.renderOrder = tile.level;
    this.shown.set(akey, { mesh, textureKey, provisional });
    this.object.add(mesh);
  }

  private noteDateline(
    tile: TileAddress,
    loaded: {
      texture: Texture;
      polarBase: Texture | null;
      dailyPixels: Uint8ClampedArray;
      polarPixels: Uint8ClampedArray | null;
      width: number;
      height: number;
      cols: number;
      rows: number;
    }
  ): void {
    const side = datelineSide(tile);
    if (!side || loaded.cols < 2 || loaded.rows < 1) return;
    const feather = datelineFeatherPx(tile.level, loaded.cols);
    const edge = copySeamColumns(
      loaded.dailyPixels,
      loaded.width,
      loaded.height,
      side,
      loaded.cols,
      loaded.rows,
      feather
    );
    const polarEdge = loaded.polarPixels
      ? copySeamColumns(
          loaded.polarPixels,
          loaded.width,
          loaded.height,
          side,
          loaded.cols,
          loaded.rows,
          feather
        )
      : null;
    const slot = `${tile.level}:${tile.row}`;
    const pair = this.seams.get(slot) ?? {};
    pair[side] = {
      texture: loaded.texture,
      polar: loaded.polarBase,
      width: loaded.width,
      height: loaded.height,
      cols: loaded.cols,
      rows: loaded.rows,
      feather,
      edge,
      polarEdge,
    };
    this.seams.set(slot, pair);
    if (pair.west && pair.east) this.paintDateline(pair.west, pair.east);
  }

  private paintDateline(west: SeamHold, east: SeamHold): void {
    const rows = Math.min(west.rows, east.rows);
    const feather = Math.min(west.feather, east.feather);
    if (rows < 1 || feather < 1) return;
    this.blendTexture(west, east, "west", rows, feather, false);
    this.blendTexture(west, east, "east", rows, feather, false);
    if (west.polar && east.polar && west.polarEdge && east.polarEdge) {
      this.blendTexture(west, east, "west", rows, feather, true);
      this.blendTexture(west, east, "east", rows, feather, true);
    }
  }

  private blendTexture(
    west: SeamHold,
    east: SeamHold,
    side: DatelineSide,
    rows: number,
    feather: number,
    polar: boolean
  ): void {
    const hold = side === "west" ? west : east;
    const texture = polar ? hold.polar : hold.texture;
    const own = polar ? hold.polarEdge : hold.edge;
    const otherHold = side === "west" ? east : west;
    const other = polar ? otherHold.polarEdge : otherHold.edge;
    if (!texture || !own || !other) return;
    const canvas = texture.image as HTMLCanvasElement | undefined;
    if (
      !canvas ||
      canvas.width !== hold.width ||
      canvas.height !== hold.height
    ) {
      return;
    }
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
    applyDatelineBlend(
      image.data,
      hold.width,
      hold.height,
      side,
      hold.cols,
      rows,
      own,
      other,
      feather
    );
    ctx.putImageData(image, 0, 0);
    texture.needsUpdate = true;
  }

  private forgetSeam(texture: Texture | undefined): void {
    if (!texture) return;
    for (const [slot, pair] of this.seams) {
      if (pair.west?.texture === texture) delete pair.west;
      if (pair.east?.texture === texture) delete pair.east;
      if (!pair.west && !pair.east) this.seams.delete(slot);
    }
  }

  private hold(key: string, texture: Texture, polarBase: Texture | null): void {
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = this.maxAnisotropy;
    this.textures.delete(key);
    this.textures.set(key, texture);
    const previous = this.polarBases.get(key);
    if (previous && previous !== polarBase) previous.dispose();
    if (polarBase) this.polarBases.set(key, polarBase);
    else this.polarBases.delete(key);
  }

  private touch(key: string): void {
    const texture = this.textures.get(key);
    if (!texture) return;
    this.textures.delete(key);
    this.textures.set(key, texture);
  }

  private evict(): void {
    // The storm highlight is a handful of tiles. Dropping them puts a
    // blurry stand-in over the swirl.
    if (cloudDetailKept()) return;
    let bytes = this.textures.size * TILE_TEXTURE_BYTES;
    if (bytes <= this.budgetBytes) return;
    const inUse = new Set<string>();
    for (const entry of this.shown.values()) inUse.add(entry.textureKey);
    for (const key of [...this.textures.keys()]) {
      if (bytes <= this.budgetBytes) break;
      if (inUse.has(key)) continue;
      const evicted = this.textures.get(key);
      this.forgetSeam(evicted);
      evicted?.dispose();
      this.textures.delete(key);
      this.polarBases.get(key)?.dispose();
      this.polarBases.delete(key);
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
   * Fetch one JPEG and the same tile from the day before. Gaps and pale
   * glare are filled from that day. A polar tile also fetches an older
   * sunlit day so the night cap is a real photo. `gaps` counts on-globe
   * pixels that stayed empty before that fill. `filled` counts glare
   * pixels copied from the previous day.
   */
  private async loadPunched(
    url: string,
    tile: TileAddress
  ): Promise<{
    texture: Texture;
    gaps: number;
    filled: number;
    polarBase: Texture | null;
    dailyPixels: Uint8ClampedArray;
    polarPixels: Uint8ClampedArray | null;
    width: number;
    height: number;
    cols: number;
    rows: number;
  }> {
    const bitmap = await loadTodayBitmap(url, this.abort.signal);
    let prior: ImageBitmap | null = null;
    let archives: ImageBitmap[] = [];
    if (cloudDetailKept()) {
      try {
        return textureFromPunchedBitmap(
          bitmap,
          null,
          [],
          tile,
          this.maxAnisotropy
        );
      } finally {
        bitmap.close();
      }
    }
    try {
      const [priorBitmap, archiveBitmaps] = await Promise.all([
        this.loadPriorBitmap(tile),
        this.loadArchiveBitmaps(tile),
      ]);
      prior = priorBitmap;
      archives = archiveBitmaps;
      return textureFromPunchedBitmap(
        bitmap,
        prior,
        archives,
        tile,
        this.maxAnisotropy
      );
    } finally {
      bitmap.close();
      prior?.close();
      for (const archive of archives) archive.close();
    }
  }

  /** The day before, so glare on the water can be filled even with no gaps. */
  private async loadPriorBitmap(
    tile: TileAddress
  ): Promise<ImageBitmap | null> {
    if (!this.product || !this.iso) return null;
    const priorUrl = todayTileUrl(this.product, previousUtcDay(this.iso), tile);
    try {
      return await loadTodayBitmap(priorUrl, this.abort.signal);
    } catch (err: unknown) {
      if (isAbortError(err) || this.abort.signal.aborted) throw err;
      return null;
    }
  }

  /** Older sunlit days for this tile. Empty when the tile is already in daylight. */
  private async loadArchiveBitmaps(tile: TileAddress): Promise<ImageBitmap[]> {
    const product = this.product;
    const day = this.iso;
    if (!product || !day) return [];
    const raw = tileBounds(tile);
    const plan = polarArchivePlan(raw.north, raw.south, day);
    if (plan.dates.length === 0) return [];
    const loaded = await Promise.all(
      plan.dates.map(async (iso) => {
        try {
          return await loadTodayBitmap(
            todayTileUrl(product, iso, tile),
            this.abort.signal
          );
        } catch (err: unknown) {
          if (isAbortError(err) || this.abort.signal.aborted) throw err;
          return null;
        }
      })
    );
    return loaded.filter((bitmap): bitmap is ImageBitmap => bitmap !== null);
  }
}

/**
 * Copy a north-up JPEG into a canvas, fill gaps and pale glare from the
 * previous day, and fade the edges. flipY on the canvas texture matches
 * the tile UVs (v = 0 at the south).
 */
function textureFromPunchedBitmap(
  bitmap: ImageBitmap,
  prior: ImageBitmap | null,
  archives: readonly ImageBitmap[],
  tile: TileAddress,
  anisotropy: number
): {
  texture: Texture;
  gaps: number;
  filled: number;
  polarBase: Texture | null;
  dailyPixels: Uint8ClampedArray;
  polarPixels: Uint8ClampedArray | null;
  width: number;
  height: number;
  cols: number;
  rows: number;
} {
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Today's Earth could not read a tile");
  ctx.drawImage(bitmap, 0, 0);
  // A storm highlight keeps the photograph. The gap and glare passes
  // turn this swirl into flat blue. Read the pixels only after the
  // texture is built, so the canvas stays the sharp photo.
  if (cloudDetailKept()) {
    const globe = onGlobePixelSize(tile, canvas.width, canvas.height);
    const texture = new CanvasTexture(canvas);
    texture.anisotropy = anisotropy;
    texture.colorSpace = SRGBColorSpace;
    texture.generateMipmaps = false;
    texture.minFilter = LinearFilter;
    texture.magFilter = LinearFilter;
    texture.needsUpdate = true;
    return {
      texture,
      gaps: 0,
      filled: 0,
      polarBase: null,
      dailyPixels: new Uint8ClampedArray(0),
      polarPixels: null,
      width: canvas.width,
      height: canvas.height,
      cols: globe.cols,
      rows: globe.rows,
    };
  }
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const globe = onGlobePixelSize(tile, canvas.width, canvas.height);
  let priorData: Uint8ClampedArray | null = null;
  if (prior && prior.width === bitmap.width && prior.height === bitmap.height) {
    priorData = bitmapPixels(prior);
    if (priorData) {
      fillTrueColorFromPrior(
        image.data,
        priorData,
        canvas.width,
        globe.cols,
        globe.rows
      );
    }
  }
  const calm = calmTrueColor(
    image.data,
    priorData,
    canvas.width,
    canvas.height,
    globe.cols,
    globe.rows,
    cloudDetailKept()
  );
  const gaps = prepareTrueColorTile(
    image.data,
    canvas.width,
    canvas.height,
    globe.cols,
    globe.rows
  );
  const raw = tileBounds(tile);
  const layers: Uint8ClampedArray[] = [];
  if (archives.length > 0 && priorData) layers.push(priorData);
  for (const archive of archives) {
    if (archive.width !== bitmap.width || archive.height !== bitmap.height)
      continue;
    const pixels = bitmapPixels(archive);
    if (pixels) layers.push(pixels);
  }
  const stacked =
    layers.length > 0
      ? stackPolarArchives(
          layers,
          canvas.width,
          canvas.height,
          raw.north,
          raw.south
        )
      : null;
  blendPolarNight(
    image.data,
    canvas.width,
    canvas.height,
    globe.cols,
    globe.rows,
    raw.north,
    raw.south,
    stacked
  );
  sealOverhangPadding(
    image.data,
    canvas.width,
    canvas.height,
    globe.cols,
    globe.rows
  );
  if (stacked) {
    sealOverhangPadding(
      stacked,
      canvas.width,
      canvas.height,
      globe.cols,
      globe.rows
    );
  }
  ctx.putImageData(image, 0, 0);
  const texture = new CanvasTexture(canvas);
  texture.anisotropy = anisotropy;
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  const polarBase = stacked
    ? textureFromPixels(stacked, canvas.width, canvas.height, anisotropy)
    : null;
  return {
    texture,
    gaps,
    filled: calm.filled,
    polarBase,
    dailyPixels: image.data,
    polarPixels: stacked,
    width: canvas.width,
    height: canvas.height,
    cols: globe.cols,
    rows: globe.rows,
  };
}

function bitmapPixels(bitmap: ImageBitmap): Uint8ClampedArray | null {
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(bitmap, 0, 0);
  return ctx.getImageData(0, 0, canvas.width, canvas.height).data;
}

function textureFromPixels(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  anisotropy: number
): Texture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Today's Earth could not store a polar tile");
  const image = ctx.createImageData(width, height);
  image.data.set(pixels);
  ctx.putImageData(image, 0, 0);
  const texture = new CanvasTexture(canvas);
  texture.anisotropy = anisotropy;
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function todayLabelNote(gaps: boolean, glareFrom: string): string {
  if (gaps && glareFrom) {
    return `${TODAY_GAP_LABEL}. Bright glare filled from ${glareFrom}.`;
  }
  if (glareFrom) return `Bright glare filled from ${glareFrom}.`;
  if (gaps) return TODAY_GAP_LABEL;
  return "";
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

/** Roots and the date line load before the foreground, so the cap is covered first. */
function tileRank(tile: TileAddress): number {
  if (tile.level === 0) return 0;
  if (datelineSide(tile)) return 1;
  const bounds = clampedTileBounds(tile);
  if (bounds.north >= 90 - 1e-6 || bounds.south <= -90 + 1e-6) return 2;
  return 3;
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
