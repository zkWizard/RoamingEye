/**
 * Median time until the loading curtain hides, on a cold phone load.
 *
 * Viewport 390x844 at device pixel ratio 2, touch, software WebGL, a 4x CPU
 * slowdown, and the Fast 4G profile from docs/speed-dec7-preview. Each run
 * is a new browser context with the HTTP cache off. The clock starts at
 * navigation and stops when #loader gains is-hidden (the fade after that is
 * 0.6 s and is not included). Default 7 runs.
 *
 * Prints LOOP_SCORE_PHONE=<median> for scripts/loop-scorecard.mjs.
 *
 * FIRST_GLOBE_URL    measure this page instead of a local preview of dist/
 * FIRST_GLOBE_RUNS   integer from 5 to 10 (default 7)
 * FIRST_GLOBE_CPU    CPU slowdown from 1 to 10 (default 4)
 * FIRST_GLOBE_NET    fast4g (default) or off
 * FIRST_GLOBE_PORT   preview port when no URL is set (default 4183)
 */
import { execFileSync, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium, devices } from "@playwright/test";
import {
  PHONE_VIEW,
  formatCurtain,
  median,
  networkConditions,
  parseCpuRate,
  parseRunCount,
} from "./first-globe-stats.mjs";

function isDirectRun() {
  const entry = process.argv[1];
  if (!entry) return false;
  return import.meta.url === pathToFileURL(entry).href;
}

function log(line) {
  console.error(line);
}

/**
 * Watch #loader until the app marks the curtain hidden. Installed before
 * page scripts, so the mark is the class change itself. Old builds have no
 * mark of their own; this observer supplies one.
 */
async function armCurtainWatch(context) {
  await context.addInitScript(() => {
    const name = "roamingeye-curtain";
    const perf = window.performance;
    const Observer = window.MutationObserver;
    function mark() {
      if (perf.getEntriesByName(name).length > 0) return;
      perf.mark(name);
    }
    function watch(loader) {
      if (loader.classList.contains("is-hidden")) {
        mark();
        return;
      }
      const obs = new Observer(() => {
        if (!loader.classList.contains("is-hidden")) return;
        mark();
        obs.disconnect();
      });
      obs.observe(loader, { attributes: true, attributeFilter: ["class"] });
    }
    function find() {
      const loader = document.getElementById("loader");
      if (!loader) return false;
      watch(loader);
      return true;
    }
    // The document element is not a node yet when this runs, so observe
    // the document. DOMContentLoaded covers a loader that appears with
    // the class already set.
    const root = new Observer(() => {
      if (find()) root.disconnect();
    });
    root.observe(document, { childList: true, subtree: true });
    document.addEventListener("DOMContentLoaded", () => {
      find();
    });
  });
}

function trackLoads(client) {
  const urls = new Map();
  const start = new Map();
  let docStart = null;
  const done = [];
  client.on("Network.requestWillBeSent", (event) => {
    if (docStart == null && event.type === "Document")
      docStart = event.timestamp;
    urls.set(event.requestId, event.request.url);
    start.set(event.requestId, event.timestamp);
  });
  client.on("Network.loadingFinished", (event) => {
    const began = start.get(event.requestId);
    if (docStart == null || began == null) return;
    done.push({
      url: urls.get(event.requestId) ?? "",
      startMs: (began - docStart) * 1000,
      endMs: (event.timestamp - docStart) * 1000,
    });
  });
  return {
    imageEndMs() {
      const gibs = done.filter((row) =>
        row.url.includes("gibs.earthdata.nasa.gov")
      );
      if (gibs.length === 0) return null;
      return Math.min(...gibs.map((row) => row.endMs));
    },
    // Scripts that started before the curtain. A chunk imported as the
    // curtain lifts is not part of the wait.
    scriptEndMs(curtainMs) {
      const scripts = done.filter(
        (row) =>
          /\/assets\/[^/?#]+\.js/.test(row.url) && row.startMs < curtainMs
      );
      if (scripts.length === 0) return null;
      return Math.max(...scripts.map((row) => row.endMs));
    },
  };
}

async function oneLoad(browser, url, cpuRate, net) {
  const pixel = devices["Pixel 7"];
  const context = await browser.newContext({
    userAgent: pixel.userAgent,
    viewport: { width: PHONE_VIEW.width, height: PHONE_VIEW.height },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    colorScheme: "dark",
  });
  await armCurtainWatch(context);
  const page = await context.newPage();
  const client = await context.newCDPSession(page);
  await client.send("Network.enable");
  await client.send("Network.setCacheDisabled", { cacheDisabled: true });
  if (net) await client.send("Network.emulateNetworkConditions", net);
  await client.send("Emulation.setCPUThrottlingRate", { rate: cpuRate });
  const loads = trackLoads(client);
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  try {
    await page.goto(url, { waitUntil: "commit", timeout: 45_000 });
    await page.waitForFunction(
      () =>
        window.performance.getEntriesByName("roamingeye-curtain").length > 0,
      null,
      { timeout: 45_000 }
    );
    const detail = await page.evaluate(() => {
      const mark = window.performance.getEntriesByName("roamingeye-curtain")[0];
      const script = document.querySelector('script[type="module"]');
      return {
        curtainMs: mark ? mark.startTime : null,
        asset: script ? script.getAttribute("src") : "",
      };
    });
    if (!Number.isFinite(detail.curtainMs)) {
      throw new Error("curtain mark had no time");
    }
    // Let the last network event land. The curtain time is already marked.
    await new Promise((resolve) => setTimeout(resolve, 100));
    return {
      curtainMs: detail.curtainMs,
      asset: detail.asset ?? "",
      imageEndMs: loads.imageEndMs(),
      scriptEndMs: loads.scriptEndMs(detail.curtainMs),
      errors,
    };
  } finally {
    await context.close();
  }
}

function startPreview(port) {
  if (!existsSync("dist/index.html")) {
    log("first-globe: no dist/index.html, running npm run build");
    execFileSync("npm", ["run", "build"], { stdio: "inherit" });
  }
  // vite's package exports do not expose bin/vite.js, so resolve it from
  // the installed package instead of require.resolve.
  const viteBin = join(process.cwd(), "node_modules", "vite", "bin", "vite.js");
  const child = spawn(
    process.execPath,
    [
      viteBin,
      "preview",
      "--port",
      String(port),
      "--strictPort",
      "--host",
      "127.0.0.1",
    ],
    { stdio: ["ignore", "pipe", "pipe"] }
  );
  let buffer = "";
  child.stdout.on("data", (chunk) => {
    buffer += chunk;
  });
  child.stderr.on("data", (chunk) => {
    buffer += chunk;
  });
  const url = `http://127.0.0.1:${port}/`;
  const ready = (async () => {
    const deadline = Date.now() + 30_000;
    while (Date.now() < deadline) {
      if (child.exitCode != null) {
        throw new Error(`preview exited early\n${buffer}`);
      }
      try {
        const res = await fetch(url);
        if (res.ok) return url;
      } catch {
        // Not listening yet.
      }
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    throw new Error(`preview did not start\n${buffer}`);
  })();
  return {
    url: ready,
    stop() {
      if (child.exitCode == null) child.kill("SIGTERM");
    },
  };
}

function fmtMs(ms) {
  return ms == null ? "n/a" : formatCurtain(ms);
}

export async function measureFirstGlobe(options = {}) {
  const runs = options.runs ?? parseRunCount(process.env.FIRST_GLOBE_RUNS);
  const cpuRate = options.cpuRate ?? parseCpuRate(process.env.FIRST_GLOBE_CPU);
  const net =
    options.net === undefined
      ? networkConditions(process.env.FIRST_GLOBE_NET)
      : options.net;
  const port = Number(process.env.FIRST_GLOBE_PORT ?? 4183);
  let url = options.url ?? process.env.FIRST_GLOBE_URL ?? "";
  const preview = url ? null : startPreview(port);
  let browser = null;
  const samples = [];
  let failed = null;
  try {
    if (preview) url = await preview.url;
    browser = await chromium.launch({
      args: [
        "--use-gl=angle",
        "--use-angle=swiftshader",
        "--enable-unsafe-swiftshader",
      ],
    });
    log(
      `first-globe: ${runs} cold loads at ${PHONE_VIEW.width}x${PHONE_VIEW.height}, ` +
        `CPU ${cpuRate}x, net ${net ? "fast4g" : "off"}, ${url}`
    );
    for (let i = 1; i <= runs; i++) {
      const sample = await oneLoad(browser, url, cpuRate, net);
      samples.push(sample);
      log(
        `first-globe run ${i}/${runs}: curtain ${formatCurtain(sample.curtainMs)} ` +
          `(image ${fmtMs(sample.imageEndMs)}, scripts ${fmtMs(sample.scriptEndMs)})`
      );
      if (sample.errors.length > 0) {
        log(`first-globe run ${i} page error: ${sample.errors[0]}`);
      }
    }
  } catch (err) {
    failed = err;
  } finally {
    await browser?.close();
    preview?.stop();
  }
  if (failed) throw failed;
  const curtains = samples.map((sample) => sample.curtainMs);
  const mid = median(curtains);
  const label = formatCurtain(mid);
  const images = samples
    .map((sample) => sample.imageEndMs)
    .filter((ms) => ms != null);
  const scripts = samples
    .map((sample) => sample.scriptEndMs)
    .filter((ms) => ms != null);
  const summary = {
    label,
    medianMs: mid,
    minMs: Math.min(...curtains),
    maxMs: Math.max(...curtains),
    samplesMs: curtains,
    imageMedianMs: images.length > 0 ? median(images) : null,
    scriptMedianMs: scripts.length > 0 ? median(scripts) : null,
    asset: samples.find((sample) => sample.asset)?.asset ?? "",
    cpuRate,
    net: net ? "fast4g" : "off",
    runs,
  };
  return summary;
}

async function main() {
  const summary = await measureFirstGlobe();
  const line =
    `first-globe: median ${summary.label} of ${summary.runs} ` +
    `(min ${formatCurtain(summary.minMs)}, max ${formatCurtain(summary.maxMs)}, ` +
    `image ${fmtMs(summary.imageMedianMs)}, scripts ${fmtMs(summary.scriptMedianMs)})`;
  console.log(line);
  console.log(`LOOP_SCORE_PHONE=${summary.label}`);
  console.log(`FIRST_GLOBE_JSON=${JSON.stringify(summary)}`);
}

if (isDirectRun()) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
