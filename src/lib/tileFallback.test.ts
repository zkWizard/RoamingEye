import { beforeEach, describe, expect, it } from "vitest";
import {
  LAST_GOOD_FEEDS,
  lastGoodStatus,
  resetLastGoodForTests,
} from "./lastGood";
import { memoryLastGoodStore } from "./lastGood";
import {
  fallbackTileUrl,
  fetchTileWithFallback,
  resetTileFallbackForTests,
  tileCacheZoom,
} from "./tileFallback";

const ESRI =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/0/0/0";
const TERRARIUM =
  "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/2/1/3.png";
const GIBS =
  "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/layer/default/GoogleMapsCompatible_Level8/1/2/3.png";

function hostIs(url: string, host: string): boolean {
  try {
    return new URL(url).hostname === host;
  } catch {
    return false;
  }
}

beforeEach(() => {
  resetLastGoodForTests();
  resetTileFallbackForTests();
});

describe("fallbackTileUrl", () => {
  it("points each basemap host at its free second endpoint", () => {
    expect(fallbackTileUrl(ESRI)).toBe(
      "https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/0/0/0"
    );
    expect(fallbackTileUrl(TERRARIUM)).toBe(
      "https://elevation-tiles-prod.s3.amazonaws.com/terrarium/2/1/3.png"
    );
    expect(fallbackTileUrl(GIBS)).toContain("gibs-a.earthdata.nasa.gov");
    expect(fallbackTileUrl("https://example.test/tile/0/0/0")).toBeNull();
  });

  it("reads zoom only for Esri and Terrarium tiles", () => {
    expect(tileCacheZoom(ESRI)).toBe(0);
    expect(tileCacheZoom(TERRARIUM)).toBe(2);
    expect(tileCacheZoom(GIBS)).toBeNull();
    expect(
      tileCacheZoom(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/5/1/2"
      )
    ).toBe(5);
  });
});

describe("fetchTileWithFallback", () => {
  it("uses the second host when the first fails, and stores a coarse tile", async () => {
    const store = memoryLastGoodStore();
    const calls: string[] = [];
    const fetchImpl: typeof fetch = async (input) => {
      const url = String(input);
      calls.push(url);
      if (hostIs(url, "server.arcgisonline.com")) {
        return new Response("no", { status: 503 });
      }
      return new Response(Uint8Array.from([1, 2, 3, 4]), {
        status: 200,
        headers: { "content-type": "image/jpeg" },
      });
    };
    const response = await fetchTileWithFallback(
      ESRI,
      {},
      { fetchImpl, store, now: () => 100 }
    );
    expect(calls).toHaveLength(2);
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(
      Uint8Array.from([1, 2, 3, 4])
    );
    expect(lastGoodStatus(LAST_GOOD_FEEDS.basemap)).toMatchObject({
      savedAt: 100,
      delayed: false,
    });

    const blocked: typeof fetch = async () => {
      throw new Error("offline");
    };
    const again = await fetchTileWithFallback(
      ESRI,
      {},
      { fetchImpl: blocked, store, now: () => 500 }
    );
    expect(again.ok).toBe(true);
    expect(new Uint8Array(await again.arrayBuffer())).toEqual(
      Uint8Array.from([1, 2, 3, 4])
    );
    expect(lastGoodStatus(LAST_GOOD_FEEDS.basemap)?.delayed).toBe(true);
    expect(lastGoodStatus(LAST_GOOD_FEEDS.basemap)?.savedAt).toBe(100);
  });

  it("does not store a tile finer than zoom 2", async () => {
    const store = memoryLastGoodStore();
    const fine =
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/5/1/2";
    const fetchImpl: typeof fetch = async () =>
      new Response(Uint8Array.from([9]), {
        status: 200,
        headers: { "content-type": "image/jpeg" },
      });
    await fetchTileWithFallback(fine, {}, { fetchImpl, store, now: () => 1 });
    const blocked: typeof fetch = async () =>
      new Response("no", { status: 503 });
    const again = await fetchTileWithFallback(
      fine,
      {},
      { fetchImpl: blocked, store, now: () => 2 }
    );
    expect(again.status).toBe(503);
  });

  it("does not ask the second host for a missing GIBS tile", async () => {
    const calls: string[] = [];
    const fetchImpl: typeof fetch = async (input) => {
      calls.push(String(input));
      return new Response("missing", { status: 404 });
    };
    const response = await fetchTileWithFallback(
      GIBS,
      {},
      { fetchImpl, store: memoryLastGoodStore(), now: () => 1 }
    );
    expect(response.status).toBe(404);
    expect(calls).toEqual([GIBS]);
  });
});
