import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildCountryAtlas,
  loadCountryAtlas,
  resetCountryAtlas,
} from "./atlas";
import { findCountry } from "./lookup";

const geojson = JSON.parse(
  readFileSync(resolve(process.cwd(), "public/data/countries.geojson"), "utf8")
) as unknown;

describe("country atlas from globe data", () => {
  const atlas = buildCountryAtlas(geojson);

  it("frames Japan across its main islands", () => {
    const japan = findCountry("Japan");
    expect(japan).not.toBeNull();
    const fix = atlas.fixFor(japan!);
    expect(fix).not.toBeNull();
    expect(fix!.boundingBox[0]).toBeLessThan(33);
    expect(fix!.boundingBox[1]).toBeGreaterThan(44);
    expect(fix!.lon).toBeGreaterThan(129);
    expect(fix!.lon).toBeLessThan(146);
  });

  it("frames Indonesia as a whole island chain", () => {
    const indonesia = findCountry("Indonesia");
    const fix = atlas.fixFor(indonesia!);
    expect(fix).not.toBeNull();
    const span = fix!.boundingBox[3] - fix!.boundingBox[2];
    expect(span).toBeGreaterThan(30);
  });

  it("keeps the United States on the mainland", () => {
    const unitedStates = findCountry("United States");
    const fix = atlas.fixFor(unitedStates!);
    expect(fix).not.toBeNull();
    expect(fix!.boundingBox[1]).toBeLessThan(52);
    expect(fix!.lon).toBeGreaterThan(-130);
    expect(fix!.lon).toBeLessThan(-60);
  });

  it("keeps France on the mainland, not French Guiana", () => {
    const france = findCountry("France");
    const fix = atlas.fixFor(france!);
    expect(fix).not.toBeNull();
    expect(fix!.lon).toBeGreaterThan(-6);
    expect(fix!.lon).toBeLessThan(10);
    expect(fix!.lat).toBeGreaterThan(41);
  });
});

describe("country atlas loading", () => {
  afterEach(() => {
    resetCountryAtlas();
    vi.unstubAllGlobals();
  });

  it("tries again after a failed load", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce({
        ok: true,
        json: async () => geojson,
      });
    vi.stubGlobal("fetch", fetchMock);
    await expect(loadCountryAtlas("/")).rejects.toThrow("offline");
    const atlas = await loadCountryAtlas("/");
    expect(atlas.fixFor(findCountry("Japan")!)).not.toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
