import { describe, expect, it } from "vitest";
// The app resolves 3d-tiles-renderer to these sources (vite.config.ts), so the
// patch in patches/ is what runs. The package "import" condition points at the
// prebuilt bundle, which the patch does not touch.
import {
  ImageOverlayPlugin,
  XYZTilesOverlay,
} from "../../node_modules/3d-tiles-renderer/src/three/plugins/images/ImageOverlayPlugin.js";

/**
 * A close city view raises the photo overlay from 256 to 512. Zooming back
 * out drops it to 256. 3d-tiles-renderer 0.5.5 then released the zoom that
 * the new resolution would pick, not the zoom the tile had locked, and the
 * page threw "DataCache: Attempting to release key that does not exist".
 */

interface RecordingSource {
  resolution: number;
  counts: Map<string, number>;
  lock: (...args: number[]) => Promise<{ key: string }>;
  release: (...args: number[]) => void;
  get: (...args: number[]) => { key: string } | null;
}

interface OverlaySurface {
  imageSource: { init: () => Promise<void> };
  regionImageSource: RecordingSource;
  isReady: boolean;
  calculateLevel: (range: number[]) => number;
  lockTexture: (range: number[]) => Promise<unknown>;
  releaseTexture: (range: number[], level?: number) => void;
  getTexture: (range: number[], level?: number) => unknown;
  setResolution: (resolution: number) => void;
}

interface PluginSurface {
  overlays: unknown[];
  overlayInfo: Map<unknown, { tileInfo: Map<unknown, unknown> }>;
  processedTiles: Set<unknown>;
  tileScenes: Map<unknown, unknown>;
  tileControllers: Map<unknown, unknown>;
  processQueue: { removeByFilter: (fn: (item: unknown) => boolean) => void };
  _initTileOverlayInfo: (tile: unknown, overlay: unknown) => void;
  disposeTile: (tile: unknown) => void;
}

function recordingSource(): RecordingSource {
  const counts = new Map<string, number>();
  return {
    resolution: 256,
    counts,
    lock(...args: number[]) {
      const key = args.join("_");
      counts.set(key, (counts.get(key) ?? 0) + 1);
      return Promise.resolve({ key });
    },
    release(...args: number[]) {
      const key = args.join("_");
      const count = counts.get(key) ?? 0;
      if (count <= 0) {
        throw new Error(
          "DataCache: Attempting to release key that does not exist"
        );
      }
      if (count === 1) counts.delete(key);
      else counts.set(key, count - 1);
    },
    get(...args: number[]) {
      const key = args.join("_");
      return counts.has(key) ? { key } : null;
    },
  };
}

async function photoOverlay(): Promise<OverlaySurface> {
  const overlay = new XYZTilesOverlay({
    url: "https://example.invalid/{z}/{x}/{y}.png",
    levels: 20,
  }) as unknown as OverlaySurface;
  await overlay.imageSource.init();
  overlay.regionImageSource = recordingSource();
  overlay.isReady = true;
  return overlay;
}

const HOUSTON_TILE = {
  boundingVolume: {
    // Small Houston box in radians, about one city tile across.
    region: [-1.665, 0.518, -1.663, 0.52, 0, 50],
  },
  children: [] as unknown[],
  internal: {},
};

describe("overlay texture lock level", () => {
  it("throws when release recalculates zoom after the photo resolution drops", async () => {
    const overlay = await photoOverlay();
    overlay.regionImageSource.resolution = 512;
    const range = [0.2351, 0.5865, 0.2352, 0.5866];
    const locked = overlay.calculateLevel(range);
    await overlay.lockTexture(range);
    overlay.regionImageSource.resolution = 256;
    const released = overlay.calculateLevel(range);
    expect(released).not.toBe(locked);
    expect(() => overlay.releaseTexture(range)).toThrow(
      "DataCache: Attempting to release key that does not exist"
    );
    overlay.releaseTexture(range, locked);
    expect(overlay.regionImageSource.counts.size).toBe(0);
  });

  it("releases the zoom a tile locked after the photo resolution drops", async () => {
    const overlay = await photoOverlay();
    overlay.regionImageSource.resolution = 512;
    const plugin = new ImageOverlayPlugin(
      {} as ConstructorParameters<typeof ImageOverlayPlugin>[0]
    ) as unknown as PluginSurface;
    const tile = {
      ...HOUSTON_TILE,
      children: [],
      internal: {},
    };
    plugin.overlays = [overlay];
    plugin.overlayInfo = new Map([[overlay, { tileInfo: new Map() }]]);
    plugin.processedTiles = new Set([tile]);
    plugin.tileScenes = new Map();
    plugin.tileControllers = new Map();
    plugin.processQueue = { removeByFilter() {} };

    plugin._initTileOverlayInfo(tile, overlay);
    const info = plugin.overlayInfo.get(overlay)?.tileInfo.get(tile) as {
      range: number[];
      level: number;
    };
    expect(info.range).toBeTruthy();
    const locked = overlay.calculateLevel(info.range);
    expect(info.level).toBe(locked);
    expect(overlay.regionImageSource.counts.size).toBe(1);

    overlay.regionImageSource.resolution = 256;
    expect(overlay.calculateLevel(info.range)).not.toBe(locked);
    expect(overlay.getTexture(info.range)).toBeNull();
    expect(overlay.getTexture(info.range, info.level)).toEqual({
      key: [...info.range, locked].join("_"),
    });

    expect(() => plugin.disposeTile(tile)).not.toThrow();
    expect(overlay.regionImageSource.counts.size).toBe(0);
  });
});
