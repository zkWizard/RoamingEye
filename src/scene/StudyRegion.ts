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
} from "three";
import { geodeticLatLngToVector3 } from "../lib/geo";
import {
  allocateBoundsPartWidths,
  gibsRegionUrl,
  splitBoundsAtAntimeridian,
  type Bounds,
} from "../lib/imagery";
import { isAbortError } from "../lib/net";
import {
  closeUpCloudNote,
  compositeScene,
  cropOpaqueScene,
  mapWithConcurrency,
  pickSceneFill,
  plainMosaicStatus,
  SCENE_HOLE_FRACTION,
  SCENE_PICK_TIMEOUT_MS,
  sceneUnclearFraction,
  type CloudFillReport,
  type SceneFill,
} from "../lib/sceneSelection";
import { loadAbortableBitmap } from "../lib/textures";
import { formatYm, type YearMonth } from "../lib/timeline";

interface StudyCallbacks {
  onLoadingChange?: (loading: boolean) => void;
  /** Reports the resolved scene ("Sentinel-2 photo, 18 Aug 2024") or a no-data note. */
  onStatus?: (text: string) => void;
  /** A tighter box when empty swath edges can leave the view. */
  onFrame?: (bounds: Bounds) => void;
  /** A line under the day, or null when the photo has no cloud note. */
  onGap?: (note: string | null) => void;
  /** The photo is on the globe, so the drawn outline can step aside. */
  onPhoto?: () => void;
}

/** Full photo size. A drawn box is many kilometres across, so this stays sharp on screen. */
const CLOSEUP_TEXTURE = 1536;

/**
 * A high-resolution true-color patch draped over a small region of the globe.
 * For a given timeline month it automatically finds the clearest available
 * satellite pass (see sceneSelection) and drapes that 30 m imagery as a curved
 * sphere-segment mesh just above the base globe.
 */
export class StudyRegion {
  readonly object = new Group();
  private mesh: Mesh | undefined;
  /** The box the visitor drew. Probing always uses this, not a crop. */
  private drawn: Bounds | undefined;
  /** The box the mesh currently covers. */
  private meshBounds: Bounds | undefined;
  private monthKey: string | undefined;

  private seq = 0;
  /** Frame once more after the first photo, when the chart has folded. */
  private settleFrame = false;
  private debounce: ReturnType<typeof setTimeout> | undefined;
  private texAbort: AbortController | undefined;
  private pickAbort: AbortController | undefined;
  /** True while the first close-up photo is still downloading. */
  private mosaicBusy = false;
  private mosaicPainted = false;
  private mosaicKey: string | undefined;
  private queuedMosaic: {
    fill: SceneFill;
    view: Bounds;
    seq: number;
  } | null = null;

  constructor(
    private readonly maxAnisotropy: number,
    private readonly callbacks: StudyCallbacks = {}
  ) {
    this.object.visible = false;
  }

  get active(): boolean {
    return this.object.visible;
  }

  /** Show the patch for a region at a timeline month, rebuilding for new bounds. */
  show(bounds: Bounds, ym: YearMonth): void {
    this.drawn = bounds;
    this.settleFrame = true;
    this.ensureMesh(bounds);
    this.object.visible = true;
    nameStudyDock(ym);
    void this.resolve(ym);
  }

  /** Switch the patch to a new month (debounced for scrubbing). */
  setMonth(ym: YearMonth): void {
    if (!this.drawn) return;
    const key = monthKeyOf(ym);
    if (key === this.monthKey) return;
    nameStudyDock(ym);
    clearTimeout(this.debounce);
    this.debounce = setTimeout(() => void this.resolve(ym), 220);
  }

  hide(): void {
    this.object.visible = false;
    this.seq++; // invalidate any in-flight resolve
    this.texAbort?.abort(); // and stop paying for its texture download
    this.pickAbort?.abort();
    this.queuedMosaic = null;
    this.mosaicPainted = false;
    this.mosaicKey = undefined;
  }

  private async resolve(ym: YearMonth): Promise<void> {
    const drawn = this.drawn;
    if (!drawn || !this.mesh) return;
    this.monthKey = monthKeyOf(ym);
    const seq = ++this.seq;

    this.callbacks.onLoadingChange?.(true);
    this.callbacks.onGap?.(null);
    this.callbacks.onStatus?.(`Looking for a clear photo of ${formatYm(ym)}…`);

    this.pickAbort?.abort();
    this.texAbort?.abort();
    this.queuedMosaic = null;
    this.mosaicPainted = false;
    this.mosaicKey = undefined;
    this.pickAbort = new AbortController();
    const pickSignal = this.pickAbort.signal;
    let drapedPartial = false;
    let fill: SceneFill | null;
    const timeout = window.setTimeout(() => {
      if (seq !== this.seq || drapedPartial) return;
      this.pickAbort?.abort();
    }, SCENE_PICK_TIMEOUT_MS);
    try {
      fill = await pickSceneFill(drawn, ym, pickSignal, (partial) => {
        if (seq !== this.seq || drapedPartial) return;
        drapedPartial = true;
        this.callbacks.onStatus?.("Loading a close-up photo…");
        this.mosaicKey = sceneFillKey(partial);
        void this.loadMosaic(partial, drawn, seq);
      });
    } catch {
      fill = null;
    } finally {
      window.clearTimeout(timeout);
    }
    if (seq !== this.seq) return;

    if (!fill) {
      if (drapedPartial) return;
      this.callbacks.onLoadingChange?.(false);
      this.callbacks.onGap?.(null);
      this.callbacks.onStatus?.(
        pickSignal.aborted
          ? "The close-up photo did not load. Try again."
          : `No clear photo for ${formatYm(ym)}. Try another month.`
      );
      return;
    }

    const view = fill.frame ?? drawn;
    const reframed = !this.meshBounds || !sameBounds(this.meshBounds, view);
    this.ensureMesh(view);
    if (reframed && fill.frame) this.callbacks.onFrame?.(view);
    // A tighter frame builds a new mesh and drops the first photo. Paint
    // that box again, even when the chosen day did not change.
    if (reframed) {
      this.mosaicPainted = false;
      this.mosaicKey = undefined;
    }
    // The first usable day may already be downloading or on the globe.
    // Restarting that same download is what left the close-up as a blur.
    // A finished pick that chose a different pass still replaces it.
    if (
      drapedPartial &&
      !reframed &&
      (this.mosaicBusy || this.mosaicPainted) &&
      sceneFillKey(fill) === this.mosaicKey
    ) {
      return;
    }
    if (drapedPartial && this.mosaicBusy) {
      this.queuedMosaic = { fill, view, seq };
      if (reframed) this.texAbort?.abort();
      return;
    }
    void this.loadMosaic(fill, view, seq);
  }

  /**
   * Download the chosen passes and keep the least cloudy pixel at each
   * spot. A black cut is left transparent, and a real hole is named on
   * the chip.
   */
  private async loadMosaic(
    fill: SceneFill,
    view: Bounds,
    seq: number
  ): Promise<void> {
    if (seq !== this.seq) return;
    if (this.mosaicBusy) {
      this.queuedMosaic = { fill, view, seq };
      return;
    }
    this.texAbort?.abort();
    this.texAbort = new AbortController();
    const signal = this.texAbort.signal;
    this.mosaicBusy = true;
    this.mosaicKey = sceneFillKey(fill);
    try {
      const pixels = await mapWithConcurrency(fill.passes, 2, (pass) =>
        this.fetchPixels(pass.layer.wmsLayer, pass.date, view, signal)
      );
      if (seq !== this.seq || !this.mesh) return;
      const report: CloudFillReport = { pass: -1, pixels: 0 };
      const composited = compositeScene(
        pixels.map((layer, index) => ({
          pixels: layer,
          clear: fill.passes[index].clear,
        })),
        CLOSEUP_TEXTURE,
        report
      );
      let picture = composited;
      let pictureW = CLOSEUP_TEXTURE;
      let pictureH = CLOSEUP_TEXTURE;
      let framed = view;
      const cropped = cropOpaqueScene(
        composited,
        CLOSEUP_TEXTURE,
        CLOSEUP_TEXTURE,
        view
      );
      if (cropped) {
        picture = cropped.pixels;
        pictureW = cropped.width;
        pictureH = cropped.height;
        framed = cropped.frame;
        this.ensureMesh(framed);
      }
      const canvas = document.createElement("canvas");
      canvas.width = pictureW;
      canvas.height = pictureH;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("2d context unavailable");
      const image = ctx.createImageData(pictureW, pictureH);
      image.data.set(picture);
      ctx.putImageData(image, 0, 0);
      const unclear = sceneUnclearFraction(picture) > SCENE_HOLE_FRACTION;
      const minFill = Math.max(
        800,
        Math.floor(CLOSEUP_TEXTURE * CLOSEUP_TEXTURE * 0.004)
      );
      const donor =
        report.pass > 0 && report.pixels >= minFill
          ? (fill.passes[report.pass]?.date ?? null)
          : null;
      this.applyTexture(new CanvasTexture(canvas), seq, () => {
        this.mosaicPainted = true;
        this.callbacks.onStatus?.(plainMosaicStatus(fill.passes));
        this.callbacks.onGap?.(closeUpCloudNote(donor, unclear));
        if (this.settleFrame) {
          this.settleFrame = false;
          this.callbacks.onFrame?.(framed);
        }
      });
    } catch (err) {
      if (!isAbortError(err))
        this.textureFailed(fill.passes[0]?.date ?? "", seq);
    } finally {
      this.mosaicBusy = false;
      const queued = this.queuedMosaic;
      this.queuedMosaic = null;
      if (queued && queued.seq === this.seq) {
        void this.loadMosaic(queued.fill, queued.view, queued.seq);
      }
    }
  }

  /** One pass, stitched when the box crosses the antimeridian. */
  private async fetchPixels(
    wmsLayer: string,
    date: string,
    bounds: Bounds,
    signal: AbortSignal
  ): Promise<Uint8ClampedArray> {
    const parts = splitBoundsAtAntimeridian(bounds);
    const widths = allocateBoundsPartWidths(parts, CLOSEUP_TEXTURE);
    const bitmaps = await Promise.all(
      parts.map((part, index) =>
        loadAbortableBitmap(
          gibsRegionUrl(wmsLayer, part.bounds, date, {
            width: widths[index],
            height: CLOSEUP_TEXTURE,
          }),
          { signal, retries: 0 }
        )
      )
    );
    try {
      const canvas = document.createElement("canvas");
      canvas.width = CLOSEUP_TEXTURE;
      canvas.height = CLOSEUP_TEXTURE;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) throw new Error("2d context unavailable");
      let x = 0;
      for (let i = 0; i < bitmaps.length; i++) {
        ctx.drawImage(bitmaps[i], x, 0, widths[i], CLOSEUP_TEXTURE);
        x += widths[i];
      }
      return ctx.getImageData(0, 0, CLOSEUP_TEXTURE, CLOSEUP_TEXTURE).data;
    } finally {
      for (const bitmap of bitmaps) bitmap.close();
    }
  }

  private applyTexture(
    texture: Texture,
    seq: number,
    onApplied: () => void
  ): void {
    const mesh = this.mesh;
    if (seq !== this.seq || !mesh) {
      texture.dispose();
      return;
    }
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = this.maxAnisotropy;
    texture.needsUpdate = true;
    const material = mesh.material as MeshBasicMaterial;
    material.map?.dispose();
    material.map = texture;
    material.color.set(0xffffff);
    material.opacity = 1;
    // A soft edge blends into the map. The interior is opaque, so the
    // photo still covers the monthly layer where it has a picture.
    material.transparent = true;
    material.alphaTest = 0.04;
    material.depthWrite = true;
    material.needsUpdate = true;
    this.callbacks.onLoadingChange?.(false);
    onApplied();
    this.callbacks.onPhoto?.();
  }

  private textureFailed(date: string, seq: number): void {
    console.warn(`RoamingEye: high-res imagery failed for ${date}`);
    if (seq === this.seq) {
      this.callbacks.onLoadingChange?.(false);
      this.callbacks.onStatus?.("The close-up photo did not load. Try again.");
    }
  }

  private ensureMesh(bounds: Bounds): void {
    if (this.mesh && this.meshBounds && sameBounds(this.meshBounds, bounds)) {
      return;
    }
    this.buildMesh(bounds);
    this.meshBounds = { ...bounds };
  }

  private buildMesh(bounds: Bounds): void {
    this.disposeMesh();

    const segments = 48;
    const radius = 1.001; // above the base globe (clear of z-fighting up close)
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let i = 0; i <= segments; i++) {
      const v = i / segments;
      const lat = bounds.south + (bounds.north - bounds.south) * v;
      for (let j = 0; j <= segments; j++) {
        const u = j / segments;
        const lon = bounds.west + (bounds.east - bounds.west) * u;
        const p = geodeticLatLngToVector3(lat, lon, radius);
        positions.push(p.x, p.y, p.z);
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

    // Invisible until the photo arrives. A dark stand-in reads as a hole
    // in the map while the clear pass is still being chosen.
    const material = new MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: DoubleSide,
    });
    this.mesh = new Mesh(geometry, material);
    this.object.add(this.mesh);
  }

  private disposeMesh(): void {
    if (!this.mesh) return;
    this.object.remove(this.mesh);
    this.mesh.geometry.dispose();
    const material = this.mesh.material as MeshBasicMaterial;
    material.map?.dispose();
    material.dispose();
    this.mesh = undefined;
  }
}

/** The dock names the photo. Closing the close-up puts the layer name back. */
function nameStudyDock(ym: YearMonth): void {
  const label = `Satellite photo, ${formatYm(ym)}`;
  const current = document.querySelector(".layer-selector__current");
  if (!(current instanceof HTMLElement)) return;
  current.textContent = label;
  const trigger = current.closest("button");
  if (!trigger) return;
  trigger.title = label;
  trigger.setAttribute("aria-label", `Data layer: ${label}`);
}

function sceneFillKey(fill: SceneFill): string {
  return fill.passes.map((pass) => `${pass.layer.id}:${pass.date}`).join("|");
}

function monthKeyOf(ym: YearMonth): string {
  return `${ym.year}-${ym.month}`;
}

function sameBounds(a: Bounds, b: Bounds): boolean {
  return (
    Math.abs(a.south - b.south) < 1e-4 &&
    Math.abs(a.north - b.north) < 1e-4 &&
    Math.abs(a.west - b.west) < 1e-4 &&
    Math.abs(a.east - b.east) < 1e-4
  );
}
