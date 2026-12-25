import { afterEach, describe, expect, it, vi } from "vitest";
import tileFixture from "./fixtures/viirs-sample.mvt.json";
import { loadActiveFires } from "./load";

vi.mock("../../lib/lastGood", () => ({
  LAST_GOOD_FEEDS: {
    fires: "gibs-fires",
    perimeters: "wfigs-perimeters",
  },
  rememberLastGood: async () => undefined,
  recallLastGood: async () => null,
}));

const tileBytes = Uint8Array.from(tileFixture.bytes);
const NOW = Date.UTC(2026, 11, 25, 12, 0);

function xmlResponse(xml: string): Response {
  return new Response(xml, {
    status: 200,
    headers: { "content-type": "text/xml" },
  });
}

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

function tileResponse(): Response {
  return new Response(tileBytes, {
    status: 200,
    headers: { "content-type": "application/vnd.mapbox-vector-tile" },
  });
}

function emptyWfigs(): Response {
  return jsonResponse({ type: "FeatureCollection", features: [] });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("loadActiveFires", () => {
  it("asks the published day first and skips unpublished today", async () => {
    const urls: string[] = [];
    vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
      const url = String(input);
      urls.push(url);
      if (url.includes("DescribeDomains")) {
        return xmlResponse(
          "<Domains><DimensionDomain><Domain>2026-12-11/2026-12-24/P1D</Domain></DimensionDomain></Domains>"
        );
      }
      if (url.includes("WFIGS_")) return emptyWfigs();
      if (url.includes("/2026-12-25/")) {
        return new Response("missing", { status: 404 });
      }
      if (url.includes(".mvt")) return tileResponse();
      return new Response("no", { status: 404 });
    });

    const loaded = await loadActiveFires(NOW);
    expect(loaded.date).toBe("2026-12-24");
    expect(loaded.detections.length).toBeGreaterThan(0);
    expect(urls.some((url) => url.includes("/2026-12-25/"))).toBe(false);
    expect(urls.some((url) => url.includes("/2026-12-23/"))).toBe(false);
    expect(urls.filter((url) => url.includes(".mvt")).length).toBe(4);
  });

  it("starts at yesterday when DescribeDomains does not answer", async () => {
    const urls: string[] = [];
    vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
      const url = String(input);
      urls.push(url);
      if (url.includes("DescribeDomains")) {
        return new Response("no", { status: 503 });
      }
      if (url.includes("WFIGS_")) return emptyWfigs();
      if (url.includes("/2026-12-25/")) {
        return new Response("missing", { status: 404 });
      }
      if (url.includes(".mvt")) return tileResponse();
      return new Response("no", { status: 404 });
    });

    const loaded = await loadActiveFires(NOW);
    expect(loaded.date).toBe("2026-12-24");
    expect(urls.some((url) => url.includes("/2026-12-25/"))).toBe(false);
    expect(urls.filter((url) => url.includes(".mvt")).length).toBe(4);
  });

  it("shares one in-flight load across callers", async () => {
    let tileCalls = 0;
    vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("DescribeDomains")) {
        return xmlResponse(
          "<Domains><DimensionDomain><Domain>2026-12-11/2026-12-25/P1D</Domain></DimensionDomain></Domains>"
        );
      }
      if (url.includes("WFIGS_")) return emptyWfigs();
      if (url.includes(".mvt")) {
        tileCalls += 1;
        return tileResponse();
      }
      return new Response("no", { status: 404 });
    });

    const [first, second] = await Promise.all([
      loadActiveFires(),
      loadActiveFires(),
    ]);
    expect(first.date).toBe(second.date);
    expect(tileCalls).toBe(4);
  });
});
