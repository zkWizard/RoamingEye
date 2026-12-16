import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TILE_CACHE_HOSTS, isCachedTileUrl } from "./tileCache";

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
      isCachedTileUrl("https://nominatim.openstreetmap.org/search?q=Paris")
    ).toBe(false);
    expect(isCachedTileUrl("not a url")).toBe(false);
  });

  it("names the same hosts as the service worker", () => {
    const worker = readFileSync("public/sw.js", "utf8");
    for (const host of TILE_CACHE_HOSTS) {
      expect(worker).toContain(host);
    }
  });
});
