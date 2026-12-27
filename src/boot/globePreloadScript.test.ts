import vm from "node:vm";
import { describe, expect, it } from "vitest";
import { firstGlobeUrl } from "../lib/firstGlobe";
import { globePreloadSource } from "./globePreloadScript";

function preloadHref(hash: string, session: string | null): string {
  const links: {
    href: string;
    rel: string;
    as: string;
    crossOrigin: string;
  }[] = [];
  const link = {
    href: "",
    rel: "",
    as: "",
    crossOrigin: "",
    setAttribute() {
      /* fetchpriority */
    },
  };
  vm.runInNewContext(globePreloadSource(), {
    URLSearchParams,
    Math,
    JSON,
    Object,
    Number,
    Array,
    Infinity,
    NaN,
    localStorage: { getItem: () => session },
    location: { hash },
    document: {
      createElement: () => link,
      head: {
        appendChild(node: typeof link) {
          links.push(node);
        },
      },
    },
  });
  expect(links).toHaveLength(1);
  expect(links[0]?.rel).toBe("preload");
  expect(links[0]?.as).toBe("fetch");
  expect(links[0]?.crossOrigin).toBe("anonymous");
  return links[0]?.href ?? "";
}

describe("globe preload script", () => {
  const cases: { hash: string; session: string | null }[] = [
    { hash: "", session: null },
    { hash: "#layer=lst&t=2020-01", session: null },
    { hash: "#layer=terrain&lat=40.5678&lon=-73.9855", session: null },
    {
      hash: "",
      session: JSON.stringify({
        layer: "snow",
        month: { year: 2019, month: 2 },
      }),
    },
    {
      hash: "#layer=ndvi&t=2021-06",
      session: JSON.stringify({
        layer: "snow",
        month: { year: 2019, month: 2 },
      }),
    },
    { hash: "#layer=ndvi&t=2025-04", session: null },
    { hash: "#layer=landcover&t=2020-08", session: null },
    { hash: "#layer=swe", session: null },
    { hash: "#layer=swe&t=2025-08", session: null },
    { hash: "#layer=snow", session: null },
    { hash: "#layer=snow&t=2026-07", session: null },
    { hash: "#layer=aerosol", session: null },
    { hash: "#layer=aerosol&t=2026-10", session: null },
    { hash: "#layer=water&t=2024-01", session: null },
    { hash: "#layer=water&t=2021-06", session: null },
    { hash: "#layer=not-a-layer", session: null },
  ];

  it.each(cases)("matches firstGlobeUrl for $hash", ({ hash, session }) => {
    expect(preloadHref(hash, session)).toBe(firstGlobeUrl(hash, session));
  });
});
