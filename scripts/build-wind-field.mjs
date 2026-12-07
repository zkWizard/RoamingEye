import { mkdirSync, writeFileSync } from "node:fs";
import https from "node:https";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  GLOBAL_WIND_GRID,
  OPEN_METEO_BATCH,
  WIND_SCALE,
  encodeWindField,
  fillWindArrays,
  gridCoordinates,
  openMeteoCurrentUrl,
  parseOpenMeteoCurrentBody,
} from "../src/live/wind/field.ts";

/**
 * Node's global fetch uses undici's 10 second connect timeout. The scheduled
 * run on 2026-12-02 (actions/runs/46800618099) died with ConnectTimeoutError
 * (api.open-meteo.com:443, timeout: 10000ms) before any batch returned.
 * This client waits longer for the socket. A connect timeout, other network
 * error, HTTP 429, or HTTP 5xx is tried up to 3 times. The waits are 10s
 * then 30s, or Retry-After when that header is present. A successful
 * response is not requested again.
 */
export const CONNECT_TIMEOUT_MS = 30_000;
export const RESPONSE_TIMEOUT_MS = 60_000;
/** Leave headroom under the published 600 calls per minute. */
const MINUTE_BUDGET = 500;
/** First try plus two retries. A clean response returns on the first try. */
export const OPEN_METEO_MAX_ATTEMPTS = 3;
/** Wait before the second try, then before the third. */
export const OPEN_METEO_RETRY_DELAYS_MS = [10_000, 30_000];
/**
 * Cap on Retry-After. Two minutes covers Open-Meteo's 60 second window
 * without letting a bad header stall the nightly job.
 */
export const OPEN_METEO_RETRY_AFTER_CAP_MS = 120_000;

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function chunks(items, size) {
  const out = [];
  for (let i = 0; i < items.length; i += size)
    out.push(items.slice(i, i + size));
  return out;
}

function sleep(ms) {
  return new Promise((resolveSleep) => setTimeout(resolveSleep, ms));
}

/**
 * HTTPS fetch with an explicit socket timeout. `global fetch` cannot raise
 * undici's 10 second connect timeout without an extra dependency, and this
 * workflow does not install npm packages.
 */
export function fetchOpenMeteo(url, timeouts = {}) {
  const connectTimeoutMs = timeouts.connectTimeoutMs ?? CONNECT_TIMEOUT_MS;
  const responseTimeoutMs = timeouts.responseTimeoutMs ?? RESPONSE_TIMEOUT_MS;
  return new Promise((resolve, reject) => {
    let settled = false;
    let timer;
    const fail = (err) => {
      if (settled) return;
      settled = true;
      globalThis.clearTimeout(timer);
      reject(err);
    };
    const req = https.get(url, (res) => {
      const chunks = [];
      timer = setTimeout(() => {
        req.destroy(
          Object.assign(
            new Error(
              `Open-Meteo response timeout after ${responseTimeoutMs}ms`
            ),
            { code: "UND_ERR_BODY_TIMEOUT" }
          )
        );
      }, responseTimeoutMs);
      res.on("data", (chunk) => chunks.push(chunk));
      res.on("end", () => {
        globalThis.clearTimeout(timer);
        if (settled) return;
        settled = true;
        const body = Buffer.concat(chunks).toString("utf8");
        const status = res.statusCode ?? 0;
        resolve({
          ok: status >= 200 && status < 300,
          status,
          headers: {
            get(name) {
              const value = res.headers[String(name).toLowerCase()];
              if (Array.isArray(value)) return value.join(", ");
              return value ?? null;
            },
          },
          async json() {
            return JSON.parse(body);
          },
        });
      });
    });
    req.setTimeout(connectTimeoutMs, () => {
      req.destroy(
        Object.assign(
          new Error(`Open-Meteo connect timeout after ${connectTimeoutMs}ms`),
          { code: "UND_ERR_CONNECT_TIMEOUT" }
        )
      );
    });
    req.on("error", fail);
  });
}

function headerNumber(response, name) {
  const raw = response.headers.get(name);
  if (raw === null) return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

const RETRYABLE_NETWORK_CODES = new Set([
  "ECONNRESET",
  "ECONNREFUSED",
  "ECONNABORTED",
  "ENOTFOUND",
  "EAI_AGAIN",
  "ETIMEDOUT",
  "EPIPE",
  "ENETUNREACH",
  "EHOSTUNREACH",
  "UND_ERR_CONNECT_TIMEOUT",
  "UND_ERR_HEADERS_TIMEOUT",
  "UND_ERR_BODY_TIMEOUT",
  "UND_ERR_SOCKET",
]);

function failureChain(error) {
  const chain = [];
  let current = error;
  for (let depth = 0; current && depth < 4; depth++) {
    chain.push(current);
    current = current.cause;
  }
  return chain;
}

/**
 * True for a connect timeout, a socket or DNS failure, HTTP 429, or HTTP 5xx.
 * A 4xx other than 408/429, and a body the parser cannot use, are final.
 */
export function isRetryableOpenMeteoFailure(error) {
  if (!error || typeof error !== "object") return false;
  if (typeof error.status === "number") {
    return (
      error.status === 408 ||
      error.status === 429 ||
      (error.status >= 500 && error.status <= 599)
    );
  }
  for (const item of failureChain(error)) {
    if (
      typeof item.code === "string" &&
      RETRYABLE_NETWORK_CODES.has(item.code)
    ) {
      return true;
    }
    if (item.name === "ConnectTimeoutError") return true;
    const message = item instanceof Error ? item.message : "";
    if (/timeout/i.test(message)) return true;
    if (/fetch failed|socket hang up|network error/i.test(message)) {
      return true;
    }
  }
  return false;
}

function parseRetryAfterMs(header, now) {
  if (header == null) return null;
  const trimmed = String(header).trim();
  if (!trimmed) return null;
  if (/^\d+$/.test(trimmed)) return Number(trimmed) * 1000;
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) return null;
  return Math.max(0, date - now);
}

/**
 * Delay before the next try. `failedAttempt` is 1 for the first failure.
 * A usable Retry-After header replaces the 10s / 30s schedule.
 */
export function openMeteoRetryDelayMs(
  failedAttempt,
  retryAfterHeader,
  now = Date.now()
) {
  const index = Math.max(0, failedAttempt - 1);
  const fallback =
    OPEN_METEO_RETRY_DELAYS_MS[index] ??
    OPEN_METEO_RETRY_DELAYS_MS[OPEN_METEO_RETRY_DELAYS_MS.length - 1];
  const headerDelay = parseRetryAfterMs(retryAfterHeader, now);
  if (headerDelay === null) return { ms: fallback, source: "backoff" };
  if (headerDelay > OPEN_METEO_RETRY_AFTER_CAP_MS) {
    return {
      ms: OPEN_METEO_RETRY_AFTER_CAP_MS,
      source: "retry-after",
      cappedFromMs: headerDelay,
    };
  }
  return { ms: headerDelay, source: "retry-after" };
}

/**
 * A short fixed reason for the retry log. The remote error text stays on
 * the thrown error, and is not written here, so a newline in it cannot
 * forge a log line.
 */
function openMeteoLogReason(error) {
  const status =
    error && typeof error.status === "number" ? error.status : null;
  if (status === 408) return "HTTP 408";
  if (status === 429) return "HTTP 429";
  if (typeof status === "number" && status >= 500 && status <= 599) {
    return "HTTP 5xx";
  }
  const code = error && typeof error.code === "string" ? error.code : "";
  if (
    code === "UND_ERR_CONNECT_TIMEOUT" ||
    code === "ETIMEDOUT" ||
    code === "UND_ERR_HEADERS_TIMEOUT" ||
    code === "UND_ERR_BODY_TIMEOUT"
  ) {
    return "timeout";
  }
  if (
    RETRYABLE_NETWORK_CODES.has(code) ||
    (error && error.name === "ConnectTimeoutError")
  ) {
    return "network";
  }
  const message = error instanceof Error ? error.message : "";
  if (/timeout/i.test(message)) return "timeout";
  if (/fetch failed|socket hang up|network error/i.test(message))
    return "network";
  return "request failed";
}

export function formatOpenMeteoRetryLog(attempt, maxAttempts, error, delay) {
  const reason = openMeteoLogReason(error);
  if (attempt >= maxAttempts) {
    return `Open-Meteo attempt ${attempt} of ${maxAttempts} failed (${reason}). No retries left.`;
  }
  const when =
    delay.ms === 0 ? "immediately" : `in ${Math.round(delay.ms / 1000)}s`;
  if (delay.source === "retry-after" && delay.cappedFromMs != null) {
    const asked = Math.round(delay.cappedFromMs / 1000);
    return `Open-Meteo attempt ${attempt} of ${maxAttempts} failed (${reason}). Retrying ${when} (Retry-After ${asked}s, capped).`;
  }
  if (delay.source === "retry-after") {
    return `Open-Meteo attempt ${attempt} of ${maxAttempts} failed (${reason}). Retrying ${when} (Retry-After).`;
  }
  return `Open-Meteo attempt ${attempt} of ${maxAttempts} failed (${reason}). Retrying ${when}.`;
}

function openMeteoHttpError(response) {
  return Object.assign(new Error(`Open-Meteo HTTP ${response.status}`), {
    status: response.status,
    retryAfter: response.headers.get("retry-after") ?? undefined,
  });
}

/**
 * Fetch a global grid and encode it the same way the browser decodes it.
 * `fetchImpl` is injectable so tests can skip the network.
 */
export async function buildWindField(
  fetchImpl = fetchOpenMeteo,
  grid = GLOBAL_WIND_GRID,
  options = {}
) {
  const sleepImpl = options.sleep ?? sleep;
  let spentInWindow = 0;
  let windowStart = Date.now();
  let serverRemaining = MINUTE_BUDGET;
  let serverReset = 0;
  let serverWindow = 60;

  async function waitForBudget(cost) {
    const now = Date.now();
    if (now - windowStart >= 60_000) {
      windowStart = now;
      spentInWindow = 0;
    }
    const overLocal = spentInWindow + cost > MINUTE_BUDGET;
    const overServer = serverWindow === 60 && serverRemaining < cost;
    if (overLocal || overServer) {
      const untilReset =
        serverReset > now / 1000 ? (serverReset - now / 1000) * 1000 : 0;
      const untilLocal = 60_000 - (now - windowStart);
      const waitMs = Math.max(1000, untilReset, untilLocal) + 750;
      console.log(
        `Open-Meteo budget spent ${spentInWindow}, remaining ${serverRemaining}, waiting ${Math.ceil(waitMs / 1000)}s`
      );
      await sleepImpl(waitMs);
      windowStart = Date.now();
      spentInWindow = 0;
      serverRemaining = MINUTE_BUDGET;
    }
    spentInWindow += cost;
  }

  function noteRateLimit(response, fallbackCost) {
    const cost = headerNumber(response, "x-ratelimit-cost");
    if (cost !== null && cost > fallbackCost) {
      spentInWindow += cost - fallbackCost;
    }
    const remaining = headerNumber(response, "x-ratelimit-remaining");
    const reset = headerNumber(response, "x-ratelimit-reset");
    const windowSec = headerNumber(response, "x-ratelimit-window");
    if (remaining !== null) serverRemaining = remaining;
    if (reset !== null) serverReset = reset;
    if (windowSec !== null) serverWindow = windowSec;
  }

  async function fetchBatch(coords) {
    const url = openMeteoCurrentUrl(coords);
    let lastError = new Error("Open-Meteo request failed");
    for (let attempt = 1; attempt <= OPEN_METEO_MAX_ATTEMPTS; attempt++) {
      try {
        // Each try, including a retry, spends this batch against the
        // minute budget from PR #1278. Success returns and is not sent again.
        await waitForBudget(coords.length);
        const response = await fetchImpl(url);
        noteRateLimit(response, coords.length);
        if (!response.ok) throw openMeteoHttpError(response);
        const places = parseOpenMeteoCurrentBody(await response.json());
        if (places.length !== coords.length) {
          throw new Error(
            `Open-Meteo returned ${places.length} of ${coords.length} rows`
          );
        }
        return places;
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
        if (!isRetryableOpenMeteoFailure(lastError)) throw lastError;
        const delay = openMeteoRetryDelayMs(attempt, lastError.retryAfter);
        console.log(
          formatOpenMeteoRetryLog(
            attempt,
            OPEN_METEO_MAX_ATTEMPTS,
            lastError,
            delay
          )
        );
        if (attempt === OPEN_METEO_MAX_ATTEMPTS) break;
        await sleepImpl(delay.ms);
      }
    }
    throw new Error(
      `Open-Meteo failed after ${OPEN_METEO_MAX_ATTEMPTS} attempts: ${lastError.message}`,
      { cause: lastError }
    );
  }

  const coords = gridCoordinates(grid);
  const places = [];
  const batches = chunks(coords, OPEN_METEO_BATCH);
  for (let i = 0; i < batches.length; i++) {
    places.push(...(await fetchBatch(batches[i])));
    if (batches.length > 1) {
      console.log(
        `wind batch ${i + 1}/${batches.length} (${places.length} cells, minute spent ${spentInWindow})`
      );
    }
    if (i < batches.length - 1) await sleepImpl(150);
  }
  const filled = fillWindArrays(grid, places);
  if (filled.missing > coords.length * 0.05) {
    throw new Error(
      `Wind field is missing ${filled.missing} of ${coords.length} cells`
    );
  }
  return encodeWindField(
    { ...grid, time: filled.time, source: "open-meteo", scale: WIND_SCALE },
    filled.u,
    filled.v,
    filled.t
  );
}

export async function writeWindField(
  directory = resolve(root, "public/data/wind")
) {
  const { header, buffer } = await buildWindField();
  mkdirSync(directory, { recursive: true });
  writeFileSync(resolve(directory, "latest.bin"), Buffer.from(buffer));
  writeFileSync(
    resolve(directory, "latest.json"),
    `${JSON.stringify(header, null, 2)}\n`
  );
  return header;
}

const invoked =
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (invoked) {
  const header = await writeWindField();
  console.log(
    `wind field ${header.time} ${header.nLat}x${header.nLon} -> public/data/wind/latest.bin`
  );
}
