import { describe, expect, it } from "vitest";
import { cacheBust } from "../../lib/liveFresh";
import { feedById } from "./config";
import { OPEN_METEO_POINT_URL, USGS_HOUR_URL } from "./config";
import { probeFeed, type ProbeContext } from "./probe";

const NOW = Date.parse("2026-12-02T12:00:00Z");

function ctx(fetchImpl: typeof fetch, now = NOW): ProbeContext {
  return {
    fetch: fetchImpl,
    now,
    baseUrl: "https://example.test/",
    pauseNominatim: async () => undefined,
  };
}

function feed(id: string) {
  const found = feedById(id);
  if (!found) throw new Error(id);
  return found;
}

describe("probeFeed", () => {
  it("reads the small USGS hour list, not the month file", async () => {
    const urls: string[] = [];
    const result = await probeFeed(
      feed("usgs"),
      ctx(async (input) => {
        urls.push(String(input));
        return Response.json({
          metadata: { generated: 1_700_000_000_000, count: 0 },
        });
      })
    );
    expect(urls).toEqual([USGS_HOUR_URL]);
    expect(urls[0]).not.toContain("4.5_month");
    expect(result).toMatchObject({
      ok: true,
      newestMs: 1_700_000_000_000,
    });
  });

  it("keeps going when one satellite day is blocked and a later day answers", async () => {
    const urls: string[] = [];
    const result = await probeFeed(
      feed("gibs-true-color"),
      ctx(async (input) => {
        const url = String(input);
        urls.push(url);
        if (url.includes("/2026-12-01/")) {
          throw new TypeError("Failed to fetch");
        }
        return new Response(null, {
          status: 200,
          headers: { "layer-time-actual": "2026-11-30T00:00:00Z" },
        });
      })
    );
    expect(result).toMatchObject({
      ok: true,
      newestMs: Date.parse("2026-11-30T00:00:00Z"),
    });
    expect(urls.some((url) => url.includes("/2026-12-01/"))).toBe(true);
    expect(urls.some((url) => url.includes("/2026-11-30/"))).toBe(true);
  });

  it("asks Open-Meteo for one point", async () => {
    const urls: string[] = [];
    await probeFeed(
      feed("open-meteo"),
      ctx(async (input) => {
        urls.push(String(input));
        return Response.json({ current: { time: "2026-12-02T11:45" } });
      })
    );
    expect(urls).toEqual([OPEN_METEO_POINT_URL]);
    expect(urls[0]).toContain("latitude=0");
    expect(urls[0]).toContain("forecast_days=1");
    expect(urls[0]).not.toContain("longitude=1");
  });

  it("asks CelesTrak for stations only, and reports a browser block", async () => {
    const urls: string[] = [];
    const result = await probeFeed(
      feed("celestrak"),
      ctx(async (input) => {
        urls.push(String(input));
        throw new TypeError("Failed to fetch");
      })
    );
    expect(urls).toEqual([
      "https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=json",
    ]);
    expect(result).toEqual({ ok: false, failure: "blocked" });
  });

  it("pauses for Nominatim before one short search", async () => {
    let paused = false;
    let pausedBeforeFetch = false;
    const urls: string[] = [];
    const result = await probeFeed(feed("nominatim"), {
      ...ctx(async (input) => {
        urls.push(String(input));
        pausedBeforeFetch = paused;
        return Response.json([
          { display_name: "Reykjavik, Iceland", lat: "64", lon: "-21" },
        ]);
      }),
      pauseNominatim: async () => {
        paused = true;
      },
    });
    expect(pausedBeforeFetch).toBe(true);
    expect(urls).toEqual([
      "https://nominatim.openstreetmap.org/search?q=Reykjavik&format=jsonv2&limit=1",
    ]);
    expect(urls[0]).not.toContain("polygon_geojson");
    expect(result).toMatchObject({ ok: true, newestMs: null });
  });

  it("treats an empty hurricane layer as quiet", async () => {
    const result = await probeFeed(
      feed("cyclones-noaa"),
      ctx(async (input) => {
        const url = String(input);
        if (url.includes("STORMNAME")) return Response.json({ features: [] });
        return Response.json({ editingInfo: { dataLastEditDate: 10 } });
      })
    );
    expect(result).toMatchObject({
      ok: true,
      quiet: true,
      newestMs: 10,
      detail: "No active storms.",
    });
  });

  it("counts storms the way the map draws them, not forecast rows", async () => {
    const result = await probeFeed(
      feed("cyclones-noaa"),
      ctx(async (input) => {
        const url = String(input);
        if (url.includes("STORMNAME")) {
          return Response.json({
            features: [
              { attributes: { STORMNAME: "Seven" } },
              { attributes: { STORMNAME: "Seven" } },
              { attributes: { STORMNAME: "Bertrand" } },
              { attributes: { STORMNAME: "Kaani" } },
            ],
          });
        }
        return Response.json({
          editingInfo: { dataLastEditDate: NOW - 3 * 60 * 60 * 1000 },
        });
      })
    );
    expect(result).toMatchObject({
      ok: true,
      quiet: false,
      detail: "3 storms on the map.",
    });
  });

  it("reads the saved wind clock from this site", async () => {
    const result = await probeFeed(
      feed("snapshot-wind"),
      ctx(async (input) => {
        expect(String(input)).toBe(
          cacheBust("https://example.test/data/wind/latest.json", NOW)
        );
        return Response.json({ time: "2026-11-22T06:15:00Z" });
      })
    );
    expect(result).toMatchObject({
      ok: true,
      newestMs: Date.parse("2026-11-22T06:15:00Z"),
    });
  });

  it("reads the elevation tile with GET, since its host blocks HEAD in a browser", async () => {
    const methods: string[] = [];
    const result = await probeFeed(
      feed("terrain"),
      ctx(async (_input, init) => {
        methods.push(init?.method ?? "GET");
        return new Response("png", {
          headers: { "last-modified": "Sat, 02 Dec 2017 02:55:39 GMT" },
        });
      })
    );
    expect(methods).toEqual(["GET"]);
    expect(result).toMatchObject({
      ok: true,
      newestMs: Date.parse("2017-12-02T02:55:39Z"),
    });
  });

  it("still asks the base map with HEAD", async () => {
    const methods: string[] = [];
    await probeFeed(
      feed("basemap"),
      ctx(async (_input, init) => {
        methods.push(init?.method ?? "GET");
        return new Response(null);
      })
    );
    expect(methods).toEqual(["HEAD"]);
  });
});
