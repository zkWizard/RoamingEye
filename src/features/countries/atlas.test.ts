import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { buildCountryAtlas } from "./atlas";
import { findCountry } from "./lookup";

const geojson = JSON.parse(
  readFileSync(resolve(process.cwd(), "public/data/countries.geojson"), "utf8")
) as unknown;
const cities = JSON.parse(
  readFileSync(resolve(process.cwd(), "public/data/cities.json"), "utf8")
) as unknown;

describe("country atlas from globe data", () => {
  const atlas = buildCountryAtlas(geojson, cities);

  it("frames Japan on its islands", () => {
    const japan = findCountry("Japan");
    expect(japan).not.toBeNull();
    const view = atlas.viewFor(japan!);
    expect(view).not.toBeNull();
    expect(view!.lat).toBeGreaterThan(30);
    expect(view!.lat).toBeLessThan(46);
    expect(view!.lon).toBeGreaterThan(129);
    expect(view!.lon).toBeLessThan(146);
  });

  it("reads the largest city from the bundled place list", () => {
    const nigeria = findCountry("Nigeria");
    const australia = findCountry("Australia");
    expect(atlas.citiesFor(nigeria!).largestCity).toBe("Lagos");
    expect(atlas.citiesFor(australia!).largestCity).toBe("Sydney");
  });
});
