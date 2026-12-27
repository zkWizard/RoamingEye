import {
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshStandardMaterial,
  NearestFilter,
  SRGBColorSpace,
  Texture,
} from "three";
import { scienceUsesNearest } from "../lib/scienceFilter";
import { primeGlobeUrl } from "../lib/firstGlobe";
import { isAbortError, isBenignGlobeError } from "../lib/net";
import { rainFetchDate } from "../lib/rainTimeline";
import { loadAbortableTexture } from "../lib/textures";
import {
  gibsWmsUrl,
  type LayerConfig,
  type YearMonth,
  type GibsImageOptions,
} from "../lib/timeline";

// The globe layer is drawn over satellite imagery: no-data must be see-through.
const GLOBE_IMAGE = { format: "image/png", transparent: true } as const;

function pictureDate(layer: LayerConfig, ym: YearMonth): YearMonth {
  return layer.id === "precip" ? rainFetchDate(ym) : ym;
}

/**
 * Loads NASA GIBS monthly composites and applies them to the globe material.
 *
 * To make scrubbing feel real-time, this uses two resolutions:
 *  - **Preview**: a small image for every month in the range, prefetched up
 *    front and cached. Crossing into a new month while dragging is then an
 *    instant cache hit, so the globe changes live at each boundary.
 *  - **Sharp**: a full-resolution image loaded (debounced) only for the month
 *    the user settles on, then swapped in to crisp up the view.
 *
 * The very first paint, when neither cache has the month, uses a still
 * smaller image (lib/firstGlobe.ts) so the curtain can lift, then upgrades
 * to the sharp composite. The settled picture is the sharp one.
 *
 * It also ignores stale loads (only the latest selection wins) and disposes
 * textures it no longer needs to bound GPU memory.
 */

interface ManagerOptions {
  /** Small image size used for instant scrubbing (default 512×256). */
  preview?: GibsImageOptions;
  /** Full-resolution size for the settled month (default 2048×1024). */
  sharp?: GibsImageOptions;
  /** Max full-resolution textures kept before the least-recently-used is dropped. */
  sharpCacheSize?: number;
  /** Max preview textures kept (LRU). Layers reaching back decades would
   * otherwise accumulate hundreds of megabytes of GPU textures. */
  previewCacheSize?: number;
  /** Delay before loading the sharp upgrade after the user stops, in ms. */
  debounceMs?: number;
  /**
   * How many preview images to prefetch concurrently. The default leaves
   * connections free for the close-up tiles. See {@link PREVIEW_FETCHES}.
   */
  prefetchConcurrency?: number;
  onLoadingChange?: (loading: boolean) => void;
  onError?: (key: string) => void;
  /** "prime" is the small first image; "sharp" is the settled composite. */
  onDisplayed?: (quality: "prime" | "sharp") => void;
}

/**
 * Month previews downloaded at once.
 *
 * A browser keeps about six connections to one host. NASA GIBS serves both
 * these previews and the close-up science tiles. Six previews at once take
 * every connection, so the tiles never start. The globe shell then steps
 * aside for a drape that is not there, and the land is the star field.
 * Two leaves the other connections for the tiles under the camera.
 */
const PREVIEW_FETCHES = 2;

export class GlobeTextureManager {
  private readonly material: MeshStandardMaterial;
  private readonly anisotropy: number;

  // Preview textures are kept for the whole current range; sharp textures are
  // a small LRU set (insertion order == recency).
  private readonly previewCache = new Map<string, Texture>();
  private readonly sharpCache = new Map<string, Texture>();

  private readonly preview: GibsImageOptions;
  private readonly sharp: GibsImageOptions;
  private readonly sharpCacheSize: number;
  private readonly previewCacheSize: number;
  private readonly debounceMs: number;
  private readonly prefetchConcurrency: number;
  private readonly onLoadingChange?: (loading: boolean) => void;
  private readonly onError?: (key: string) => void;
  private readonly onDisplayed?: (quality: "prime" | "sharp") => void;
  /** The small first image, disposed once the sharp composite replaces it. */
  private primeShown: Texture | undefined;
  private primeAbort: AbortController | undefined;

  private currentKey: string | undefined;
  /** Key of the texture this manager last put on the globe. */
  private shownKey: string | undefined;
  private sharpSeq = 0;
  private sharpTimer: ReturnType<typeof setTimeout> | undefined;
  /** A time-lapse is playing: previews only (see holdRefinement). */
  private refinementHeld = false;
  /**
   * Wildfire stories paint thinner smoke. The plain layer stays on dust.
   * The scale is part of the cache key, so a dust month is not reused as smoke.
   */
  private aerosolScale: "dust" | "smoke" = "dust";
  private lastShown:
    { layer: LayerConfig; ym: YearMonth; key: string } | undefined;
  private sharpAbort: AbortController | undefined;
  /** Preview fetch used while a time-lapse is playing and nothing is cached. */
  private heldAbort: AbortController | undefined;
  private prefetchSeq = 0;
  private prefetchAbort: AbortController | undefined;
  private readonly prefetching = new Set<string>();
  private warmSeq = 0;
  private warmAbort: AbortController | undefined;
  private readonly warming = new Set<string>();
  private readonly fetching = new Set<string>();

  constructor(
    material: MeshStandardMaterial,
    maxAnisotropy: number,
    options: ManagerOptions = {}
  ) {
    this.material = material;
    this.anisotropy = maxAnisotropy;
    this.preview = options.preview ?? { width: 512, height: 256 };
    this.sharp = options.sharp ?? { width: 2048, height: 1024 };
    this.sharpCacheSize = options.sharpCacheSize ?? 8;
    this.previewCacheSize = options.previewCacheSize ?? 120;
    this.debounceMs = options.debounceMs ?? 150;
    this.prefetchConcurrency = options.prefetchConcurrency ?? PREVIEW_FETCHES;
    this.onLoadingChange = options.onLoadingChange;
    this.onError = options.onError;
    this.onDisplayed = options.onDisplayed;
  }

  /**
   * Which haze curve the next aerosol month uses. Call this before show,
   * while the paint module is set to the same curve.
   */
  setAerosolScale(scale: "dust" | "smoke"): void {
    this.aerosolScale = scale;
  }

  /**
   * Show the given layer + month. Applies the best already-loaded texture
   * immediately (so scrubbing is live), then upgrades to full resolution once
   * the user settles.
   */
  show(layer: LayerConfig, ym: YearMonth): void {
    ym = pictureDate(layer, ym);
    const key = this.keyFor(layer, ym);
    if (key === this.currentKey) return;
    this.currentKey = key;
    this.lastShown = { layer, ym, key };
    this.heldAbort?.abort();
    this.primeAbort?.abort();

    const sharp = this.sharpCache.get(key);
    if (sharp) {
      this.touchSharp(key, sharp);
      this.apply(sharp, key);
      this.discardPrime();
      this.cancelSharp();
      // A cached hit also makes any in-flight sharp download for a previous
      // month pointless — stop paying for it.
      this.sharpAbort?.abort();
      this.primeAbort?.abort();
      this.onDisplayed?.("sharp");
      this.onLoadingChange?.(false);
      return;
    }

    const preview = this.previewCache.get(key);
    if (preview) {
      this.touchPreview(key, preview); // keep hot months at the LRU tail
      this.apply(preview, key); // instant — this is what makes scrubbing real-time
      this.discardPrime();
      this.onLoadingChange?.(false);
      // Playing, each month is on screen for a fraction of a second; a
      // full-resolution load per frame would be abandoned by the next one.
      if (this.refinementHeld) return;
    } else if (this.refinementHeld) {
      // Playback is waiting on this month. A full-resolution image with no
      // retries is what used to time out and leave the Retry chip up after
      // the time-lapse had already moved on. A preview is enough until the
      // playhead rests.
      this.onLoadingChange?.(true);
      this.loadHeldPreview(layer, ym, key);
      return;
    } else {
      // Nothing cached. A small image lifts the curtain; the sharp composite
      // replaces it. Playback that is waiting uses the preview path above.
      this.onLoadingChange?.(true);
      this.loadPrime(layer, ym, key);
      return;
    }

    this.scheduleSharp(layer, ym, key);
  }

  /** Stop warming other months so a city photo can use the connections. */
  pausePrefetch(): void {
    this.prefetchSeq++;
    this.prefetchAbort?.abort();
  }

  /**
   * Hold full-resolution loads while a time-lapse plays, and on release load
   * one for the month it came to rest on. A month with no preview still loads
   * while held: see show().
   */
  holdRefinement(held: boolean): void {
    if (held === this.refinementHeld) return;
    this.refinementHeld = held;
    if (held) return;
    const last = this.lastShown;
    if (
      last &&
      last.key === this.currentKey &&
      !this.sharpCache.has(last.key)
    ) {
      this.scheduleSharp(last.layer, last.ym, last.key);
    }
  }

  /**
   * Prefetch a small preview for every month in the range, so scrubbing is
   * instant. Safe to call repeatedly (e.g. on layer change); a new call
   * supersedes any in-flight prefetch and drops previews from other layers.
   */
  prefetchPreviews(layer: LayerConfig, months: YearMonth[]): void {
    const seq = ++this.prefetchSeq;
    // A superseded prefetch's downloads are pure waste. Cancel them rather
    // than letting them finish and be disposed.
    this.prefetchAbort?.abort();
    this.prefetchAbort = new AbortController();
    const signal = this.prefetchAbort.signal;
    this.abortWarm();
    this.prefetching.clear();
    this.disposePreviewsExcept(layer.id);

    // Dedupe by cache key: a static layer maps every month to the same key, so
    // it must enter the queue once, not once per month.
    const queued = new Set<string>();
    const pending = months.filter((raw) => {
      const ym = pictureDate(layer, raw);
      const key = this.keyFor(layer, ym);
      if (this.previewCache.has(key) || queued.has(key)) return false;
      queued.add(key);
      return true;
    });
    let next = 0;
    let active = 0;

    const pump = (): void => {
      if (seq !== this.prefetchSeq) return;
      while (active < this.prefetchConcurrency && next < pending.length) {
        const ym = pictureDate(layer, pending[next++]);
        const key = this.keyFor(layer, ym);
        if (
          this.previewCache.has(key) ||
          this.prefetching.has(key) ||
          this.warming.has(key) ||
          this.fetching.has(key)
        ) {
          continue;
        }
        active++;
        this.prefetching.add(key);
        loadAbortableTexture(
          gibsWmsUrl(layer, ym, { ...this.preview, ...GLOBE_IMAGE }),
          {
            signal,
            retries: 0,
            priority: "low",
          }
        )
          .then((texture) => {
            void this.paintField(layer, texture, key).then(() => {
              if (seq !== this.prefetchSeq) {
                texture.dispose();
                return;
              }
              this.prep(texture, true);
              this.previewCache.set(key, texture);
              this.evictPreviews();
            });
          })
          .catch(() => {
            // Abort or network failure: either way the pump moves on; a
            // missing preview just means that month loads on demand.
          })
          .finally(() => {
            this.prefetching.delete(key);
            active--;
            pump();
          });
      }
    };

    pump();
  }

  /**
   * Warm a few upcoming playback frames without dropping the months already
   * in flight for scrubbing. A miss just means that frame loads on demand.
   * A later call, a layer switch, or dispose cancels whatever is still out.
   */
  warmPreviews(layer: LayerConfig, months: YearMonth[]): void {
    const seq = ++this.warmSeq;
    this.warmAbort?.abort();
    this.warmAbort = new AbortController();
    const signal = this.warmAbort.signal;
    this.warming.clear();

    const queued = new Set<string>();
    const pending = months.filter((raw) => {
      const ym = pictureDate(layer, raw);
      const key = this.keyFor(layer, ym);
      if (
        this.previewCache.has(key) ||
        this.prefetching.has(key) ||
        this.fetching.has(key) ||
        queued.has(key)
      ) {
        return false;
      }
      queued.add(key);
      return true;
    });
    let next = 0;
    let active = 0;

    const pump = (): void => {
      if (seq !== this.warmSeq) return;
      while (active < this.prefetchConcurrency && next < pending.length) {
        const ym = pictureDate(layer, pending[next++]);
        const key = this.keyFor(layer, ym);
        if (
          this.previewCache.has(key) ||
          this.prefetching.has(key) ||
          this.fetching.has(key) ||
          this.warming.has(key)
        ) {
          continue;
        }
        active++;
        this.warming.add(key);
        loadAbortableTexture(
          gibsWmsUrl(layer, ym, { ...this.preview, ...GLOBE_IMAGE }),
          {
            signal,
            retries: 0,
            priority: "low",
          }
        )
          .then((texture) => {
            void this.paintField(layer, texture, key).then(() => {
              if (
                seq !== this.warmSeq ||
                signal.aborted ||
                (this.lastShown && this.lastShown.layer.id !== layer.id)
              ) {
                texture.dispose();
                return;
              }
              if (this.previewCache.has(key)) {
                texture.dispose();
                return;
              }
              this.prep(texture, true);
              this.previewCache.set(key, texture);
              this.evictPreviews();
            });
          })
          .catch(() => {
            // Abort or a miss: the frame loads on demand if it is still needed.
          })
          .finally(() => {
            this.warming.delete(key);
            active--;
            pump();
          });
      }
    };

    pump();
  }

  private abortWarm(): void {
    this.warmSeq++;
    this.warmAbort?.abort();
    this.warmAbort = undefined;
    this.warming.clear();
  }

  dispose(): void {
    this.cancelSharp();
    this.sharpAbort?.abort();
    this.heldAbort?.abort();
    this.primeAbort?.abort();
    this.discardPrime(true);
    this.prefetchSeq++; // stop any in-flight prefetch pumps
    this.prefetchAbort?.abort();
    this.abortWarm();
    this.prefetching.clear();
    this.fetching.clear();
    for (const texture of this.previewCache.values()) texture.dispose();
    for (const texture of this.sharpCache.values()) texture.dispose();
    this.previewCache.clear();
    this.sharpCache.clear();
  }

  // --- internals ------------------------------------------------------------

  /**
   * Fetch the small first image and, once it is on the globe, start the
   * sharp upgrade. The sharp request is issued before the loading callback
   * so a prefetch kicked off by that callback cannot take the connection
   * the upgrade needs.
   */
  private loadPrime(layer: LayerConfig, ym: YearMonth, key: string): void {
    this.primeAbort?.abort();
    this.primeAbort = new AbortController();
    const signal = this.primeAbort.signal;
    this.fetching.add(key);
    loadAbortableTexture(primeGlobeUrl(layer, ym), {
      signal,
      retries: 0,
      priority: "high",
    })
      .then((texture) => {
        void this.paintField(layer, texture, key).then(() => {
          if (signal.aborted || key !== this.currentKey) {
            texture.dispose();
            return;
          }
          if (this.sharpCache.has(key)) {
            texture.dispose();
            return;
          }
          this.prep(texture, true);
          // Apply first so the previous small image is no longer the map and
          // discardPrime can free it.
          this.apply(texture, key);
          this.discardPrime();
          this.primeShown = texture;
          this.onDisplayed?.("prime");
          if (!this.refinementHeld) this.loadSharpNow(layer, ym, key);
          this.onLoadingChange?.(false);
        });
      })
      .catch((err: unknown) => {
        if (isAbortError(err) || isBenignGlobeError(err)) return;
        if (key !== this.currentKey) return;
        // The small image missed. The sharp composite is the only way this
        // month arrives, held or not.
        this.loadSharpNow(layer, ym, key);
      })
      .finally(() => {
        this.fetching.delete(key);
      });
  }

  private discardPrime(force = false): void {
    const prime = this.primeShown;
    this.primeShown = undefined;
    if (!prime) return;
    if (!force && prime === this.material.map) return;
    prime.dispose();
  }

  /** Start the sharp download immediately (no scrub debounce). */
  private loadSharpNow(layer: LayerConfig, ym: YearMonth, key: string): void {
    this.cancelSharp();
    const seq = ++this.sharpSeq;
    this.loadSharp(layer, ym, key, seq);
  }

  private scheduleSharp(layer: LayerConfig, ym: YearMonth, key: string): void {
    this.cancelSharp();
    const seq = ++this.sharpSeq;
    this.sharpTimer = setTimeout(
      () => this.loadSharp(layer, ym, key, seq),
      this.debounceMs
    );
  }

  private cancelSharp(): void {
    clearTimeout(this.sharpTimer);
  }

  private loadSharp(
    layer: LayerConfig,
    ym: YearMonth,
    key: string,
    seq: number
  ): void {
    // One sharp download at a time: starting this one makes any previous
    // in-flight sharp request stale — cancel it instead of downloading a
    // texture the seq guard would only dispose.
    this.sharpAbort?.abort();
    this.sharpAbort = new AbortController();
    const signal = this.sharpAbort.signal;
    loadAbortableTexture(
      gibsWmsUrl(layer, ym, { ...this.sharp, ...GLOBE_IMAGE }),
      {
        signal,
        retries: 2,
        priority: "high",
      }
    )
      .then((texture) => {
        void this.paintField(layer, texture, key).then(() => {
          // Drop if a newer selection or sharp request superseded this one.
          if (seq !== this.sharpSeq || key !== this.currentKey) {
            texture.dispose();
            return;
          }
          this.prep(texture, false);
          this.touchSharp(key, texture);
          this.evictSharp();
          this.apply(texture, key);
          this.discardPrime();
          this.onDisplayed?.("sharp");
          this.onLoadingChange?.(false);
        });
      })
      .catch((err: unknown) => {
        // An abort is a non-event by design: the superseding request owns
        // the loading state and the user surface. Chrome sometimes rejects
        // a cancelled fetch as "signal is aborted without reason" rather
        // than a named AbortError, which used to surface the Retry chip
        // for a month the story had already left.
        if (
          signal.aborted ||
          isAbortError(err) ||
          isBenignGlobeError(err) ||
          seq !== this.sharpSeq ||
          key !== this.currentKey
        ) {
          return;
        }
        // A preview is already on the globe. The sharp image is only a
        // refinement, so its failure must not look like the month failed.
        if (this.previewCache.has(key)) return;
        // The small image or a preview for this same month is already up.
        // A failed upgrade is not a blank globe, and the retry button would
        // only confuse it. A picture left from an earlier layer or month
        // belongs to a different key, so this miss is still reported.
        if (this.material.map && this.shownKey === key) {
          this.onLoadingChange?.(false);
          return;
        }
        // External/network failure is recoverable. Warn, don't error, so it
        // doesn't trip the e2e "no console errors" smoke test.
        console.warn(`RoamingEye: failed to load imagery for ${key}`);
        this.onLoadingChange?.(false);
        // Forget the failed key so a retry of the same month reloads
        // instead of hitting the top-of-show() dedupe.
        this.currentKey = undefined;
        this.onError?.(key);
      });
  }

  /**
   * Preview-sized fetch for a month playback is waiting on. Retries, unlike
   * the settled sharp load, because this image is the one the frame shows.
   */
  private loadHeldPreview(
    layer: LayerConfig,
    ym: YearMonth,
    key: string
  ): void {
    const controller = new AbortController();
    this.heldAbort = controller;
    const signal = controller.signal;
    this.fetching.add(key);
    loadAbortableTexture(
      gibsWmsUrl(layer, ym, { ...this.preview, ...GLOBE_IMAGE }),
      { signal }
    )
      .then((texture) => {
        void this.paintField(layer, texture, key).then(() => {
          if (signal.aborted || key !== this.currentKey) {
            texture.dispose();
            return;
          }
          this.prep(texture, true);
          this.touchPreview(key, texture);
          this.evictPreviews();
          this.apply(texture, key);
          this.onLoadingChange?.(false);
        });
      })
      .catch((err: unknown) => {
        if (signal.aborted || isAbortError(err) || isBenignGlobeError(err)) {
          return;
        }
        console.warn(`RoamingEye: failed to load imagery for ${key}`);
        if (key !== this.currentKey) return;
        this.currentKey = undefined;
        this.onLoadingChange?.(false);
        this.onError?.(key);
      })
      .finally(() => {
        this.fetching.delete(key);
      });
  }

  /**
   * Rain, smoke, and surface water are painted before they are cached or shown.
   * Rain was green. Smoke was a pale wash with a hard dark block. Dry land on
   * the water map was an opaque white strip over the photo.
   */
  private paintField(
    layer: LayerConfig,
    texture: Texture,
    key: string
  ): Promise<void> {
    if (layer.id === "precip") {
      return import("../lib/rainRecolor")
        .then(({ recolorRainTexture }) => {
          recolorRainTexture(texture);
        })
        .catch(() => {
          // The NASA colours still draw. A tint failure is not a missing month.
        });
    }
    if (layer.id === "aerosol") {
      const scale = key.endsWith(":smoke") ? "smoke" : "dust";
      return import("../lib/aerosolPaint")
        .then(({ paintAerosolTexture }) => {
          paintAerosolTexture(texture, undefined, scale);
        })
        .catch(() => {
          // The NASA colours still draw. A tint failure is not a missing month.
        });
    }
    if (layer.id === "water") {
      return import("../lib/waterPaint")
        .then(async ({ paintWaterTexture, WATER_WORLD_BOUNDS }) => {
          await paintWaterTexture(texture, WATER_WORLD_BOUNDS);
        })
        .catch(() => {
          // The NASA colours still draw. A key failure is not a missing month.
        });
    }
    if (layer.id === "swe") {
      return import("../lib/snowWaterPaint")
        .then(({ snowWaterGlobeCellPixels, softenSnowWaterTexture }) => {
          const image = texture.image as { width?: number } | null;
          softenSnowWaterTexture(
            texture,
            snowWaterGlobeCellPixels(image?.width ?? 0)
          );
        })
        .catch(() => {
          // The NASA colours still draw. A soften failure is not a missing month.
        });
    }
    return Promise.resolve();
  }

  private apply(texture: Texture, key: string): void {
    // Mipmaps are generated when a texture is actually shown, not when it is
    // prefetched. A minified monthly colormap (land temperature especially)
    // shimmers without them, and an unshown preview should not pay for a
    // chain it may never display.
    if (scienceUsesNearest(this.lastShown?.layer.id)) {
      texture.generateMipmaps = false;
      texture.minFilter = NearestFilter;
      texture.magFilter = NearestFilter;
      texture.needsUpdate = true;
    } else if (!texture.generateMipmaps) {
      texture.generateMipmaps = true;
      texture.minFilter = LinearMipmapLinearFilter;
      texture.needsUpdate = true;
    }
    this.material.map = texture;
    this.shownKey = key;
    this.material.color.set(0xffffff);
    this.material.needsUpdate = true;
  }

  private prep(texture: Texture, isPreview: boolean): void {
    texture.colorSpace = SRGBColorSpace;
    if (scienceUsesNearest(this.lastShown?.layer.id)) {
      texture.generateMipmaps = false;
      texture.minFilter = NearestFilter;
      texture.magFilter = NearestFilter;
      return;
    }
    if (isPreview) {
      // Stay cheap in the cache. apply() builds the mip chain once this
      // texture is actually on the globe.
      texture.generateMipmaps = false;
      texture.minFilter = LinearFilter;
    } else {
      texture.anisotropy = this.anisotropy; // crisp limb on the settled month
      texture.generateMipmaps = true;
      texture.minFilter = LinearMipmapLinearFilter;
    }
  }

  private touchPreview(key: string, texture: Texture): void {
    this.previewCache.delete(key);
    this.previewCache.set(key, texture);
  }

  private evictPreviews(): void {
    while (this.previewCache.size > this.previewCacheSize) {
      const oldest = this.previewCache.keys().next().value as
        string | undefined;
      if (oldest === undefined) break;
      const texture = this.previewCache.get(oldest);
      this.previewCache.delete(oldest);
      if (texture && texture !== this.material.map) texture.dispose();
    }
  }

  private touchSharp(key: string, texture: Texture): void {
    this.sharpCache.delete(key);
    this.sharpCache.set(key, texture);
  }

  private evictSharp(): void {
    while (this.sharpCache.size > this.sharpCacheSize) {
      const oldest = this.sharpCache.keys().next().value as string | undefined;
      if (oldest === undefined) break;
      const texture = this.sharpCache.get(oldest);
      this.sharpCache.delete(oldest);
      if (texture && texture !== this.material.map) texture.dispose();
    }
  }

  private disposePreviewsExcept(layerId: string): void {
    const prefix = `${layerId}:`;
    for (const [key, texture] of this.previewCache) {
      if (!key.startsWith(prefix) && texture !== this.material.map) {
        texture.dispose();
        this.previewCache.delete(key);
      }
    }
  }

  private keyFor(layer: LayerConfig, ym: YearMonth): string {
    // Static (time-less) layers map every month to one cache entry, so scrubbing
    // never refetches them and prefetch fetches them exactly once.
    // Aerosol keeps the haze curve in the key. A smoke story and the plain
    // dust layer can share a month without reusing each other's paint.
    const month = `${ym.year}-${ym.month}`;
    const stamp =
      layer.id === "precip" && ym.day !== undefined
        ? `${month}-${ym.day}`
        : month;
    const base = layer.static ? `${layer.id}:static` : `${layer.id}:${stamp}`;
    if (layer.id !== "aerosol") return base;
    return `${base}:${this.aerosolScale}`;
  }
}
