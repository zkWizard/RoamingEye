import { cacheBust } from "../../lib/liveFresh";
import { parseRainViewerMaps } from "../radar/manifest";
import { utcDay } from "../today/day";
import { siteDataUrl, type FeedDefinition } from "./config";
import {
  distinctStormNames,
  quakeDetail,
  readArcGisCount,
  readArcGisEdit,
  readHttpDate,
  readIsoField,
  readLayerTime,
  readNewestEpoch,
  readOpenMeteoTime,
  readUsgsHour,
  stormDetail,
} from "./parse";
import type { ProbeFailure, ProbeResult } from "./types";

const TIMEOUT_MS = 12_000;

export interface ProbeContext {
  fetch: typeof fetch;
  now: number;
  baseUrl: string;
  pauseNominatim: () => Promise<void>;
}

function thrownFailure(err: unknown): ProbeFailure {
  if (isTimeout(err)) return "network";
  if (err instanceof TypeError) return "blocked";
  return "network";
}

function isTimeout(err: unknown): boolean {
  return (
    (err instanceof DOMException || err instanceof Error) &&
    (err.name === "TimeoutError" || err.name === "AbortError")
  );
}

async function readJson(
  fetchImpl: typeof fetch,
  url: string
): Promise<{ ok: true; body: unknown } | { ok: false; failure: ProbeFailure }> {
  try {
    const response = await fetchImpl(url, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.status === 429) {
      await response.body?.cancel();
      return { ok: false, failure: "rate-limit" };
    }
    if (!response.ok) {
      await response.body?.cancel();
      return { ok: false, failure: "http" };
    }
    try {
      return { ok: true, body: await response.json() };
    } catch {
      return { ok: false, failure: "payload" };
    }
  } catch (err) {
    return { ok: false, failure: thrownFailure(err) };
  }
}

async function readHead(
  fetchImpl: typeof fetch,
  url: string,
  getOnly = false
): Promise<
  { ok: true; headers: Headers } | { ok: false; failure: ProbeFailure }
> {
  const once = async (method: "HEAD" | "GET"): Promise<Response> => {
    const response = await fetchImpl(url, {
      method,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (method === "GET") await response.body?.cancel();
    return response;
  };
  try {
    let response = await once(getOnly ? "GET" : "HEAD");
    if (!getOnly && (response.status === 405 || response.status === 501)) {
      response = await once("GET");
    }
    if (!response.ok) return { ok: false, failure: "http" };
    return { ok: true, headers: response.headers };
  } catch (err) {
    return { ok: false, failure: thrownFailure(err) };
  }
}

async function probeDaily(
  feed: FeedDefinition,
  ctx: ProbeContext
): Promise<ProbeResult> {
  const spec = feed.probe;
  if (spec.type !== "daily-tiles") {
    return { ok: false, failure: "payload" };
  }
  let sawHttp = false;
  let blocked = false;
  for (const offset of spec.offsets) {
    const iso = utcDay(offset, ctx.now);
    for (const tile of spec.tiles(iso)) {
      const head = await readHead(ctx.fetch, tile.url);
      if (!head.ok) {
        if (head.failure === "http") sawHttp = true;
        if (head.failure === "blocked") blocked = true;
        continue;
      }
      return {
        ok: true,
        newestMs: readLayerTime(head.headers.get("layer-time-actual"), iso),
        quiet: false,
        detail: `Newest day read from ${tile.label}.`,
      };
    }
  }
  if (sawHttp) {
    return {
      ok: true,
      newestMs: null,
      quiet: false,
      detail: "No recent day was published.",
    };
  }
  return { ok: false, failure: blocked ? "blocked" : "network" };
}

async function probeArcGis(
  feed: FeedDefinition,
  ctx: ProbeContext
): Promise<ProbeResult> {
  const spec = feed.probe;
  if (spec.type !== "arcgis") return { ok: false, failure: "payload" };
  const layer = await readJson(ctx.fetch, cacheBust(spec.layerUrl, ctx.now));
  const count = spec.countUrl
    ? await readJson(ctx.fetch, cacheBust(spec.countUrl, ctx.now))
    : null;
  if (!layer.ok && (!count || !count.ok)) {
    return { ok: false, failure: layer.ok ? "payload" : layer.failure };
  }
  const newestMs = layer.ok ? readArcGisEdit(layer.body) : null;
  const names = count && count.ok ? distinctStormNames(count.body) : null;
  const total =
    names !== null
      ? names.length
      : count && count.ok
        ? readArcGisCount(count.body)
        : null;
  if (newestMs === null && total === null) {
    return { ok: false, failure: "payload" };
  }
  const quiet = feed.quietWhenEmpty === true && total === 0;
  return {
    ok: true,
    newestMs,
    quiet,
    detail: total === null ? null : stormDetail(total),
  };
}

export async function probeFeed(
  feed: FeedDefinition,
  ctx: ProbeContext
): Promise<ProbeResult> {
  const spec = feed.probe;
  switch (spec.type) {
    case "usgs": {
      const read = await readJson(ctx.fetch, spec.url);
      if (!read.ok) return { ok: false, failure: read.failure };
      const parsed = readUsgsHour(read.body);
      if (!parsed) return { ok: false, failure: "payload" };
      return {
        ok: true,
        newestMs: parsed.generatedMs,
        quiet: false,
        detail: quakeDetail(parsed.count),
      };
    }
    case "daily-tiles":
      return probeDaily(feed, ctx);
    case "arcgis":
      return probeArcGis(feed, ctx);
    case "site-json": {
      const read = await readJson(
        ctx.fetch,
        cacheBust(siteDataUrl(ctx.baseUrl, spec.path), ctx.now)
      );
      if (!read.ok) return { ok: false, failure: read.failure };
      const newestMs = readIsoField(read.body, spec.field);
      if (newestMs === null) return { ok: false, failure: "payload" };
      return { ok: true, newestMs, quiet: false, detail: null };
    }
    case "open-meteo": {
      const read = await readJson(ctx.fetch, spec.url);
      if (!read.ok) return { ok: false, failure: read.failure };
      const newestMs = readOpenMeteoTime(read.body);
      if (newestMs === null) return { ok: false, failure: "payload" };
      return { ok: true, newestMs, quiet: false, detail: null };
    }
    case "rainviewer": {
      const read = await readJson(ctx.fetch, spec.url);
      if (!read.ok) return { ok: false, failure: read.failure };
      try {
        const manifest = parseRainViewerMaps(read.body);
        return {
          ok: true,
          newestMs: manifest.newest * 1000,
          quiet: false,
          detail: null,
        };
      } catch {
        return { ok: false, failure: "payload" };
      }
    }
    case "celestrak": {
      const read = await readJson(ctx.fetch, spec.url);
      if (!read.ok) return { ok: false, failure: read.failure };
      const newestMs = readNewestEpoch(read.body);
      if (newestMs === null) return { ok: false, failure: "payload" };
      return { ok: true, newestMs, quiet: false, detail: null };
    }
    case "nominatim-search": {
      await ctx.pauseNominatim();
      const read = await readJson(ctx.fetch, spec.url);
      if (!read.ok) return { ok: false, failure: read.failure };
      if (!Array.isArray(read.body) || read.body.length === 0) {
        return { ok: false, failure: "payload" };
      }
      return {
        ok: true,
        newestMs: null,
        quiet: false,
        detail: "One place came back for a short lookup.",
      };
    }
    case "tile": {
      const head = await readHead(ctx.fetch, spec.url, spec.getOnly);
      if (!head.ok) return { ok: false, failure: head.failure };
      const newestMs = spec.useLastModified
        ? readHttpDate(head.headers.get("last-modified"))
        : null;
      return { ok: true, newestMs, quiet: false, detail: null };
    }
    default:
      return { ok: false, failure: "payload" };
  }
}
