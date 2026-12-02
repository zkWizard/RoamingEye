import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { USGS_FEED_URL } from "../src/lib/earthquakes.ts";
import { gibsWmtsTileUrl } from "../src/lib/tiles.ts";
import {
  VIIRS_THERMAL_LAYERS,
  WFIGS_PERIMETERS_URL,
} from "../src/live/fires/sources.ts";
import { RAINVIEWER_MAPS } from "../src/live/radar/manifest.ts";
import { celestrakGroupUrl } from "../src/live/satellites/groups.ts";
import { TODAY_PRODUCTS } from "../src/live/today/sources.ts";
import {
  checkAll,
  checkFeed,
  exitCodeFor,
  formatIssuePreview,
  issueBody,
  issueTitle,
  loadConfig,
  normalizeConfig,
  openIssuesByFeed,
  planIssueActions,
  syncIssues,
  utcDateOffset,
} from "./check-feed-freshness.mjs";

const EM_DASH = "\u2014";
const EN_DASH = "\u2013";
const UA =
  "RoamingEye-feed-freshness/1.0 (+https://github.com/zkWizard/RoamingEye)";
const NOW = Date.parse("2026-12-02T12:00:00Z");

function jsonResponse(body, status = 200) {
  return new globalThis.Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function textResponse(body, status, contentType) {
  return new globalThis.Response(body, {
    status,
    headers: { "content-type": contentType },
  });
}

function deps(fetchImpl, extra = {}) {
  return {
    fetchImpl,
    now: () => NOW,
    sleep: async () => {},
    userAgent: UA,
    timeoutMs: 1000,
    retryDelayMs: 0,
    ...extra,
  };
}

function feed(partial) {
  return normalizeConfig({
    userAgent: UA,
    nominatimMinIntervalMs: 1000,
    feeds: [partial],
  }).feeds[0];
}

describe("feed freshness config", () => {
  const config = loadConfig();
  const byId = new Map(config.feeds.map((item) => [item.id, item]));

  it("keeps every threshold in the config file", () => {
    expect(config.nominatimMinIntervalMs).toBeGreaterThanOrEqual(1000);
    expect(config.userAgent).toContain("RoamingEye");
    expect(config.userAgent).toContain("https://");
    expect([...byId.keys()]).toEqual([
      "usgs-4.5-month",
      "gibs-truecolor-noaa20",
      "gibs-fires-noaa20-21",
      "wfigs-perimeters",
      "cyclones",
      "wind-grid",
      "rainviewer",
      "open-meteo",
      "celestrak-stations",
      "nominatim",
    ]);
    expect(byId.get("usgs-4.5-month").maxAge).toBe("1h");
    expect(byId.get("usgs-4.5-month").maxAgeMs).toBe(3_600_000);
    expect(byId.get("gibs-fires-noaa20-21").maxAge).toBe("2d");
    expect(byId.get("wfigs-perimeters").maxAge).toBe("24h");
    expect(byId.get("cyclones").maxAge).toBe("6h");
    expect(byId.get("wind-grid").maxAge).toBe("36h");
    expect(byId.get("wind-grid").maxAgeMs).toBe(36 * 3_600_000);
    expect(byId.get("rainviewer").maxAge).toBe("30m");
    expect(byId.get("celestrak-stations").maxAge).toBe("2d");
  });

  it("points at the same feeds the app reads", () => {
    const product = TODAY_PRODUCTS[0];
    const tile = gibsWmtsTileUrl(product.id, "2026-12-01", product.wmts, {
      level: 0,
      row: 0,
      col: 0,
    });
    expect(byId.get("usgs-4.5-month").url).toBe(USGS_FEED_URL);
    expect(byId.get("gibs-truecolor-noaa20").urlTemplate).toBe(
      tile.replace("2026-12-01", "{date}")
    );
    expect(byId.get("gibs-fires-noaa20-21").layers).toEqual(
      VIIRS_THERMAL_LAYERS.slice(0, 2)
    );
    expect(byId.get("wfigs-perimeters").url).toBe(
      WFIGS_PERIMETERS_URL.replace(/\/query$/, "?f=json")
    );
    expect(byId.get("cyclones").url).toBe(
      "https://roamingeye.org/data/cyclones.json"
    );
    expect(byId.get("wind-grid").url).toBe(
      "https://roamingeye.org/data/wind/latest.json"
    );
    expect(byId.get("rainviewer").url).toBe(RAINVIEWER_MAPS);
    expect(byId.get("open-meteo").url).toContain(
      "https://api.open-meteo.com/v1/forecast?"
    );
    expect(byId.get("celestrak-stations").url).toBe(
      celestrakGroupUrl("stations")
    );
    expect(byId.get("nominatim").url).toContain(
      "https://nominatim.openstreetmap.org/search?"
    );
  });

  it("refuses a Nominatim interval faster than one request per second", () => {
    expect(() =>
      normalizeConfig({
        userAgent: UA,
        nominatimMinIntervalMs: 500,
        feeds: [
          {
            id: "nominatim",
            name: "Nominatim search",
            kind: "nominatim-reachable",
            url: "https://nominatim.openstreetmap.org/search?q=Reykjavik&format=jsonv2&limit=1",
          },
        ],
      })
    ).toThrow(/at least 1000/);
  });
});

describe("timestamp feeds", () => {
  it("treats an age equal to the limit as stale", async () => {
    const item = feed({
      id: "wind-grid",
      name: "roamingeye.org wind grid",
      kind: "json-timestamp",
      url: "https://roamingeye.org/data/wind/latest.json",
      path: "time",
      unit: "iso",
      maxAge: "36h",
    });
    const exact = await checkFeed(
      item,
      deps(async () =>
        jsonResponse({ time: new Date(NOW - item.maxAgeMs).toISOString() })
      )
    );
    const inside = await checkFeed(
      item,
      deps(async () =>
        jsonResponse({
          time: new Date(NOW - item.maxAgeMs + 1000).toISOString(),
        })
      )
    );
    expect(exact.state).toBe("stale");
    expect(exact.limit).toBe("36 hours");
    expect(inside.state).toBe("fresh");
  });

  it("reads USGS metadata.generated in milliseconds", async () => {
    const item = feed({
      id: "usgs-4.5-month",
      name: "USGS 4.5_month.geojson",
      kind: "json-timestamp",
      url: "https://example.test/usgs",
      path: "metadata.generated",
      unit: "ms",
      maxAge: "1h",
    });
    const fresh = await checkFeed(
      item,
      deps(async () => jsonResponse({ metadata: { generated: NOW - 60_000 } }))
    );
    const calls = [];
    const stale = await checkFeed(
      item,
      deps(async () => {
        calls.push("usgs");
        return jsonResponse(
          { metadata: { generated: NOW - 2 * 3_600_000 } },
          200
        );
      })
    );
    const down = await checkFeed(
      item,
      deps(async () => jsonResponse({ metadata: {} }))
    );
    expect(fresh.state).toBe("fresh");
    expect(stale.state).toBe("stale");
    expect(stale.summary).toContain("limit 1 hour");
    expect(down.state).toBe("down");
    expect(calls).toHaveLength(1);
  });

  it("retries a 5xx once and then reports the feed down", async () => {
    const item = feed({
      id: "cyclones",
      name: "roamingeye.org cyclones.json",
      kind: "json-timestamp",
      url: "https://roamingeye.org/data/cyclones.json",
      path: "generated",
      unit: "iso",
      maxAge: "6h",
    });
    let calls = 0;
    const result = await checkFeed(
      item,
      deps(async () => {
        calls += 1;
        return jsonResponse({}, 503);
      })
    );
    expect(calls).toBe(2);
    expect(result.state).toBe("down");
    expect(result.summary).toBe("HTTP 503");
  });

  it("uses the WFIGS editingInfo timestamp", async () => {
    const item = feed({
      id: "wfigs-perimeters",
      name: "NIFC WFIGS perimeters",
      kind: "json-timestamp",
      url: "https://example.test/wfigs",
      path: "editingInfo.lastEditDate",
      unit: "ms",
      maxAge: "24h",
    });
    const fresh = await checkFeed(
      item,
      deps(async () =>
        jsonResponse({ editingInfo: { lastEditDate: NOW - 3_600_000 } })
      )
    );
    const stale = await checkFeed(
      item,
      deps(async () =>
        jsonResponse({ editingInfo: { lastEditDate: NOW - 25 * 3_600_000 } })
      )
    );
    expect(fresh.state).toBe("fresh");
    expect(stale.state).toBe("stale");
  });
});

describe("GIBS tiles and capabilities", () => {
  it("asks for yesterday's NOAA-20 tile", async () => {
    const item = loadConfig().feeds.find(
      (entry) => entry.id === "gibs-truecolor-noaa20"
    );
    const urls = [];
    const present = await checkFeed(
      item,
      deps(async (url) => {
        urls.push(url);
        return textResponse("jpeg", 200, "image/jpeg");
      })
    );
    const absent = await checkFeed(
      item,
      deps(async () => textResponse("missing", 404, "text/plain"))
    );
    expect(utcDateOffset(-1, Date.parse("2026-03-01T00:30:00Z"))).toBe(
      "2026-02-28"
    );
    expect(urls[0]).toContain("/default/2026-12-01/250m/0/0/0.jpg");
    expect(present.state).toBe("fresh");
    expect(absent.state).toBe("stale");
    expect(absent.summary).toContain("not present");
  });

  it("fails when either fire layer's time domain ends more than 2 days ago", async () => {
    const item = loadConfig().feeds.find(
      (entry) => entry.id === "gibs-fires-noaa20-21"
    );
    const xml = (noaa20, noaa21) => `
      <Layer><ows:Identifier>VIIRS_NOAA20_Thermal_Anomalies_375m_All</ows:Identifier>
        <ows:Identifier>Time</ows:Identifier><Value>2020-01-01/${noaa20}/P1D</Value>
      </Layer>
      <Layer><ows:Identifier>VIIRS_NOAA21_Thermal_Anomalies_375m_All</ows:Identifier>
        <ows:Identifier>Time</ows:Identifier><Value>2024-01-17/${noaa21}/P1D</Value>
      </Layer>`;
    const fresh = await checkFeed(
      item,
      deps(async () =>
        textResponse(xml("2026-11-30", "2026-12-02"), 200, "application/xml")
      )
    );
    const stale = await checkFeed(
      item,
      deps(async () =>
        textResponse(xml("2026-11-29", "2026-12-02"), 200, "application/xml")
      )
    );
    const missing = await checkFeed(
      item,
      deps(async () =>
        textResponse(
          xml("2026-12-02", "2026-12-02").replace(
            "VIIRS_NOAA21_Thermal_Anomalies_375m_All",
            "something-else"
          ),
          200,
          "application/xml"
        )
      )
    );
    expect(fresh.state).toBe("fresh");
    expect(fresh.summary).toContain("limit 2 days");
    expect(stale.state).toBe("stale");
    expect(stale.summary).toContain("2026-11-29");
    expect(missing.state).toBe("down");
  });
});

describe("radar, satellites, and forecast", () => {
  it("uses the newest RainViewer frame, including nowcast", async () => {
    const item = loadConfig().feeds.find((entry) => entry.id === "rainviewer");
    const frame = (minutesAgo) => Math.floor(NOW / 1000) - minutesAgo * 60;
    const fresh = await checkFeed(
      item,
      deps(async () =>
        jsonResponse({
          radar: {
            past: [{ time: frame(90) }],
            nowcast: [{ time: frame(10) }],
          },
        })
      )
    );
    const stale = await checkFeed(
      item,
      deps(async () =>
        jsonResponse({ radar: { past: [{ time: frame(30) }], nowcast: [] } })
      )
    );
    const empty = await checkFeed(
      item,
      deps(async () => jsonResponse({ radar: { past: [], nowcast: [] } }))
    );
    expect(fresh.state).toBe("fresh");
    expect(stale.state).toBe("stale");
    expect(stale.limit).toBe("30 minutes");
    expect(empty.state).toBe("down");
  });

  it("uses the newest CelesTrak EPOCH", async () => {
    const item = loadConfig().feeds.find(
      (entry) => entry.id === "celestrak-stations"
    );
    const fresh = await checkFeed(
      item,
      deps(async () =>
        jsonResponse([
          { EPOCH: "2026-11-28T00:00:00.000000" },
          { EPOCH: "2026-12-01T21:49:48.182880" },
        ])
      )
    );
    const stale = await checkFeed(
      item,
      deps(async () => jsonResponse([{ EPOCH: "2026-11-29T12:00:00.000000" }]))
    );
    expect(fresh.state).toBe("fresh");
    expect(fresh.observed).toBe("2026-12-01T21:49:48.182880");
    expect(stale.state).toBe("stale");
    expect(stale.limit).toBe("2 days");
  });

  it("treats Open-Meteo as reachable only with a current block", async () => {
    const item = loadConfig().feeds.find((entry) => entry.id === "open-meteo");
    const fresh = await checkFeed(
      item,
      deps(async () =>
        jsonResponse({
          current: { time: "2026-12-02T12:00", temperature_2m: 20 },
        })
      )
    );
    const down = await checkFeed(
      item,
      deps(async () => jsonResponse({ error: true }))
    );
    expect(fresh.state).toBe("fresh");
    expect(fresh.summary).toContain("2026-12-02T12:00");
    expect(down.state).toBe("down");
  });
});

describe("Nominatim", () => {
  it("sends the identifying User-Agent and spaces calls by the config interval", async () => {
    const sleeps = [];
    const headers = [];
    const config = normalizeConfig({
      userAgent: UA,
      nominatimMinIntervalMs: 1500,
      feeds: [
        {
          id: "nominatim",
          name: "Nominatim search",
          kind: "nominatim-reachable",
          url: "https://nominatim.openstreetmap.org/search?q=Reykjavik&format=jsonv2&limit=1",
        },
        {
          id: "nominatim-again",
          name: "Nominatim search again",
          kind: "nominatim-reachable",
          url: "https://nominatim.openstreetmap.org/search?q=Oslo&format=jsonv2&limit=1",
        },
      ],
    });
    const results = await checkAll(config, {
      fetchImpl: async (_url, init) => {
        headers.push(init.headers["User-Agent"]);
        return jsonResponse([{ display_name: "Place" }]);
      },
      now: () => 0,
      sleep: async (ms) => {
        sleeps.push(ms);
      },
    });
    expect(headers).toEqual([UA, UA]);
    expect(sleeps).toEqual([1500]);
    expect(results.map((item) => item.state)).toEqual(["fresh", "fresh"]);
  });

  it("reports a non-JSON body as down", async () => {
    const item = loadConfig().feeds.find((entry) => entry.id === "nominatim");
    const seen = [];
    const result = await checkFeed(
      item,
      deps(async (_url, init) => {
        seen.push(init.headers["User-Agent"]);
        return textResponse("<html>blocked</html>", 200, "text/html");
      })
    );
    expect(seen).toEqual([loadConfig().userAgent]);
    expect(result.state).toBe("down");
  });
});

describe("issues", () => {
  const runUrl = "https://github.com/zkWizard/RoamingEye/actions/runs/1";
  const wind = {
    id: "wind-grid",
    name: "roamingeye.org wind grid",
    url: "https://roamingeye.org/data/wind/latest.json",
    ok: false,
    state: "stale",
    summary: "2026-11-22T06:15:00Z is 10.1 days old, limit 36 hours",
    observed: "2026-11-22T06:15:00Z",
    age: "10.1 days",
    limit: "36 hours",
  };
  const usgs = {
    id: "usgs-4.5-month",
    name: "USGS 4.5_month.geojson",
    url: "https://example.test/usgs",
    ok: true,
    state: "fresh",
    summary: "2026-12-02T11:59:00.000Z is 1 minute old, limit 1 hour",
    observed: "2026-12-02T11:59:00.000Z",
    age: "1 minute",
    limit: "1 hour",
  };
  const nominatim = {
    id: "nominatim",
    name: "Nominatim search",
    url: "https://nominatim.openstreetmap.org/search?q=Reykjavik&format=jsonv2&limit=1",
    ok: false,
    state: "down",
    summary: "HTTP 503",
    observed: null,
    age: null,
    limit: null,
  };

  it("updates the open issue for a feed and does not open a second one", () => {
    const open = openIssuesByFeed([
      { number: 11, title: "Feed freshness: wind-grid" },
      { number: 9, title: "Feed freshness: wind-grid" },
      { number: 4, title: "Feed freshness: usgs-4.5-month" },
      { number: 3, title: "Health check failing" },
    ]);
    const actions = planIssueActions([wind, usgs, nominatim], open, runUrl);
    expect(open.get("wind-grid").number).toBe(9);
    expect(actions.map((action) => action.type)).toEqual([
      "update",
      "close",
      "create",
    ]);
    expect(actions[0]).toMatchObject({ id: "wind-grid", number: 9 });
    expect(actions[1]).toMatchObject({ id: "usgs-4.5-month", number: 4 });
    expect(actions[2]).toMatchObject({
      id: "nominatim",
      title: issueTitle("nominatim"),
    });
    expect(actions.filter((action) => action.type === "create")).toHaveLength(
      1
    );
    const body = issueBody(wind, "local dry run");
    expect(body).toContain("2026-11-22T06:15:00Z");
    expect(body).toContain("36 hours");
    expect(body).toContain("https://roamingeye.org/data/wind/latest.json");
    expect(body).not.toContain(EM_DASH);
    expect(formatIssuePreview([wind], "local dry run")).toContain(
      "Title: Feed freshness: wind-grid"
    );
    expect(exitCodeFor([wind, usgs])).toBe(1);
    expect(exitCodeFor([usgs])).toBe(0);
  });

  it("asks gh to edit, close, or create exactly once per feed", async () => {
    const calls = [];
    const gh = async (args) => {
      calls.push(args);
      if (args[1] === "list") {
        return JSON.stringify([
          { number: 9, title: "Feed freshness: wind-grid" },
          { number: 4, title: "Feed freshness: usgs-4.5-month" },
        ]);
      }
      return "";
    };
    await syncIssues([wind, usgs, nominatim], {
      repo: "zkWizard/RoamingEye",
      runUrl,
      gh,
    });
    const creates = calls.filter((args) => args[1] === "create");
    const edits = calls.filter((args) => args[1] === "edit");
    const closes = calls.filter((args) => args[1] === "close");
    expect(creates).toHaveLength(1);
    expect(creates[0]).toContain("Feed freshness: nominatim");
    expect(creates[0]).toContain("health");
    expect(creates[0]).toContain("robustness");
    expect(edits).toEqual([
      [
        "issue",
        "edit",
        "9",
        "--repo",
        "zkWizard/RoamingEye",
        "--body",
        issueBody(wind, runUrl),
      ],
    ]);
    expect(closes[0][2]).toBe("4");
    expect(calls.some((args) => args.join(" ").includes("token"))).toBe(false);
  });
});

describe("workflow", () => {
  it("uses the built-in token and does not push or declare a secret", () => {
    const workflow = readFileSync(
      fileURLToPath(
        new URL("../.github/workflows/feed-freshness.yml", import.meta.url)
      ),
      "utf8"
    );
    const script = readFileSync(
      fileURLToPath(new URL("./check-feed-freshness.mjs", import.meta.url)),
      "utf8"
    );
    const config = readFileSync(
      fileURLToPath(new URL("./feed-freshness.config.json", import.meta.url)),
      "utf8"
    );
    for (const text of [workflow, script, config]) {
      expect(text).not.toContain(EM_DASH);
      expect(text).not.toContain(EN_DASH);
    }
    expect(workflow).toContain("workflow_dispatch");
    expect(workflow).toContain("23 */6 * * *");
    expect(workflow).toContain("issues: write");
    expect(workflow).toContain("github.token");
    expect(workflow).toContain("check-feed-freshness.mjs --sync");
    expect(workflow).not.toContain("contents: write");
    expect(workflow).not.toContain("secrets.");
    expect(workflow).not.toContain("pull_request:");
    expect(script).not.toContain("secrets.");
  });
});
