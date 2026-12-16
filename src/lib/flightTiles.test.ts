import { describe, expect, it } from "vitest";
import {
  esriTileUrl,
  flightTilePlan,
  flightTileUrls,
  imageryZoom,
  slippyTileAt,
} from "./flightTiles";

describe("imageryZoom", () => {
  it("asks for a finer zoom as the ground gets closer", () => {
    const orbit = imageryZoom(8000, 48);
    const city = imageryZoom(30, 48);
    expect(city).toBeGreaterThan(orbit);
    expect(city).toBeLessThanOrEqual(18);
    expect(orbit).toBeGreaterThanOrEqual(2);
  });

  it("stays finite for a bad pixel size", () => {
    expect(imageryZoom(0, 10)).toBe(2);
    expect(imageryZoom(Number.NaN, 10)).toBe(2);
  });
});

describe("flightTilePlan", () => {
  it("covers Paris with a short Esri list and wraps the date line", () => {
    const paris = flightTilePlan(48.86, 2.35, 40);
    expect(paris.length).toBeGreaterThan(4);
    expect(paris.length).toBeLessThanOrEqual(18);
    const urls = flightTileUrls(48.86, 2.35, 40);
    expect(urls[0]).toMatch(
      /^https:\/\/server\.arcgisonline\.com\/ArcGIS\/rest\/services\/World_Imagery\/MapServer\/tile\/\d+\/\d+\/\d+$/
    );
    const edge = slippyTileAt(0, 179.9, 3);
    expect(edge.x).toBeGreaterThanOrEqual(0);
    expect(edge.x).toBeLessThan(8);
    expect(esriTileUrl(edge)).toContain(`/${edge.z}/${edge.y}/${edge.x}`);
  });

  it("includes a coarser zoom than the one the landing draws", () => {
    const tiles = flightTilePlan(35.68, 139.69, 25);
    const zooms = new Set(tiles.map((tile) => tile.z));
    expect(zooms.size).toBeGreaterThan(1);
  });
});
