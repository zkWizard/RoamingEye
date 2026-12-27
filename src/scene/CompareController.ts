import {
  Camera,
  Group,
  MeshStandardMaterial,
  Object3D,
  SRGBColorSpace,
  Scene,
  Texture,
  Vector2,
  WebGLRenderer,
} from "three";
import { isAbortError, isBenignGlobeError } from "../lib/net";
import { loadAbortableTexture } from "../lib/textures";
import { gibsWmsUrl, type LayerConfig, type YearMonth } from "../lib/timeline";
import { CompareClosePatch, setGlobePatchClip } from "./CompareClosePatch";

/**
 * Renders the A/B comparison: the same scene drawn twice per frame with the
 * globe texture swapped, each pass scissored to one side of the divider. No
 * second scene, no shader changes. The camera, overlays, and lighting are
 * identical on both sides by construction.
 *
 * The pinned ("before") month owns its own full-resolution texture, loaded
 * once on enable; the live ("after") side is whatever GlobeTextureManager
 * currently has applied to the globe material.
 */
export class CompareController {
  /** Divider position as a fraction of the viewport width. */
  split = 0.5;

  private texture: Texture | undefined;
  private _pinned: YearMonth | undefined;
  private _active = false;
  private seq = 0;
  private loadAbort: AbortController | undefined;
  private layer: LayerConfig | undefined;
  private live: YearMonth | undefined;
  private readonly close: CompareClosePatch;

  /** Close pictures for both months. Added to the scene with the compare chunk. */
  readonly object: Group;

  constructor(
    private readonly material: MeshStandardMaterial,
    private readonly maxAnisotropy: number,
    /** Fires when the pinned texture finishes loading (or fails). */
    private readonly onReadyChange?: (ready: boolean) => void,
    /** Fires when a close picture finishes, so the globe can draw it. */
    onCloseReady?: () => void
  ) {
    this.close = new CompareClosePatch(maxAnisotropy, onCloseReady);
    this.object = this.close.object;
  }

  get active(): boolean {
    return this._active;
  }

  get pinned(): YearMonth | undefined {
    return this._pinned;
  }

  /** Ready to draw the split (pinned imagery in hand). */
  get showing(): boolean {
    return this._active && this.texture !== undefined;
  }

  /** The month on the live side, so a close picture can match it. */
  setLiveMonth(layer: LayerConfig, ym: YearMonth): void {
    this.layer = layer;
    this.live = ym;
  }

  /** Pin `ym` of `layer` as the left ("before") side. */
  enable(layer: LayerConfig, ym: YearMonth): void {
    this.disable();
    this._active = true;
    this._pinned = ym;
    this.layer = layer;
    const seq = ++this.seq;
    this.loadAbort?.abort();
    this.loadAbort = new AbortController();
    const signal = this.loadAbort.signal;
    // The globe already retries a missed month. The Then side used a plain
    // image load with no retry, so one slow NASA answer dropped the story.
    void loadAbortableTexture(
      gibsWmsUrl(layer, ym, {
        width: 2048,
        height: 1024,
        format: "image/png",
        transparent: true,
      }),
      { signal, retries: 2 }
    )
      .then((texture) => {
        if (seq !== this.seq || !this._active) {
          texture.dispose();
          return;
        }
        const show = (): void => {
          if (seq !== this.seq || !this._active) {
            texture.dispose();
            return;
          }
          texture.colorSpace = SRGBColorSpace;
          texture.anisotropy = this.maxAnisotropy;
          this.texture = texture;
          this.onReadyChange?.(true);
        };
        if (layer.id === "water") {
          void import("../lib/waterPaint")
            .then(async ({ paintWaterTexture, WATER_WORLD_BOUNDS }) => {
              await paintWaterTexture(texture, WATER_WORLD_BOUNDS);
              show();
            })
            .catch(() => show());
          return;
        }
        if (layer.id === "swe") {
          void import("../lib/snowWaterPaint")
            .then(({ snowWaterGlobeCellPixels, softenSnowWaterTexture }) => {
              const image = texture.image as { width?: number } | null;
              softenSnowWaterTexture(
                texture,
                snowWaterGlobeCellPixels(image?.width ?? 0)
              );
              show();
            })
            .catch(() => show());
          return;
        }
        if (layer.id === "precip") {
          void import("../lib/rainRecolor")
            .then(({ recolorRainTexture }) => {
              recolorRainTexture(texture);
              show();
            })
            .catch(() => show());
          return;
        }
        if (layer.id !== "aerosol") {
          show();
          return;
        }
        void import("../lib/aerosolPaint")
          .then(({ paintAerosolTexture }) => {
            paintAerosolTexture(texture);
            show();
          })
          .catch(() => show());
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
        console.warn("RoamingEye: compare imagery failed to load");
        this._active = false;
        this.onReadyChange?.(false);
      });
  }

  disable(): void {
    this.seq++;
    this.loadAbort?.abort();
    this.loadAbort = undefined;
    this._active = false;
    this._pinned = undefined;
    this.texture?.dispose();
    this.texture = undefined;
    this.close.clear();
  }

  /**
   * Two scissored passes: pinned month left of the divider, live month right.
   * Call in place of the normal `renderer.render` when `showing`.
   *
   * `liveOnly` objects (streamed HD tiles) are hidden for BOTH passes, not
   * just the pinned one. They can only ever hold the live month, so drawing
   * them on the live side alone makes a change-detection view whose two halves
   * are not comparable: the pinned side is the 2048×1024 full-globe texture
   * (0.176°/px), while the live side is re-draped with WMTS tiles that
   * subdivide toward the product's native resolution (overlays/
   * TiledImageryOverlay only activates past that base sharpness, MIN_LEVEL 2).
   * A coastline, snowline, or burn scar resolved on one side and smoothed away
   * on the other is then a resampling difference read as change, the exact
   * error the swipe exists to avoid. Suppressing the tiles puts both months on
   * the same grid at the same resolution, which is what makes the difference
   * across the seam attributable to the months rather than to the renderer.
   * Exiting compare restores them (visibility is saved and put back here).
   */
  renderSplit(
    renderer: WebGLRenderer,
    scene: Scene,
    camera: Camera,
    liveOnly: Object3D[] = [],
    aim?: { lat: number; lon: number }
  ): void {
    if (!this.texture) return;
    const size = renderer.getSize(new Vector2());
    const splitX = Math.round(size.x * this.split);
    const live = this.material.map;
    // Swapping between two loaded textures reuses the same shader program;
    // only a null↔texture change would require a material rebuild.
    const needsRebuild = live === null;
    const liveOnlyVisible = liveOnly.map((o) => o.visible);
    for (const o of liveOnly) o.visible = false;
    this.close.sync(camera, this.layer, this._pinned, this.live, aim);
    setGlobePatchClip(this.material, this.close.clipBounds());

    renderer.setScissorTest(true);

    this.material.map = this.texture;
    if (needsRebuild) this.material.needsUpdate = true;
    this.close.showSide("then");
    renderer.setScissor(0, 0, splitX, size.y);
    renderer.render(scene, camera);

    this.material.map = live;
    if (needsRebuild) this.material.needsUpdate = true;
    this.close.showSide("now");
    renderer.setScissor(splitX, 0, size.x - splitX, size.y);
    renderer.render(scene, camera);

    renderer.setScissorTest(false);
    renderer.setScissor(0, 0, size.x, size.y);
    this.close.hideSides();
    setGlobePatchClip(this.material, undefined);
    liveOnly.forEach((o, i) => (o.visible = liveOnlyVisible[i]));
  }
}
