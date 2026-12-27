import { MeshStandardMaterial, Texture } from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LAYERS, type YearMonth } from "../lib/timeline";
import { GlobeTextureManager } from "./GlobeTextureManager";
import { createPlayWarmer } from "../ui/playWarm";
import "../lib/aerosolPaint";

// The haze paint loads on demand. Evaluating it here means that import is
// already done when a texture resolves, so the sharp request still lands
// in the same turn the tests flush.

/**
 * A story scrubs months that are not in the preview cache, and it aborts the
 * sharp image that was already in flight. Neither of those may raise the
 * Retry chip once a picture of that same month is on the globe, or once a
 * newer request owns it. A miss for a new layer or month still raises it,
 * even while the previous picture is still showing.
 */

const { loadAbortableTexture } = vi.hoisted(() => ({
  loadAbortableTexture: vi.fn(),
}));

vi.mock("../lib/textures", () => ({
  loadAbortableTexture,
}));

interface Pending {
  url: string;
  signal: AbortSignal | undefined;
  resolve: (texture: Texture) => void;
  reject: (err: unknown) => void;
}

const pending: Pending[] = [];

function armLoader(): void {
  loadAbortableTexture.mockImplementation(
    (url: string, options?: { signal?: AbortSignal }) =>
      new Promise<Texture>((resolve, reject) => {
        pending.push({
          url,
          signal: options?.signal,
          resolve,
          reject,
        });
      })
  );
}

function widthOf(url: string): string | null {
  return new URL(url).searchParams.get("WIDTH");
}

const april: YearMonth = { year: 2023, month: 4 };
const may: YearMonth = { year: 2023, month: 5 };

describe("GlobeTextureManager story loads", () => {
  afterEach(() => {
    pending.length = 0;
    loadAbortableTexture.mockReset();
    vi.restoreAllMocks();
  });

  function manager(onError = vi.fn()): GlobeTextureManager {
    armLoader();
    return new GlobeTextureManager(new MeshStandardMaterial(), 1, {
      preview: { width: 1024, height: 512 },
      sharp: { width: 2048, height: 1024 },
      debounceMs: 0,
      onError,
    });
  }

  async function flush(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  it("does not report a sharp load that a newer month already aborted", async () => {
    const onError = vi.fn();
    const textures = manager(onError);
    textures.show(LAYERS.aerosol, april);
    await flush();
    const first = pending[0];
    expect(first).toBeDefined();
    textures.show(LAYERS.aerosol, may);
    await flush();
    // Chrome reports some cancelled fetches as a plain network error.
    first?.reject(new TypeError("Failed to fetch"));
    await flush();
    expect(onError).not.toHaveBeenCalled();
    textures.dispose();
  });

  it("does not report a sharp miss when the preview is already showing", async () => {
    const onError = vi.fn();
    const textures = manager(onError);
    textures.prefetchPreviews(LAYERS.aerosol, [april]);
    await flush();
    const preview = pending[0];
    expect(widthOf(preview?.url ?? "")).toBe("1024");
    preview?.resolve(new Texture());
    await flush();
    textures.show(LAYERS.aerosol, april);
    await flush();
    const sharp = pending.find((item) => widthOf(item.url) === "2048");
    expect(sharp).toBeDefined();
    sharp?.reject(new Error("HTTP 408"));
    await flush();
    expect(onError).not.toHaveBeenCalled();
    textures.dispose();
  });

  it("does not report a sharp miss over the same month's small image", async () => {
    const onError = vi.fn();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const textures = manager(onError);
    textures.show(LAYERS.aerosol, april);
    await flush();
    expect(widthOf(pending[0]?.url ?? "")).toBe("512");
    pending[0]?.resolve(new Texture());
    await flush();
    const sharp = pending.find((item) => widthOf(item.url) === "2048");
    expect(sharp).toBeDefined();
    sharp?.reject(new Error("HTTP 408"));
    await flush();
    expect(onError).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
    // The small image is the picture for this month, so the same selection
    // stays put instead of starting another download.
    const inflight = pending.length;
    textures.show(LAYERS.aerosol, april);
    await flush();
    expect(pending).toHaveLength(inflight);
    warn.mockRestore();
    textures.dispose();
  });

  it("reports a sharp miss when another layer's picture is still showing", async () => {
    const onError = vi.fn();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const textures = manager(onError);
    textures.show(LAYERS.ndvi, april);
    await flush();
    const prime = pending.find((item) => widthOf(item.url) === "512");
    expect(prime).toBeDefined();
    prime?.resolve(new Texture());
    await flush();
    const sharp = pending.find((item) => widthOf(item.url) === "2048");
    expect(sharp).toBeDefined();
    sharp?.resolve(new Texture());
    await flush();

    textures.show(LAYERS.snow, may);
    await flush();
    const nextPrime = pending
      .filter((item) => widthOf(item.url) === "512")
      .at(-1);
    expect(nextPrime).toBeDefined();
    expect(nextPrime).not.toBe(prime);
    nextPrime?.reject(new Error("HTTP 404"));
    await flush();
    expect(onError).not.toHaveBeenCalled();
    const nextSharp = pending
      .filter((item) => widthOf(item.url) === "2048")
      .at(-1);
    expect(nextSharp).toBeDefined();
    expect(nextSharp).not.toBe(sharp);
    nextSharp?.reject(new Error("HTTP 404"));
    await flush();
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith("snow:2023-5");
    // Retry of the month that missed must fetch again.
    const inflight = pending.length;
    textures.show(LAYERS.snow, may);
    await flush();
    expect(pending.length).toBeGreaterThan(inflight);
    expect(widthOf(pending.at(-1)?.url ?? "")).toBe("512");
    warn.mockRestore();
    textures.dispose();
  });

  it("loads a preview, not a sharp image, while a time-lapse is playing", async () => {
    const onError = vi.fn();
    const textures = manager(onError);
    textures.holdRefinement(true);
    textures.show(LAYERS.aerosol, april);
    await flush();
    expect(pending).toHaveLength(1);
    expect(widthOf(pending[0]?.url ?? "")).toBe("1024");
    pending[0]?.resolve(new Texture());
    await flush();
    expect(onError).not.toHaveBeenCalled();
    expect(pending.filter((item) => widthOf(item.url) === "2048")).toHaveLength(
      0
    );
    textures.dispose();
  });

  it("reports a real miss when nothing is cached for the current month", async () => {
    const onError = vi.fn();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const textures = manager(onError);
    textures.show(LAYERS.aerosol, april);
    await flush();
    // The curtain uses the small image. A miss there still tries the sharp
    // composite, and only a miss of both raises the retry chip.
    expect(widthOf(pending[0]?.url ?? "")).toBe("512");
    pending[0]?.reject(new Error("HTTP 404"));
    await flush();
    const sharp = pending.find((item) => widthOf(item.url) === "2048");
    expect(sharp).toBeDefined();
    expect(onError).not.toHaveBeenCalled();
    sharp?.reject(new Error("HTTP 404"));
    await flush();
    expect(onError).toHaveBeenCalledTimes(1);
    warn.mockRestore();
    textures.dispose();
  });

  it("warms only two old months at once so close-up tiles can load", async () => {
    const textures = manager();
    const months = Array.from({ length: 8 }, (_, index) => ({
      year: 2019,
      month: index + 1,
    }));
    textures.prefetchPreviews(LAYERS.ndvi, months);
    await flush();
    // Six at once used every connection to NASA, so the draped Greenery
    // tiles never started and the land stayed the star field.
    const started = pending.filter((item) => widthOf(item.url) === "1024");
    expect(started).toHaveLength(2);
    textures.dispose();
  });

  it("warms upcoming frames two at a time and skips a month already loading", async () => {
    const textures = manager();
    const months = Array.from({ length: 6 }, (_, index) => ({
      year: 2018,
      month: index + 1,
    }));
    textures.prefetchPreviews(LAYERS.ndvi, [months[0]!]);
    await flush();
    expect(pending).toHaveLength(1);

    const warmer = createPlayWarmer(textures);
    warmer.warm(LAYERS.ndvi, months);
    await flush();
    const started = pending.filter((item) => widthOf(item.url) === "1024");
    // The January preview is already in flight, so the warm starts with
    // February and March, two at a time.
    expect(started).toHaveLength(3);
    textures.dispose();
  });

  it("keeps a warm download that the next frame still wants", async () => {
    const textures = manager();
    const warmer = createPlayWarmer(textures);
    warmer.warm(LAYERS.ndvi, [
      { year: 2016, month: 1 },
      { year: 2016, month: 2 },
    ]);
    await flush();
    expect(pending).toHaveLength(2);
    const january = pending[0];
    const february = pending[1];
    warmer.warm(LAYERS.ndvi, [
      { year: 2016, month: 2 },
      { year: 2016, month: 3 },
    ]);
    await flush();
    expect(january?.signal?.aborted).toBe(true);
    expect(february?.signal?.aborted).toBe(false);
    january?.reject(new DOMException("aborted", "AbortError"));
    await flush();
    expect(pending).toHaveLength(3);
    expect(february?.signal?.aborted).toBe(false);
    textures.dispose();
  });

  it("reuses a warm download when playback reaches that month", async () => {
    const textures = manager();
    textures.holdRefinement(true);
    const warmer = createPlayWarmer(textures);
    warmer.warm(LAYERS.ndvi, [{ year: 2016, month: 2 }]);
    await flush();
    expect(pending).toHaveLength(1);
    textures.show(LAYERS.ndvi, { year: 2016, month: 2 });
    await flush();
    expect(pending).toHaveLength(1);
    pending[0]?.resolve(new Texture());
    await flush();
    expect(pending.filter((item) => widthOf(item.url) === "2048")).toHaveLength(
      0
    );
    textures.dispose();
  });

  it("stops warming when prefetch pauses for a close photo", async () => {
    const textures = manager();
    const warmer = createPlayWarmer(textures);
    warmer.warm(LAYERS.ndvi, [
      { year: 2016, month: 1 },
      { year: 2016, month: 2 },
    ]);
    await flush();
    expect(pending).toHaveLength(2);
    textures.pausePrefetch();
    expect(pending[0]?.signal?.aborted).toBe(true);
    expect(pending[1]?.signal?.aborted).toBe(true);
    textures.dispose();
  });

  it("drops a warmed preview that lands after dispose", async () => {
    const textures = manager();
    const warmer = createPlayWarmer(textures);
    warmer.warm(LAYERS.ndvi, [
      { year: 2017, month: 1 },
      { year: 2017, month: 2 },
    ]);
    await flush();
    const first = pending[0];
    expect(first).toBeDefined();
    textures.dispose();
    const texture = new Texture();
    const dispose = vi.spyOn(texture, "dispose");
    first?.resolve(texture);
    await flush();
    expect(dispose).toHaveBeenCalled();
  });
});
