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
 * Node's global fetch uses undici's 10 second connect timeout. The
 * 2026-12-02 wind run died with ConnectTimeoutError
 * (api.open-meteo.com:443, timeout: 10000ms) before any batch returned.
 * This client sets a longer socket timeout and retries with backoff.
 */
export const CONNECT_TIMEOUT_MS = 30_000;
export const RESPONSE_TIMEOUT_MS = 60_000;
/** Leave headroom under the published 600 calls per minute. */
const MINUTE_BUDGET = 500;
const MAX_ATTEMPTS = 4;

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
          new Error(`Open-Meteo response timeout after ${responseTimeoutMs}ms`)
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
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        await waitForBudget(coords.length);
        const response = await fetchImpl(url);
        noteRateLimit(response, coords.length);
        if (response.status === 429) {
          const retryAfter = headerNumber(response, "retry-after");
          const waitMs =
            retryAfter !== null ? retryAfter * 1000 + 750 : 15_000 * attempt;
          throw Object.assign(new Error("Open-Meteo HTTP 429"), { waitMs });
        }
        if (!response.ok) throw new Error(`Open-Meteo HTTP ${response.status}`);
        const places = parseOpenMeteoCurrentBody(await response.json());
        if (places.length !== coords.length) {
          throw new Error(
            `Open-Meteo returned ${places.length} of ${coords.length} rows`
          );
        }
        return places;
      } catch (err) {
        lastError = err instanceof Error ? err : lastError;
        const waitMs =
          typeof lastError.waitMs === "number"
            ? lastError.waitMs
            : 1_000 * 2 ** (attempt - 1);
        console.log(
          `Open-Meteo attempt ${attempt}/${MAX_ATTEMPTS} failed: ${lastError.message}`
        );
        if (attempt === MAX_ATTEMPTS) break;
        await sleepImpl(waitMs);
      }
    }
    throw new Error(
      `Open-Meteo failed after ${MAX_ATTEMPTS} attempts: ${lastError.message}`,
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
