/**
 * Last-good copies of the live feeds.
 *
 * A successful response is stored with the time it was saved. When every
 * live URL for that feed fails, callers receive the stored copy and the
 * feed is marked delayed. The delayed-data UI reads that through
 * {@link lastGoodStatus} or {@link listLastGood}. It can also listen for
 * the `roamingeye:last-good` window event, or read the same JSON from
 * localStorage under {@link LAST_GOOD_INDEX_KEY}.
 *
 * Feed ids are {@link LAST_GOOD_FEEDS}. Do not rename them: the other UI
 * matches these strings.
 *
 * Small payloads stay in localStorage. Larger ones (the quake feed, fire
 * outlines, low-zoom tiles) go to IndexedDB database `roamingeye-last-good`.
 * If both refuse the write, the copy stays in memory for this visit.
 * Payloads must be JSON-serializable plain data.
 *
 * `savedAt` is epoch milliseconds of the stored copy, not the current clock.
 * `delayed` is true when the copy now in use is on screen because the live
 * sources failed (or, for RainViewer, because the feed itself was stale).
 */

import { isAbortError } from "./net";

export const LAST_GOOD_FEEDS = {
  earthquakes: "usgs-earthquakes",
  trueColor: "gibs-true-color",
  fires: "gibs-fires",
  perimeters: "wfigs-perimeters",
  cyclones: "nhc-cyclones",
  openMeteo: "open-meteo",
  radar: "rainviewer",
  satellites: "celestrak",
  geocode: "nominatim",
  basemap: "terrain-basemap",
} as const;

export type LastGoodFeedId =
  (typeof LAST_GOOD_FEEDS)[keyof typeof LAST_GOOD_FEEDS];

/** localStorage key for the timestamp index. Payloads use a different key. */
export const LAST_GOOD_INDEX_KEY = "roamingeye:last-good";

/** Window event. `detail` is a {@link LastGoodNotice}. */
export const LAST_GOOD_EVENT = "roamingeye:last-good";

const PAYLOAD_PREFIX = "roamingeye:last-good:v1:";
/** Stay under typical localStorage quotas. Larger bodies use IndexedDB. */
const LOCAL_LIMIT = 80_000;
const DB_NAME = "roamingeye-last-good";
const DB_STORE = "entries";

export interface LastGoodNotice {
  feed: string;
  /** Epoch milliseconds when this copy was saved. */
  savedAt: number;
  /** True when this copy is shown because the live sources failed. */
  delayed: boolean;
}

export interface LastGoodHit<T> {
  data: T;
  savedAt: number;
  delayed: boolean;
  /** URL that produced the data, or `cache`. */
  source: string;
}

export interface LastGoodRecord<T> {
  savedAt: number;
  data: T;
}

/** Async key-value store. Tests pass {@link memoryLastGoodStore}. */
export interface LastGoodStore {
  read(key: string): Promise<string | null>;
  write(key: string, value: string): Promise<void>;
}

export interface LoadJsonOptions<T> {
  feed: string;
  urls: readonly string[];
  fetchJson: (url: string) => Promise<unknown>;
  /** Return the value to keep, or null to try the next URL. */
  accept: (body: unknown) => T | null;
  store?: LastGoodStore;
  now?: () => number;
  /** Payload key. Defaults to `feed`. Use a suffix for one query or one tile. */
  cacheKey?: string;
  /**
   * After this many URLs fail, return a stored copy before trying the rest.
   * The default tries every URL, then the stored copy.
   */
  cacheAfter?: number;
}

const memoryIndex = new Map<string, { savedAt: number; delayed: boolean }>();
let sharedStore: LastGoodStore | null = null;
let databasePromise: Promise<IDBDatabase | null> | null = null;

/** Drop the in-memory index and the shared store. Unit tests only. */
export function resetLastGoodForTests(): void {
  memoryIndex.clear();
  sharedStore = null;
}

export function memoryLastGoodStore(): LastGoodStore {
  const map = new Map<string, string>();
  return {
    async read(key) {
      return map.get(key) ?? null;
    },
    async write(key, value) {
      map.set(key, value);
    },
  };
}

export function decodeLastGood<T>(
  raw: string | null
): LastGoodRecord<T> | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { savedAt?: unknown; data?: unknown };
    if (
      typeof parsed?.savedAt !== "number" ||
      !Number.isFinite(parsed.savedAt)
    ) {
      return null;
    }
    if (!parsed || typeof parsed !== "object" || !("data" in parsed))
      return null;
    return { savedAt: parsed.savedAt, data: parsed.data as T };
  } catch {
    return null;
  }
}

export function noteLastGood(
  feed: string,
  savedAt: number,
  delayed: boolean,
  bin?: Storage | null
): void {
  const notice: LastGoodNotice = { feed, savedAt, delayed };
  memoryIndex.set(feed, { savedAt, delayed });
  const target = bin === undefined ? browserStorage() : bin;
  if (target) {
    try {
      const index = readIndex(target);
      index[feed] = { savedAt, delayed };
      target.setItem(LAST_GOOD_INDEX_KEY, JSON.stringify(index));
    } catch {
      // Private mode still has the in-memory notice for this visit.
    }
  }
  publish(notice);
}

/** Latest notice for one feed, or null when this browser has never stored it. */
export function lastGoodStatus(
  feed: string,
  bin?: Storage | null
): LastGoodNotice | null {
  const live = memoryIndex.get(feed);
  if (live) return { feed, savedAt: live.savedAt, delayed: live.delayed };
  const target = bin === undefined ? browserStorage() : bin;
  if (!target) return null;
  const entry = readIndex(target)[feed];
  if (!entry) return null;
  memoryIndex.set(feed, entry);
  return { feed, savedAt: entry.savedAt, delayed: entry.delayed };
}

/** Every feed this browser has a timestamp for, sorted by feed id. */
export function listLastGood(bin?: Storage | null): LastGoodNotice[] {
  const merged = new Map<string, { savedAt: number; delayed: boolean }>();
  const target = bin === undefined ? browserStorage() : bin;
  if (target) {
    for (const [feed, entry] of Object.entries(readIndex(target))) {
      merged.set(feed, entry);
    }
  }
  for (const [feed, entry] of memoryIndex) merged.set(feed, entry);
  return [...merged.entries()]
    .map(([feed, entry]) => ({
      feed,
      savedAt: entry.savedAt,
      delayed: entry.delayed,
    }))
    .sort((a, b) => (a.feed < b.feed ? -1 : a.feed > b.feed ? 1 : 0));
}

export async function rememberLastGood<T>(
  feed: string,
  data: T,
  options?: {
    store?: LastGoodStore;
    now?: () => number;
    cacheKey?: string;
  }
): Promise<number> {
  const store = options?.store ?? defaultStore();
  const savedAt = options?.now?.() ?? Date.now();
  const key = options?.cacheKey ?? feed;
  try {
    await store.write(key, JSON.stringify({ savedAt, data }));
  } catch {
    // The visit still has the live value. The next success can try again.
  }
  noteLastGood(feed, savedAt, false);
  return savedAt;
}

export async function recallLastGood<T>(
  feed: string,
  options?: { store?: LastGoodStore; cacheKey?: string }
): Promise<LastGoodRecord<T> | null> {
  const store = options?.store ?? defaultStore();
  const key = options?.cacheKey ?? feed;
  const raw = await store.read(key).catch(() => null);
  const decoded = decodeLastGood<T>(raw);
  if (!decoded) return null;
  noteLastGood(feed, decoded.savedAt, true);
  return decoded;
}

/**
 * Try `urls` in order. The first body `accept` keeps is stored and returned
 * with `delayed: false`. An abort stops the chain. When every tried URL
 * fails, the stored copy is returned with `delayed: true`.
 */
export async function loadJsonWithLastGood<T>(
  options: LoadJsonOptions<T>
): Promise<LastGoodHit<T>> {
  const store = options.store ?? defaultStore();
  const now = options.now ?? (() => Date.now());
  const key = options.cacheKey ?? options.feed;
  const cacheAfter = options.cacheAfter ?? options.urls.length;
  let lastError: unknown = new Error(`No live source for ${options.feed}`);

  const fromCache = async (): Promise<LastGoodHit<T> | null> => {
    const raw = await store.read(key).catch(() => null);
    const decoded = decodeLastGood<T>(raw);
    if (!decoded) return null;
    noteLastGood(options.feed, decoded.savedAt, true);
    return {
      data: decoded.data,
      savedAt: decoded.savedAt,
      delayed: true,
      source: "cache",
    };
  };

  for (let index = 0; index < options.urls.length; index += 1) {
    if (index === cacheAfter) {
      const early = await fromCache();
      if (early) return early;
    }
    const url = options.urls[index] ?? "";
    try {
      const body = await options.fetchJson(url);
      const data = options.accept(body);
      if (data === null) {
        lastError = new Error(`Rejected payload from ${url}`);
        continue;
      }
      const savedAt = now();
      try {
        await store.write(key, JSON.stringify({ savedAt, data }));
      } catch {
        // A full disk still leaves this visit with the live payload.
      }
      noteLastGood(options.feed, savedAt, false);
      return { data, savedAt, delayed: false, source: url };
    } catch (err) {
      if (isAbortError(err)) throw err;
      lastError = err;
    }
  }

  const fallback = await fromCache();
  if (fallback) return fallback;
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

function defaultStore(): LastGoodStore {
  sharedStore ??= createBrowserStore();
  return sharedStore;
}

/** Browser store (localStorage, IndexedDB, then memory). Tests inject their own. */
export function sharedLastGoodStore(): LastGoodStore {
  return defaultStore();
}

function createBrowserStore(): LastGoodStore {
  const memory = new Map<string, string>();
  return {
    async read(key) {
      if (memory.has(key)) return memory.get(key) ?? null;
      const local = readLocal(payloadKey(key));
      if (local !== null) {
        memory.set(key, local);
        return local;
      }
      const stored = await readIdb(key);
      if (stored !== null) memory.set(key, stored);
      return stored;
    },
    async write(key, value) {
      memory.set(key, value);
      const localKey = payloadKey(key);
      if (value.length <= LOCAL_LIMIT && writeLocal(localKey, value)) return;
      if (value.length > LOCAL_LIMIT) removeLocal(localKey);
      try {
        await writeIdb(key, value);
      } catch {
        // The memory copy still serves this visit.
      }
    },
  };
}

function payloadKey(key: string): string {
  return `${PAYLOAD_PREFIX}${key}`;
}

function browserStorage(): Storage | null {
  try {
    if (typeof localStorage === "undefined") return null;
    return localStorage;
  } catch {
    return null;
  }
}

function readLocal(key: string): string | null {
  const bin = browserStorage();
  if (!bin) return null;
  try {
    return bin.getItem(key);
  } catch {
    return null;
  }
}

function writeLocal(key: string, value: string): boolean {
  const bin = browserStorage();
  if (!bin) return false;
  try {
    bin.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function removeLocal(key: string): void {
  const bin = browserStorage();
  if (!bin) return;
  try {
    bin.removeItem(key);
  } catch {
    // A leftover small copy loses to IndexedDB on the next read only if we
    // failed to remove it. The next successful small write replaces it.
  }
}

function readIndex(
  bin: Storage
): Record<string, { savedAt: number; delayed: boolean }> {
  try {
    const raw = bin.getItem(LAST_GOOD_INDEX_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    const out: Record<string, { savedAt: number; delayed: boolean }> = {};
    for (const [feed, value] of Object.entries(parsed)) {
      if (!value || typeof value !== "object") continue;
      const row = value as { savedAt?: unknown; delayed?: unknown };
      if (typeof row.savedAt !== "number" || !Number.isFinite(row.savedAt)) {
        continue;
      }
      out[feed] = { savedAt: row.savedAt, delayed: row.delayed === true };
    }
    return out;
  } catch {
    return {};
  }
}

function publish(notice: LastGoodNotice): void {
  if (typeof window === "undefined" || typeof CustomEvent === "undefined") {
    return;
  }
  window.dispatchEvent(new CustomEvent(LAST_GOOD_EVENT, { detail: notice }));
}

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(DB_NAME, 1);
    } catch {
      resolve(null);
      return;
    }
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(DB_STORE))
        db.createObjectStore(DB_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
  });
}

function database(): Promise<IDBDatabase | null> {
  databasePromise ??= openDatabase();
  return databasePromise;
}

async function readIdb(key: string): Promise<string | null> {
  const db = await database();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(DB_STORE, "readonly");
      const get = tx.objectStore(DB_STORE).get(key);
      get.onsuccess = () => {
        resolve(typeof get.result === "string" ? get.result : null);
      };
      get.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeIdb(key: string, value: string): Promise<void> {
  const db = await database();
  if (!db) return;
  await new Promise<void>((resolve, reject) => {
    try {
      const tx = db.transaction(DB_STORE, "readwrite");
      tx.objectStore(DB_STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("cache write failed"));
      tx.onabort = () => reject(tx.error ?? new Error("cache write aborted"));
    } catch (err) {
      reject(err);
    }
  });
}
