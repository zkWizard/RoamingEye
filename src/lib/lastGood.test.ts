import { beforeEach, describe, expect, it } from "vitest";
import {
  LAST_GOOD_FEEDS,
  LAST_GOOD_INDEX_KEY,
  decodeLastGood,
  lastGoodStatus,
  listLastGood,
  loadJsonWithLastGood,
  memoryLastGoodStore,
  noteLastGood,
  recallLastGood,
  rememberLastGood,
  resetLastGoodForTests,
} from "./lastGood";

function mockStorage(seed?: Record<string, string>): Storage {
  const map = new Map<string, string>(Object.entries(seed ?? {}));
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key) => map.get(key) ?? null,
    key: (index) => [...map.keys()][index] ?? null,
    removeItem: (key) => {
      map.delete(key);
    },
    setItem: (key, value) => {
      map.set(key, value);
    },
  };
}

beforeEach(() => {
  resetLastGoodForTests();
});

describe("decodeLastGood", () => {
  it("round-trips a stored payload and rejects a broken one", () => {
    const raw = JSON.stringify({ savedAt: 50, data: { n: 1 } });
    expect(decodeLastGood<{ n: number }>(raw)).toEqual({
      savedAt: 50,
      data: { n: 1 },
    });
    expect(decodeLastGood("not json")).toBeNull();
    expect(decodeLastGood(JSON.stringify({ data: 1 }))).toBeNull();
    expect(
      decodeLastGood(JSON.stringify({ savedAt: "50", data: 1 }))
    ).toBeNull();
    expect(decodeLastGood(null)).toBeNull();
  });
});

describe("lastGoodStatus", () => {
  it("keeps the timestamp in the index the delayed-data UI can read", () => {
    const bin = mockStorage();
    noteLastGood(LAST_GOOD_FEEDS.earthquakes, 1_700, false, bin);
    expect(lastGoodStatus(LAST_GOOD_FEEDS.earthquakes)).toEqual({
      feed: LAST_GOOD_FEEDS.earthquakes,
      savedAt: 1_700,
      delayed: false,
    });
    const stored = JSON.parse(bin.getItem(LAST_GOOD_INDEX_KEY) ?? "{}") as {
      "usgs-earthquakes": { savedAt: number; delayed: boolean };
    };
    expect(stored["usgs-earthquakes"]).toEqual({
      savedAt: 1_700,
      delayed: false,
    });

    resetLastGoodForTests();
    expect(lastGoodStatus(LAST_GOOD_FEEDS.earthquakes, bin)?.delayed).toBe(
      false
    );
    noteLastGood(LAST_GOOD_FEEDS.radar, 1_800, true, bin);
    expect(listLastGood(bin).map((row) => row.feed)).toEqual([
      LAST_GOOD_FEEDS.radar,
      LAST_GOOD_FEEDS.earthquakes,
    ]);
  });
});

describe("loadJsonWithLastGood", () => {
  it("stores the first good URL and does not call the rest", async () => {
    const store = memoryLastGoodStore();
    const calls: string[] = [];
    const hit = await loadJsonWithLastGood({
      feed: LAST_GOOD_FEEDS.earthquakes,
      urls: ["https://primary.example/a", "https://fallback.example/b"],
      fetchJson: async (url) => {
        calls.push(url);
        return { features: [1] };
      },
      accept: (body) =>
        body && typeof body === "object" && "features" in body ? body : null,
      store,
      now: () => 10,
    });
    expect(hit).toMatchObject({
      delayed: false,
      savedAt: 10,
      source: "https://primary.example/a",
    });
    expect(calls).toEqual(["https://primary.example/a"]);
    expect(lastGoodStatus(LAST_GOOD_FEEDS.earthquakes)).toMatchObject({
      savedAt: 10,
      delayed: false,
    });
    const raw = await store.read(LAST_GOOD_FEEDS.earthquakes);
    expect(decodeLastGood(raw)?.savedAt).toBe(10);
  });

  it("uses the next URL when the first one fails", async () => {
    const hit = await loadJsonWithLastGood({
      feed: LAST_GOOD_FEEDS.perimeters,
      urls: ["https://current.example", "https://ytd.example"],
      fetchJson: async (url) => {
        if (url.includes("current")) throw new Error("down");
        return { ok: true };
      },
      accept: (body) => body,
      store: memoryLastGoodStore(),
      now: () => 20,
    });
    expect(hit.delayed).toBe(false);
    expect(hit.source).toBe("https://ytd.example");
    expect(hit.data).toEqual({ ok: true });
  });

  it("skips a payload the accept function rejects", async () => {
    const hit = await loadJsonWithLastGood({
      feed: LAST_GOOD_FEEDS.radar,
      urls: ["https://bad.example", "https://good.example"],
      fetchJson: async (url) => (url.includes("bad") ? { nope: 1 } : { ok: 1 }),
      accept: (body) =>
        body && typeof body === "object" && "ok" in body ? body : null,
      store: memoryLastGoodStore(),
      now: () => 30,
    });
    expect(hit.source).toBe("https://good.example");
  });

  it("returns the stored copy when every URL fails, and keeps its timestamp", async () => {
    const store = memoryLastGoodStore();
    await rememberLastGood(
      LAST_GOOD_FEEDS.fires,
      { n: 4 },
      {
        store,
        now: () => 40,
      }
    );
    const hit = await loadJsonWithLastGood({
      feed: LAST_GOOD_FEEDS.fires,
      urls: ["https://a.example", "https://b.example"],
      fetchJson: async () => {
        throw new Error("offline");
      },
      accept: (body) => body,
      store,
      now: () => 99,
    });
    expect(hit).toMatchObject({
      data: { n: 4 },
      savedAt: 40,
      delayed: true,
      source: "cache",
    });
    expect(lastGoodStatus(LAST_GOOD_FEEDS.fires)).toMatchObject({
      savedAt: 40,
      delayed: true,
    });
  });

  it("returns a stored copy before a weaker fallback when asked", async () => {
    const store = memoryLastGoodStore();
    await store.write(
      "nominatim:lisbon",
      JSON.stringify({ savedAt: 5, data: [{ name: "Lisbon" }] })
    );
    const calls: string[] = [];
    const hit = await loadJsonWithLastGood({
      feed: LAST_GOOD_FEEDS.geocode,
      cacheKey: "nominatim:lisbon",
      urls: ["https://nominatim.example", "https://photon.example"],
      cacheAfter: 1,
      fetchJson: async (url) => {
        calls.push(url);
        if (url.includes("nominatim")) throw new Error("down");
        return [{ name: "Photon" }];
      },
      accept: (body) => (Array.isArray(body) ? body : null),
      store,
      now: () => 6,
    });
    expect(calls).toEqual(["https://nominatim.example"]);
    expect(hit.delayed).toBe(true);
    expect(hit.data).toEqual([{ name: "Lisbon" }]);
  });

  it("does not treat an abort as a failed feed", async () => {
    const store = memoryLastGoodStore();
    await rememberLastGood("nominatim", [{ name: "old" }], {
      store,
      now: () => 1,
    });
    await expect(
      loadJsonWithLastGood({
        feed: LAST_GOOD_FEEDS.geocode,
        urls: ["https://nominatim.example", "https://photon.example"],
        fetchJson: async () => {
          throw new DOMException("Aborted", "AbortError");
        },
        accept: (body) => body,
        store,
      })
    ).rejects.toThrow(/Aborted/);
    expect(lastGoodStatus(LAST_GOOD_FEEDS.geocode)?.delayed).toBe(false);
  });

  it("throws when nothing is stored and every URL fails", async () => {
    await expect(
      loadJsonWithLastGood({
        feed: LAST_GOOD_FEEDS.cyclones,
        urls: ["https://snapshot.example"],
        fetchJson: async () => {
          throw new Error("missing");
        },
        accept: (body) => body,
        store: memoryLastGoodStore(),
      })
    ).rejects.toThrow(/missing/);
  });

  it("still returns live data when the store write fails", async () => {
    const store: ReturnType<typeof memoryLastGoodStore> = {
      read: async () => null,
      write: async () => {
        throw new Error("quota");
      },
    };
    const hit = await loadJsonWithLastGood({
      feed: LAST_GOOD_FEEDS.radar,
      urls: ["https://live.example"],
      fetchJson: async () => ({ frames: 1 }),
      accept: (body) => body,
      store,
      now: () => 7,
    });
    expect(hit.delayed).toBe(false);
    expect(hit.data).toEqual({ frames: 1 });
  });
});

describe("recallLastGood", () => {
  it("marks the feed delayed and returns the stored value", async () => {
    const store = memoryLastGoodStore();
    await rememberLastGood(
      LAST_GOOD_FEEDS.trueColor,
      { iso: "2026-12-01" },
      {
        store,
        now: () => 80,
      }
    );
    const recalled = await recallLastGood<{ iso: string }>(
      LAST_GOOD_FEEDS.trueColor,
      { store }
    );
    expect(recalled).toEqual({ savedAt: 80, data: { iso: "2026-12-01" } });
    expect(lastGoodStatus(LAST_GOOD_FEEDS.trueColor)?.delayed).toBe(true);
  });
});
