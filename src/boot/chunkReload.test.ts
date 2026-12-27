import vm from "node:vm";
import { describe, expect, it } from "vitest";
import {
  CHUNK_RELOAD_KEY,
  chunkReloadSource,
  decideChunkReload,
  type ChunkReloadStorage,
} from "./chunkReload";

function memoryStorage(initial?: Record<string, string>): ChunkReloadStorage & {
  snapshot(): Record<string, string>;
} {
  const data = new Map(Object.entries(initial ?? {}));
  return {
    getItem(key) {
      return data.has(key) ? (data.get(key) ?? null) : null;
    },
    setItem(key, value) {
      data.set(key, value);
    },
    snapshot() {
      return Object.fromEntries(data);
    },
  };
}

describe("decideChunkReload", () => {
  it("reloads once per session and then lets the error surface", () => {
    const storage = memoryStorage();
    expect(decideChunkReload(storage)).toBe("reload");
    expect(storage.snapshot()).toEqual({ [CHUNK_RELOAD_KEY]: "1" });
    expect(decideChunkReload(storage)).toBe("surface");
    expect(storage.snapshot()).toEqual({ [CHUNK_RELOAD_KEY]: "1" });
  });

  it("does not reload when the guard is already set", () => {
    const storage = memoryStorage({ [CHUNK_RELOAD_KEY]: "1" });
    expect(decideChunkReload(storage)).toBe("surface");
    expect(storage.snapshot()).toEqual({ [CHUNK_RELOAD_KEY]: "1" });
  });

  it("surfaces the error when sessionStorage throws, so it cannot loop", () => {
    const broken: ChunkReloadStorage = {
      getItem() {
        throw new Error("denied");
      },
      setItem() {
        throw new Error("denied");
      },
    };
    expect(decideChunkReload(broken)).toBe("surface");

    const failsOnWrite: ChunkReloadStorage = {
      getItem() {
        return null;
      },
      setItem() {
        throw new Error("quota");
      },
    };
    expect(decideChunkReload(failsOnWrite)).toBe("surface");
  });
});

describe("chunk reload script", () => {
  const hash = "#lat=40.758&lon=-73.9855&alt=1800&layer=ndvi";

  function install(storage: ChunkReloadStorage, online = true, ready = false) {
    const reloads: string[] = [];
    const location = {
      hash,
      href: `https://roamingeye.org/${hash}`,
      reload() {
        reloads.push(location.hash);
      },
    };
    let handler: ((event: { preventDefault(): void }) => void) | undefined;
    vm.runInNewContext(chunkReloadSource(), {
      window: {
        __APP_READY__: ready,
        addEventListener(type: string, fn: typeof handler) {
          expect(type).toBe("vite:preloadError");
          handler = fn;
        },
        location,
      },
      navigator: { onLine: online },
      sessionStorage: storage,
    });
    if (!handler)
      throw new Error("vite:preloadError listener was not registered");
    return {
      reloads,
      location,
      dispatch() {
        let prevented = false;
        handler?.({
          preventDefault() {
            prevented = true;
          },
        });
        return prevented;
      },
    };
  }

  it("reloads once, keeps the URL hash, and then lets the error surface", () => {
    const storage = memoryStorage();
    const page = install(storage);

    expect(page.dispatch()).toBe(true);
    expect(page.reloads).toEqual([hash]);
    expect(page.location.hash).toBe(hash);
    expect(storage.getItem(CHUNK_RELOAD_KEY)).toBe("1");

    expect(page.dispatch()).toBe(false);
    expect(page.reloads).toEqual([hash]);
    expect(page.location.hash).toBe(hash);
  });

  it("does not reload a failed chunk after the globe is ready", () => {
    const storage = memoryStorage();
    const page = install(storage, true, true);
    expect(page.dispatch()).toBe(false);
    expect(page.reloads).toEqual([]);
    expect(storage.getItem(CHUNK_RELOAD_KEY)).toBeNull();
  });

  it("does not reload while the browser is offline", () => {
    const storage = memoryStorage();
    const page = install(storage, false);
    expect(page.dispatch()).toBe(false);
    expect(page.reloads).toEqual([]);
    expect(storage.getItem(CHUNK_RELOAD_KEY)).toBeNull();
  });

  it("does not reload when storage is unavailable", () => {
    const page = install({
      getItem() {
        throw new Error("denied");
      },
      setItem() {
        throw new Error("denied");
      },
    });
    expect(page.dispatch()).toBe(false);
    expect(page.reloads).toEqual([]);
    expect(page.location.hash).toBe(hash);
  });

  it("listens for vite:preloadError and names the session guard", () => {
    const source = chunkReloadSource();
    expect(source).toContain('window.addEventListener("vite:preloadError"');
    expect(source).toContain(JSON.stringify(CHUNK_RELOAD_KEY));
    expect(source).toContain("window.location.reload()");
    expect(source).toContain("navigator.onLine === false");
    expect(source).toContain("window.__APP_READY__ === true");
  });
});
