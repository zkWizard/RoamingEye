#!/usr/bin/env node
/**
 * Check the live feeds RoamingEye reads, and optionally open, update, or
 * close one GitHub issue per feed.
 *
 * Thresholds and URLs live in feed-freshness.config.json. With no flags, or
 * with --dry-run, the script prints the report and the issue bodies it would
 * file. It does not call GitHub. --sync updates issues with the built-in
 * GITHUB_TOKEN (issues: write). It does not push, and it does not read a
 * repository secret.
 */
import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

const CONFIG_URL = new URL("./feed-freshness.config.json", import.meta.url);
const DURATION_MS = {
  ms: 1,
  s: 1000,
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
};
const ISSUE_TITLE_PREFIX = "Feed freshness: ";

export function parseDuration(value) {
  const match = /^(\d+)(ms|s|m|h|d)$/.exec(value);
  if (!match) throw new Error(`Invalid duration ${value}`);
  return Number(match[1]) * DURATION_MS[match[2]];
}

/** Label for a config duration such as "24h" or "2d". Keeps the unit written in the file. */
export function formatLimit(maxAge) {
  const match = /^(\d+)(ms|s|m|h|d)$/.exec(maxAge);
  if (!match) return maxAge;
  const count = Number(match[1]);
  const unit = {
    ms: "millisecond",
    s: "second",
    m: "minute",
    h: "hour",
    d: "day",
  }[match[2]];
  return count === 1 ? `1 ${unit}` : `${count} ${unit}s`;
}

export function formatAge(ms) {
  const safe = Math.max(0, ms);
  if (safe < DURATION_MS.m) {
    const seconds = Math.round(safe / 1000);
    return seconds === 1 ? "1 second" : `${seconds} seconds`;
  }
  if (safe < DURATION_MS.h) {
    const minutes = Math.round(safe / DURATION_MS.m);
    return minutes === 1 ? "1 minute" : `${minutes} minutes`;
  }
  const hours = safe / DURATION_MS.h;
  if (hours < 48) {
    const rounded = Math.round(hours * 10) / 10;
    if (rounded === 1) return "1 hour";
    return Number.isInteger(rounded)
      ? `${rounded} hours`
      : `${rounded.toFixed(1)} hours`;
  }
  const days = Math.round((hours / 24) * 10) / 10;
  if (days === 1) return "1 day";
  return Number.isInteger(days) ? `${days} days` : `${days.toFixed(1)} days`;
}

/** UTC calendar day, YYYY-MM-DD, shifted by whole days from `now`. */
export function utcDateOffset(days, now) {
  const date = new Date(now + days * DURATION_MS.d);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Serializes calls so a second Nominatim request cannot start until
 * `minIntervalMs` after the previous one was allowed. Overlapping checks
 * queue here. The public Nominatim policy is an absolute maximum of one
 * request per second.
 */
export function createRateGate(minIntervalMs, now, sleep) {
  let lastPass = Number.NEGATIVE_INFINITY;
  let chain = Promise.resolve();
  return function gate() {
    const run = chain.then(async () => {
      const wait = lastPass + minIntervalMs - now();
      if (wait > 0) await sleep(wait);
      lastPass = now();
    });
    chain = run.then(
      () => {},
      () => {}
    );
    return run;
  };
}

function requireString(feed, field) {
  const value = feed?.[field];
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`${feed?.id || "feed"} needs ${field}`);
  }
  return value;
}

function ageFields(feed) {
  if (typeof feed.maxAge !== "string") {
    throw new Error(`${feed.id} needs maxAge`);
  }
  return { maxAge: feed.maxAge, maxAgeMs: parseDuration(feed.maxAge) };
}

function normalizeFeed(feed) {
  if (
    !feed ||
    typeof feed.id !== "string" ||
    !/^[a-z0-9]+(?:[.-][a-z0-9]+)*$/.test(feed.id)
  ) {
    throw new Error(
      "Each feed id must be lowercase letters, digits, hyphens, and dots"
    );
  }
  const name = requireString(feed, "name");
  const kind = requireString(feed, "kind");
  const base = { id: feed.id, name, kind };
  if (kind === "json-timestamp") {
    const unit = feed.unit;
    if (unit !== "ms" && unit !== "s" && unit !== "iso") {
      throw new Error(`${feed.id} unit must be ms, s, or iso`);
    }
    return {
      ...base,
      url: requireString(feed, "url"),
      path: requireString(feed, "path"),
      unit,
      ...ageFields(feed),
    };
  }
  if (kind === "gibs-yesterday-tile") {
    const urlTemplate = requireString(feed, "urlTemplate");
    if (!urlTemplate.includes("{date}")) {
      throw new Error(`${feed.id} urlTemplate must include {date}`);
    }
    return { ...base, urlTemplate };
  }
  if (kind === "gibs-capabilities-time") {
    if (
      !Array.isArray(feed.layers) ||
      feed.layers.length === 0 ||
      feed.layers.some((layer) => typeof layer !== "string" || layer === "")
    ) {
      throw new Error(`${feed.id} needs a list of layer ids`);
    }
    const age = ageFields(feed);
    if (age.maxAgeMs % DURATION_MS.d !== 0) {
      throw new Error(`${feed.id} maxAge must be whole days`);
    }
    return {
      ...base,
      url: requireString(feed, "url"),
      layers: [...feed.layers],
      ...age,
    };
  }
  if (kind === "rainviewer-newest" || kind === "celestrak-epoch") {
    return { ...base, url: requireString(feed, "url"), ...ageFields(feed) };
  }
  if (kind === "open-meteo-reachable" || kind === "nominatim-reachable") {
    return { ...base, url: requireString(feed, "url") };
  }
  throw new Error(`${feed.id} has unknown kind ${kind}`);
}

export function normalizeConfig(raw) {
  if (!raw || typeof raw !== "object")
    throw new Error("Config must be an object");
  const userAgent = raw.userAgent;
  if (typeof userAgent !== "string" || !userAgent.includes("RoamingEye")) {
    throw new Error("userAgent must identify RoamingEye");
  }
  if (!userAgent.includes("https://")) {
    throw new Error("userAgent must include a contact URL");
  }
  const nominatimMinIntervalMs = raw.nominatimMinIntervalMs;
  if (
    typeof nominatimMinIntervalMs !== "number" ||
    nominatimMinIntervalMs < 1000
  ) {
    throw new Error("nominatimMinIntervalMs must be at least 1000");
  }
  if (!Array.isArray(raw.feeds) || raw.feeds.length === 0) {
    throw new Error("feeds must be a non-empty array");
  }
  const feeds = raw.feeds.map(normalizeFeed);
  const ids = new Set(feeds.map((feed) => feed.id));
  if (ids.size !== feeds.length) throw new Error("Feed ids must be unique");
  const timeoutMs = raw.timeoutMs ?? 45_000;
  const retryDelayMs = raw.retryDelayMs ?? 2_000;
  if (typeof timeoutMs !== "number" || timeoutMs < 1000) {
    throw new Error("timeoutMs must be at least 1000");
  }
  if (typeof retryDelayMs !== "number" || retryDelayMs < 0) {
    throw new Error("retryDelayMs must be zero or more");
  }
  return { userAgent, nominatimMinIntervalMs, timeoutMs, retryDelayMs, feeds };
}

export function loadConfig(text) {
  const source = text ?? readFileSync(fileURLToPath(CONFIG_URL), "utf8");
  return normalizeConfig(JSON.parse(source));
}

function result(feed, url, state, summary, extra = {}) {
  return {
    id: feed.id,
    name: feed.name,
    url,
    ok: state === "fresh",
    state,
    summary,
    observed: extra.observed ?? null,
    age: extra.age ?? null,
    limit: extra.limit ?? null,
  };
}

function readPath(value, path) {
  let current = value;
  for (const key of path.split(".")) {
    if (!current || typeof current !== "object") return undefined;
    current = current[key];
  }
  return current;
}

function parseTime(value, unit) {
  if (unit === "ms" || unit === "s") {
    if (typeof value !== "number" || !Number.isFinite(value)) return null;
    const ms = unit === "s" ? value * 1000 : value;
    return { ms, text: new Date(ms).toISOString() };
  }
  if (typeof value !== "string" || value.trim() === "") return null;
  let ms = Date.parse(value);
  if (!Number.isFinite(ms)) {
    ms = Date.parse(value.replace(/(\.\d{3})\d+/, "$1"));
  }
  if (!Number.isFinite(ms)) return null;
  return { ms, text: value };
}

function judgeAge(feed, url, parsed, now) {
  const ageMs = now - parsed.ms;
  const limit = formatLimit(feed.maxAge);
  const observed = parsed.text;
  const summary =
    ageMs < 0
      ? `${observed} is ${formatAge(-ageMs)} ahead of this check, limit ${limit}`
      : `${observed} is ${formatAge(ageMs)} old, limit ${limit}`;
  const state = ageMs >= feed.maxAgeMs ? "stale" : "fresh";
  return result(feed, url, state, summary, {
    observed,
    age: formatAge(Math.abs(ageMs)),
    limit,
  });
}

function defaultSleep(ms) {
  return new Promise((resolve) => {
    globalThis.setTimeout(resolve, ms);
  });
}

async function fetchResponse(url, deps) {
  const controller = new globalThis.AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), deps.timeoutMs);
  try {
    return await deps.fetchImpl(url, {
      headers: {
        "User-Agent": deps.userAgent,
        Accept: "application/json, application/xml, image/jpeg, */*;q=0.1",
      },
      signal: controller.signal,
      redirect: "follow",
    });
  } finally {
    globalThis.clearTimeout(timer);
  }
}

async function fetchText(url, deps) {
  let lastError = "request failed";
  for (let attempt = 0; attempt < 2; attempt += 1) {
    if (deps.beforeAttempt) await deps.beforeAttempt();
    try {
      const response = await fetchResponse(url, deps);
      const contentType = response.headers.get("content-type") ?? "";
      const text = await response.text();
      const retryable = response.status === 429 || response.status >= 500;
      if (retryable && attempt === 0) {
        lastError = `HTTP ${response.status}`;
        if (!deps.beforeAttempt) await deps.sleep(deps.retryDelayMs);
        continue;
      }
      return { ok: response.ok, status: response.status, contentType, text };
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
      if (attempt === 0) {
        if (!deps.beforeAttempt) await deps.sleep(deps.retryDelayMs);
        continue;
      }
    }
  }
  throw new Error(lastError);
}

function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

async function checkJsonTimestamp(feed, deps) {
  const response = await fetchText(feed.url, deps);
  if (!response.ok)
    return result(feed, feed.url, "down", `HTTP ${response.status}`);
  const body = parseJson(response.text);
  if (body === undefined) {
    return result(feed, feed.url, "down", "response was not JSON");
  }
  const parsed = parseTime(readPath(body, feed.path), feed.unit);
  if (!parsed) {
    return result(feed, feed.url, "down", `${feed.path} is missing or invalid`);
  }
  return judgeAge(feed, feed.url, parsed, deps.now());
}

async function checkYesterdayTile(feed, deps) {
  const date = utcDateOffset(-1, deps.now());
  const url = feed.urlTemplate.replaceAll("{date}", date);
  const response = await fetchText(url, deps);
  if (response.status === 404) {
    return result(
      feed,
      url,
      "stale",
      `yesterday ${date} tile is not present (HTTP 404)`
    );
  }
  if (!response.ok) return result(feed, url, "down", `HTTP ${response.status}`);
  const type = response.contentType.split(";")[0].trim().toLowerCase();
  if (!type.startsWith("image/")) {
    return result(
      feed,
      url,
      "down",
      `yesterday ${date} tile content-type is ${type || "missing"}`
    );
  }
  return result(
    feed,
    url,
    "fresh",
    `yesterday ${date} tile is present (${type})`
  );
}

function gibsLayerBlock(xml, layerId) {
  for (const block of String(xml).split("<Layer>").slice(1)) {
    const body = block.split("</Layer>")[0];
    const id = /<ows:Identifier>([^<]+)<\/ows:Identifier>/.exec(body)?.[1];
    if (id === layerId) return body;
  }
  return null;
}

function gibsTimeDomainEnd(block) {
  if (!block.includes("<ows:Identifier>Time</ows:Identifier>")) return null;
  let latest = null;
  for (const match of block.matchAll(/<Value>([^<]+)<\/Value>/g)) {
    const parts = match[1].trim().split("/");
    const end = (parts.length >= 2 ? parts[1] : parts[0]).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(end)) continue;
    if (!latest || end > latest) latest = end;
  }
  return latest;
}

function calendarDaysBehind(isoDate, now) {
  const end = Date.parse(`${isoDate}T00:00:00Z`);
  const date = new Date(now);
  const today = Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate()
  );
  return Math.round((today - end) / DURATION_MS.d);
}

function formatBehind(days) {
  const count = Math.abs(days);
  const unit = count === 1 ? "day" : "days";
  if (days < 0) return `${count} ${unit} ahead`;
  return `${count} ${unit} behind`;
}

async function checkCapabilities(feed, deps) {
  const response = await fetchText(feed.url, deps);
  if (!response.ok)
    return result(feed, feed.url, "down", `HTTP ${response.status}`);
  const now = deps.now();
  const ends = [];
  for (const layerId of feed.layers) {
    const block = gibsLayerBlock(response.text, layerId);
    if (!block) {
      return result(
        feed,
        feed.url,
        "down",
        `${layerId} is absent from capabilities`
      );
    }
    const end = gibsTimeDomainEnd(block);
    if (!end) {
      return result(
        feed,
        feed.url,
        "down",
        `${layerId} has no time domain end`
      );
    }
    ends.push({ layerId, end, behind: calendarDaysBehind(end, now) });
  }
  const limitDays = feed.maxAgeMs / DURATION_MS.d;
  const limit = formatLimit(feed.maxAge);
  const summary = `${ends
    .map(
      (layer) =>
        `${layer.layerId} ends ${layer.end} (${formatBehind(layer.behind)})`
    )
    .join(", ")}, limit ${limit}`;
  const stale = ends.some((layer) => layer.behind > limitDays);
  const oldest = Math.max(...ends.map((layer) => layer.behind));
  return result(feed, feed.url, stale ? "stale" : "fresh", summary, {
    observed: ends.map((layer) => layer.end).join(", "),
    age: formatBehind(oldest),
    limit,
  });
}

function frameTimes(value) {
  if (!Array.isArray(value)) return [];
  const times = [];
  for (const frame of value) {
    if (
      frame &&
      typeof frame.time === "number" &&
      Number.isFinite(frame.time)
    ) {
      times.push(frame.time);
    }
  }
  return times;
}

async function checkRainviewer(feed, deps) {
  const response = await fetchText(feed.url, deps);
  if (!response.ok)
    return result(feed, feed.url, "down", `HTTP ${response.status}`);
  const body = parseJson(response.text);
  if (!body || typeof body !== "object") {
    return result(feed, feed.url, "down", "response was not JSON");
  }
  const times = [
    ...frameTimes(body.radar?.past),
    ...frameTimes(body.radar?.nowcast),
  ];
  if (times.length === 0) {
    return result(feed, feed.url, "down", "RainViewer published no frames");
  }
  const newest = Math.max(...times);
  return judgeAge(
    feed,
    feed.url,
    { ms: newest * 1000, text: new Date(newest * 1000).toISOString() },
    deps.now()
  );
}

async function checkCelestrak(feed, deps) {
  const response = await fetchText(feed.url, deps);
  if (!response.ok)
    return result(feed, feed.url, "down", `HTTP ${response.status}`);
  const rows = parseJson(response.text);
  if (!Array.isArray(rows)) {
    return result(feed, feed.url, "down", "response was not a JSON array");
  }
  if (rows.length === 0) {
    return result(feed, feed.url, "down", "CelesTrak returned no elements");
  }
  let newest = null;
  for (const row of rows) {
    const parsed = parseTime(row?.EPOCH, "iso");
    if (parsed && (!newest || parsed.ms > newest.ms)) newest = parsed;
  }
  if (!newest) {
    return result(feed, feed.url, "down", "CelesTrak returned no EPOCH values");
  }
  return judgeAge(feed, feed.url, newest, deps.now());
}

async function checkOpenMeteo(feed, deps) {
  const response = await fetchText(feed.url, deps);
  if (!response.ok)
    return result(feed, feed.url, "down", `HTTP ${response.status}`);
  const body = parseJson(response.text);
  const time = body?.current?.time;
  if (typeof time !== "string" || time.trim() === "") {
    return result(
      feed,
      feed.url,
      "down",
      "forecast response has no current block"
    );
  }
  return result(
    feed,
    feed.url,
    "fresh",
    `forecast reachable, current.time ${time}`,
    {
      observed: time,
    }
  );
}

async function checkNominatim(feed, deps) {
  const response = await fetchText(feed.url, deps);
  if (!response.ok)
    return result(feed, feed.url, "down", `HTTP ${response.status}`);
  const body = parseJson(response.text);
  if (!Array.isArray(body)) {
    return result(feed, feed.url, "down", "response was not a JSON array");
  }
  const noun = body.length === 1 ? "result" : "results";
  return result(feed, feed.url, "fresh", `reachable, ${body.length} ${noun}`);
}

export async function checkFeed(feed, deps) {
  try {
    switch (feed.kind) {
      case "json-timestamp":
        return await checkJsonTimestamp(feed, deps);
      case "gibs-yesterday-tile":
        return await checkYesterdayTile(feed, deps);
      case "gibs-capabilities-time":
        return await checkCapabilities(feed, deps);
      case "rainviewer-newest":
        return await checkRainviewer(feed, deps);
      case "celestrak-epoch":
        return await checkCelestrak(feed, deps);
      case "open-meteo-reachable":
        return await checkOpenMeteo(feed, deps);
      case "nominatim-reachable":
        return await checkNominatim(feed, deps);
      default:
        return result(
          feed,
          feed.url ?? "",
          "down",
          `unknown kind ${feed.kind}`
        );
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return result(feed, feed.url ?? feed.urlTemplate ?? "", "down", message);
  }
}

export async function checkAll(config, deps) {
  const clock = deps.now;
  const sleep = deps.sleep ?? defaultSleep;
  const checkedAt = clock();
  const shared = {
    fetchImpl: deps.fetchImpl,
    now: () => checkedAt,
    sleep,
    userAgent: config.userAgent,
    timeoutMs: deps.timeoutMs ?? config.timeoutMs,
    retryDelayMs: deps.retryDelayMs ?? config.retryDelayMs,
  };
  const gate = createRateGate(config.nominatimMinIntervalMs, clock, sleep);
  const results = new Array(config.feeds.length);
  await Promise.all(
    config.feeds.map(async (feed, index) => {
      const feedDeps =
        feed.kind === "nominatim-reachable"
          ? { ...shared, beforeAttempt: gate }
          : shared;
      results[index] = await checkFeed(feed, feedDeps);
    })
  );
  return results;
}

export function issueTitle(id) {
  return `${ISSUE_TITLE_PREFIX}${id}`;
}

export function issueBody(item, runUrl) {
  const lines = [
    `Feed \`${item.id}\` (${item.name}) is ${item.state}.`,
    "",
    `- URL: ${item.url}`,
  ];
  if (item.observed) lines.push(`- Observed: ${item.observed}`);
  if (item.age) lines.push(`- Age: ${item.age}`);
  if (item.limit) lines.push(`- Limit: ${item.limit}`);
  lines.push(`- Detail: ${item.summary}`);
  lines.push(
    "",
    "This scheduled check keeps one open issue per feed. Later runs update this issue while the feed is stale or down. The issue is closed when a later run finds the feed fresh.",
    "",
    "Source: scripts/check-feed-freshness.mjs",
    `Run: ${runUrl}`
  );
  return lines.join("\n");
}

export function recoveryComment(item, runUrl) {
  const lines = [
    `Feed \`${item.id}\` (${item.name}) is fresh again.`,
    "",
    `- URL: ${item.url}`,
  ];
  if (item.observed) lines.push(`- Observed: ${item.observed}`);
  if (item.age) lines.push(`- Age: ${item.age}`);
  if (item.limit) lines.push(`- Limit: ${item.limit}`);
  lines.push(`- Detail: ${item.summary}`, "", `Run: ${runUrl}`);
  return lines.join("\n");
}

export function formatReport(results, checkedAt) {
  const lines = [`Feed freshness ${new Date(checkedAt).toISOString()}`];
  for (const item of results) {
    const mark = item.ok ? "ok  " : "FAIL";
    lines.push(`${mark} ${item.id.padEnd(24)} ${item.state}: ${item.summary}`);
  }
  const bad = results.filter((item) => !item.ok).length;
  lines.push(
    bad === 0
      ? "All feeds are within their limits."
      : `${bad} feed(s) stale or down.`
  );
  return lines.join("\n");
}

export function formatIssuePreview(results, runUrl = "local dry run") {
  const bad = results.filter((item) => !item.ok);
  if (bad.length === 0) return "No issue would be opened.";
  return bad
    .map((item) =>
      [
        `Issue for ${item.id}`,
        `Title: ${issueTitle(item.id)}`,
        "Body:",
        issueBody(item, runUrl),
      ].join("\n")
    )
    .join("\n\n");
}

export function openIssuesByFeed(issues) {
  const map = new Map();
  for (const issue of issues) {
    if (
      typeof issue.title !== "string" ||
      !issue.title.startsWith(ISSUE_TITLE_PREFIX)
    ) {
      continue;
    }
    const id = issue.title.slice(ISSUE_TITLE_PREFIX.length);
    const current = map.get(id);
    if (!current || issue.number < current.number) {
      map.set(id, { number: issue.number });
    }
  }
  return map;
}

export function planIssueActions(results, openById, runUrl) {
  const actions = [];
  for (const item of results) {
    const open = openById.get(item.id);
    if (item.ok) {
      if (open) {
        actions.push({
          type: "close",
          id: item.id,
          number: open.number,
          comment: recoveryComment(item, runUrl),
        });
      }
      continue;
    }
    const body = issueBody(item, runUrl);
    if (open) {
      actions.push({ type: "update", id: item.id, number: open.number, body });
    } else {
      actions.push({
        type: "create",
        id: item.id,
        title: issueTitle(item.id),
        body,
      });
    }
  }
  return actions;
}

export function exitCodeFor(results) {
  return results.some((item) => !item.ok) ? 1 : 0;
}

function defaultGh(args) {
  return new Promise((resolve, reject) => {
    execFile(
      "gh",
      args,
      { maxBuffer: 8 * 1024 * 1024 },
      (error, stdout, stderr) => {
        if (error) {
          const detail = stderr ? `\n${stderr}` : "";
          error.message = `${error.message}${detail}`;
          reject(error);
          return;
        }
        resolve(stdout);
      }
    );
  });
}

export async function syncIssues(results, { repo, runUrl, gh }) {
  const stdout = await gh([
    "issue",
    "list",
    "--repo",
    repo,
    "--state",
    "open",
    "--label",
    "health",
    "--limit",
    "100",
    "--json",
    "number,title",
  ]);
  const actions = planIssueActions(
    results,
    openIssuesByFeed(JSON.parse(stdout)),
    runUrl
  );
  for (const action of actions) {
    if (action.type === "create") {
      await gh([
        "issue",
        "create",
        "--repo",
        repo,
        "--title",
        action.title,
        "--body",
        action.body,
        "--label",
        "health",
        "--label",
        "robustness",
      ]);
    } else if (action.type === "update") {
      await gh([
        "issue",
        "edit",
        String(action.number),
        "--repo",
        repo,
        "--body",
        action.body,
      ]);
    } else if (action.type === "close") {
      await gh([
        "issue",
        "close",
        String(action.number),
        "--repo",
        repo,
        "--comment",
        action.comment,
      ]);
    }
  }
  return actions;
}

function annotate(results) {
  if (process.env.GITHUB_ACTIONS !== "true") return;
  for (const item of results) {
    if (item.ok) continue;
    const title = item.id.replaceAll("%", "%25").replaceAll("\n", "");
    const summary = item.summary
      .replaceAll("%", "%25")
      .replaceAll("\r", "")
      .replaceAll("\n", " ");
    console.log(`::warning title=${title}::${summary}`);
  }
}

async function main() {
  const args = process.argv.slice(2);
  for (const arg of args) {
    if (arg !== "--dry-run" && arg !== "--sync" && arg !== "--json") {
      throw new Error(`Unknown argument ${arg}`);
    }
  }
  if (args.includes("--dry-run") && args.includes("--sync")) {
    throw new Error("Pass either --dry-run or --sync");
  }
  const sync = args.includes("--sync");
  const config = loadConfig();
  const checkedAt = Date.now();
  const results = await checkAll(config, {
    fetchImpl: globalThis.fetch,
    now: () => Date.now(),
    sleep: defaultSleep,
  });
  const runUrl = process.env.FEED_FRESHNESS_RUN_URL || "local dry run";
  if (args.includes("--json")) {
    process.stdout.write(
      `${JSON.stringify({ checkedAt, results }, null, 2)}\n`
    );
  } else {
    process.stdout.write(`${formatReport(results, checkedAt)}\n\n`);
    process.stdout.write(`${formatIssuePreview(results, runUrl)}\n`);
  }
  annotate(results);
  if (sync) {
    const repo = process.env.GITHUB_REPOSITORY;
    const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
    if (!repo || !token) {
      throw new Error(
        "Sync needs GITHUB_REPOSITORY and the built-in GITHUB_TOKEN. This check does not use a repository secret."
      );
    }
    await syncIssues(results, { repo, runUrl, gh: defaultGh });
  }
  process.exitCode = exitCodeFor(results);
}

const isDirect =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirect) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
