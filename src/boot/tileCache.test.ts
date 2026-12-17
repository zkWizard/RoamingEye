import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  TILE_CACHE_HOSTS,
  TILE_CACHE_MAX_BYTES,
  TILE_CACHE_MAX_COUNT,
  isCachedTileUrl,
  tileCacheDropCount,
} from "./tileCache";

describe("isCachedTileUrl", () => {
  it("keeps imagery, elevation, and GIBS pictures", () => {
    expect(
      isCachedTileUrl(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/4/5/6"
      )
    ).toBe(true);
    expect(
      isCachedTileUrl(
        "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/2/1/1.png"
      )
    ).toBe(true);
    expect(
      isCachedTileUrl(
        "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS/default/2024-06-01/GoogleMapsCompatible_Level8/3/2/1.jpg"
      )
    ).toBe(true);
  });

  it("ignores the page, the scripts, and a search", () => {
    expect(isCachedTileUrl("https://roamingeye.org/")).toBe(false);
    expect(
      isCachedTileUrl("https://roamingeye.org/assets/index-abc123.js")
    ).toBe(false);
    expect(isCachedTileUrl("https://roamingeye.org/sw.js")).toBe(false);
    expect(
      isCachedTileUrl("https://nominatim.openstreetmap.org/search?q=Paris")
    ).toBe(false);
    expect(isCachedTileUrl("not a url")).toBe(false);
  });

  it("drops the oldest tiles once the count or the byte cap is passed", () => {
    const small = Array.from({ length: TILE_CACHE_MAX_COUNT + 3 }, () => ({
      bytes: 100,
    }));
    expect(tileCacheDropCount(small)).toBe(3);
    const heavy = [
      { bytes: 30 * 1024 * 1024 },
      { bytes: 30 * 1024 * 1024 },
      { bytes: 30 * 1024 * 1024 },
    ];
    expect(tileCacheDropCount(heavy)).toBe(2);
    expect(
      heavy
        .slice(tileCacheDropCount(heavy))
        .reduce((sum, e) => sum + e.bytes, 0)
    ).toBeLessThanOrEqual(TILE_CACHE_MAX_BYTES);
    expect(tileCacheDropCount([{ bytes: 1000 }])).toBe(0);
  });

  it("names the same hosts and caps as the service worker", () => {
    const worker = readFileSync("public/sw.js", "utf8");
    for (const host of TILE_CACHE_HOSTS) {
      expect(worker).toContain(host);
    }
    expect(worker).toContain(String(TILE_CACHE_MAX_COUNT));
    expect(worker).toContain("50 * 1024 * 1024");
    expect(worker).toContain("navigate");
    expect(worker).toContain("response.ok");
  });
});
