/**
 * Time the moments a visitor actually waits on.
 *
 * Desktop is 1440x900 with no throttle. Phone is 390x844, device pixel
 * ratio 2, a 4x CPU slowdown, and Fast 4G. Both use software WebGL.
 * A fresh context starts from an empty cache. Screenshots are not taken
 * here: a city frame on this renderer can sit forever, and that wait would
 * be counted as loading time. Shots are a separate pass.
 *
 * SMOOTH_PROFILE   desk (default) or phone
 * SMOOTH_OUT       directory for the json report
 * SMOOTH_PORT      preview port when SMOOTH_URL is unset (default 4191)
 * SMOOTH_URL       measure this page instead of a local preview
 */
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium, devices } from "@playwright/test";
import { networkConditions } from "./first-globe-stats.mjs";

const PROFILE = process.env.SMOOTH_PROFILE === "phone" ? "phone" : "desk";
const OUT = process.env.SMOOTH_OUT ?? "docs/shots/smooth-loading/before";
const PORT = Number(process.env.SMOOTH_PORT ?? 4191);

function log(line) {
  console.error(line);
}

/** The USGS quake host, compared as a parsed hostname. */
function isUsgsFeed(url) {
  try {
    return new URL(url).hostname === "earthquake.usgs.gov";
  } catch {
    return false;
  }
}

function startPreview(port) {
  if (!existsSync("dist/index.html")) {
    log("smooth: no dist/index.html, running npm run build");
    execFileSync("npm", ["run", "build"], { stdio: "inherit" });
  }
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

function frameReport(samples) {
  if (!samples || samples.length === 0) {
    return { n: 0, medianMs: null, over100: 0, over250: 0, maxMs: null };
  }
  const sorted = [...samples].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 1
      ? sorted[mid]
      : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
  return {
    n: samples.length,
    medianMs: median,
    over100: samples.filter((ms) => ms > 100).length,
    over250: samples.filter((ms) => ms > 250).length,
    maxMs: sorted[sorted.length - 1],
  };
}

async function arm(context) {
  await context.addInitScript(() => {
    window.localStorage.setItem("roamingeye:stories-welcome", "done");
    window.localStorage.setItem("roamingeye:time-hint", "done");
    const frames = [];
    let last = 0;
    let on = false;
    window.__smoothFrames = {
      frames,
      start() {
        frames.length = 0;
        last = 0;
        on = true;
      },
      stop() {
        on = false;
        return frames.slice();
      },
    };
    const tick = (now) => {
      if (on && last) frames.push(Math.round(now - last));
      if (on) last = now;
      if (frames.length > 1200) frames.splice(0, frames.length - 1200);
      window.requestAnimationFrame(tick);
    };
    window.requestAnimationFrame(tick);
  });
}

async function readView(page) {
  return page.evaluate(() => {
    const status = document.getElementById("timeline-status");
    const loader = document.getElementById("loader");
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const alt = Number(hash.get("alt"));
    const lat = Number(hash.get("lat"));
    const busy = [...document.querySelectorAll("[aria-busy='true']")].map(
      (el) =>
        (el.getAttribute("aria-label") || el.textContent || el.tagName)
          .trim()
          .slice(0, 80)
    );
    return {
      curtain: loader ? !loader.classList.contains("is-hidden") : false,
      quality: window.__Q__ ?? "",
      status: status?.textContent?.trim() ?? "",
      busy,
      alt: Number.isFinite(alt) ? alt : null,
      lat: Number.isFinite(lat) ? lat : null,
      readout:
        document.querySelector(".timeline__readout")?.textContent?.trim() ?? "",
    };
  });
}

async function openMapOnPhone(page) {
  if (PROFILE !== "phone") return;
  const collapsed = await page
    .locator("#toolbar")
    .evaluate((el) => el.classList.contains("is-collapsed"));
  if (!collapsed) return;
  await page.locator("#more-button").click();
  await page.locator("#map-overlays-link").click();
}

async function closeMapOnPhone(page) {
  if (PROFILE !== "phone") return;
  const close = page.getByRole("button", { name: "Close map" });
  if (await close.isVisible().catch(() => false)) await close.click();
}

function quietSince(events, since, quietMs, minCount) {
  const mine = events.filter((t) => t >= since);
  if (mine.length < minCount) return null;
  const last = mine[mine.length - 1];
  if (Date.now() - last < quietMs) return null;
  return last - since;
}

async function journey(browser, url) {
  const pixel = devices["Pixel 7"];
  const context =
    PROFILE === "phone"
      ? await browser.newContext({
          userAgent: pixel.userAgent,
          viewport: { width: 390, height: 844 },
          deviceScaleFactor: 2,
          isMobile: true,
          hasTouch: true,
          colorScheme: "dark",
        })
      : await browser.newContext({
          viewport: { width: 1440, height: 900 },
          deviceScaleFactor: 1,
          colorScheme: "dark",
        });
  await arm(context);
  const page = await context.newPage();
  page.setDefaultTimeout(25_000);
  const client = await context.newCDPSession(page);
  await client.send("Network.enable");
  if (PROFILE === "phone") {
    await client.send(
      "Network.emulateNetworkConditions",
      networkConditions("fast4g")
    );
    await client.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  }
  const tileTimes = [];
  const usgsTimes = [];
  client.on("Network.responseReceived", (event) => {
    const req = event.response.url;
    if (/arcgisonline\.com\/.*\/tile\/|gibs.*\.(png|jpg|jpeg)/i.test(req)) {
      tileTimes.push(Date.now());
    }
    if (isUsgsFeed(req)) usgsTimes.push(Date.now());
  });
  const result = { profile: PROFILE, moments: {} };
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const save = () => {
    mkdirSync(OUT, { recursive: true });
    writeFileSync(
      join(OUT, `${PROFILE}.json`),
      JSON.stringify(result, null, 2)
    );
  };

  try {
    const nav = Date.now();
    await page.goto(url, { waitUntil: "commit", timeout: 60_000 });
    await page.waitForFunction(() => window.__smoothFrames, null, {
      timeout: 20_000,
    });
    await page.evaluate(() => window.__smoothFrames.start());
    let curtainMs = null;
    let sharpMs = null;
    const coldSeries = [];
    const coldDeadline = Date.now() + 45_000;
    while (Date.now() < coldDeadline) {
      const view = await readView(page);
      const t = Date.now() - nav;
      coldSeries.push({
        t,
        curtain: view.curtain,
        quality: view.quality,
        status: view.status,
      });
      if (curtainMs == null && !view.curtain) curtainMs = t;
      if (sharpMs == null && view.quality === "sharp") sharpMs = t;
      if (curtainMs != null && sharpMs != null) break;
      await sleep(200);
    }
    const coldFrames = frameReport(
      await page.evaluate(() => window.__smoothFrames.stop())
    );
    result.moments.cold = {
      curtainMs,
      sharpMs,
      frames: coldFrames,
      series: coldSeries.filter((_, i) => i % 2 === 0).slice(0, 30),
      notes: await readView(page),
    };
    log(`cold curtain ${curtainMs} sharp ${sharpMs}`);
    save();
    const box = await page.locator("#globe").boundingBox();
    if (!box) throw new Error("no globe");

    await page.locator(".search__input").fill("Paris");
    const paris = page
      .locator(".search__result-name", { hasText: "Paris" })
      .first();
    await paris.waitFor({ state: "visible", timeout: 25_000 });
    const searchAt = Date.now();
    const tilesBefore = tileTimes.length;
    await page.evaluate(() => window.__smoothFrames.start());
    await paris.click();
    let landedMs = null;
    let photoMs = null;
    const citySeries = [];
    const cityDeadline = Date.now() + 35_000;
    while (Date.now() < cityDeadline) {
      const view = await readView(page);
      const t = Date.now() - searchAt;
      citySeries.push({ t, alt: view.alt, lat: view.lat, status: view.status });
      const nearParis = view.lat != null && Math.abs(view.lat - 48.86) < 1.5;
      const close = view.alt != null && view.alt < 0.35;
      if (landedMs == null && nearParis && close) landedMs = t;
      const quiet = quietSince(tileTimes.slice(tilesBefore), searchAt, 900, 4);
      if (photoMs == null && landedMs != null && quiet != null) photoMs = quiet;
      if (photoMs != null) break;
      await sleep(200);
    }
    const cityTimedOut = photoMs == null;
    if (photoMs == null && landedMs != null) photoMs = Date.now() - searchAt;
    const cityFrames = frameReport(
      await page.evaluate(() => window.__smoothFrames.stop())
    );
    result.moments.city = {
      landedMs,
      photoMs,
      photoTimedOut: cityTimedOut,
      tiles: tileTimes.length - tilesBefore,
      frames: cityFrames,
      series: citySeries.filter((_, i) => i % 2 === 0).slice(0, 40),
      notes: await readView(page),
    };
    log(
      `city landed ${landedMs} photo ${photoMs} tiles ${tileTimes.length - tilesBefore}`
    );
    save();

    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.42);
    const zoomAt = Date.now();
    const zoomTiles = tileTimes.length;
    await page.evaluate(() => window.__smoothFrames.start());
    for (let i = 0; i < 2; i++) {
      await page.mouse.wheel(0, -280);
      await sleep(220);
    }
    let zoomQuiet = null;
    const zoomDeadline = Date.now() + 18_000;
    while (Date.now() < zoomDeadline) {
      const quiet = quietSince(tileTimes.slice(zoomTiles), zoomAt, 800, 2);
      if (quiet != null) {
        zoomQuiet = quiet;
        break;
      }
      if (tileTimes.length === zoomTiles && Date.now() - zoomAt > 2500) {
        zoomQuiet = Date.now() - zoomAt;
        break;
      }
      await sleep(200);
    }
    const zoomFrames = frameReport(
      await page.evaluate(() => window.__smoothFrames.stop())
    );
    result.moments.zoomIn = {
      ms: zoomQuiet,
      tiles: tileTimes.length - zoomTiles,
      frames: zoomFrames,
      notes: await readView(page),
    };
    log(`zoom in ${zoomQuiet} tiles ${tileTimes.length - zoomTiles}`);
    save();

    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.42);
    const outStart = await readView(page);
    const outAt = Date.now();
    const outTiles = tileTimes.length;
    await page.evaluate(() => window.__smoothFrames.start());
    for (let i = 0; i < 4; i++) {
      await page.mouse.wheel(0, 360);
      await sleep(180);
    }
    let outQuiet = null;
    const outDeadline = Date.now() + 20_000;
    while (Date.now() < outDeadline) {
      const view = await readView(page);
      const quiet = quietSince(tileTimes.slice(outTiles), outAt, 800, 1);
      const rose =
        view.alt != null &&
        outStart.alt != null &&
        view.alt > outStart.alt * 1.4;
      const wide = view.alt != null && view.alt > 0.4;
      if (
        (quiet != null && (wide || rose)) ||
        ((wide || rose) &&
          Date.now() - outAt > 3000 &&
          tileTimes.length === outTiles)
      ) {
        outQuiet = Date.now() - outAt;
        break;
      }
      await sleep(200);
    }
    const outFrames = frameReport(
      await page.evaluate(() => window.__smoothFrames.stop())
    );
    result.moments.zoomOut = {
      ms: outQuiet,
      tiles: tileTimes.length - outTiles,
      frames: outFrames,
      notes: await readView(page),
    };
    log(`zoom out ${outQuiet} from ${outStart.alt}`);
    save();

    await openMapOnPhone(page);
    const layerButton = page.locator(
      ".view-card[data-layer='lst'] .view-card__open"
    );
    const nextCards = page.getByRole("button", { name: "More pictures" });
    for (let i = 0; i < 3; i++) {
      if (await layerButton.isVisible({ timeout: 4_000 }).catch(() => false))
        break;
      if (!(await nextCards.isVisible({ timeout: 4_000 }).catch(() => false)))
        break;
      await nextCards.click();
      await sleep(200);
    }
    await layerButton.waitFor({ state: "visible", timeout: 12_000 });
    const layerAt = Date.now();
    const layerTiles = tileTimes.length;
    await page.evaluate(() => window.__smoothFrames.start());
    await layerButton.click();
    await closeMapOnPhone(page);
    let layerMs = null;
    const layerDeadline = Date.now() + 20_000;
    let sawLoading = false;
    while (Date.now() < layerDeadline) {
      const view = await readView(page);
      if (/Loading imagery/i.test(view.status)) sawLoading = true;
      const hashLayer = await page.evaluate(() =>
        new URLSearchParams(window.location.hash.replace(/^#/, "")).get("layer")
      );
      const quiet = quietSince(tileTimes.slice(layerTiles), layerAt, 700, 1);
      const switched = hashLayer === "lst";
      if (
        switched &&
        view.quality === "sharp" &&
        !/Loading imagery/i.test(view.status)
      ) {
        layerMs = Date.now() - layerAt;
        break;
      }
      if (switched && quiet != null && !/Loading imagery/i.test(view.status)) {
        layerMs = Date.now() - layerAt;
        break;
      }
      if (switched && !sawLoading && Date.now() - layerAt > 1500) {
        layerMs = Date.now() - layerAt;
        break;
      }
      await sleep(200);
    }
    const layerTimedOut = layerMs == null;
    if (layerMs == null) layerMs = Date.now() - layerAt;
    const layerFrames = frameReport(
      await page.evaluate(() => window.__smoothFrames.stop())
    );
    result.moments.layer = {
      ms: layerMs,
      timedOut: layerTimedOut,
      sawLoading,
      tiles: tileTimes.length - layerTiles,
      frames: layerFrames,
      notes: await readView(page),
    };
    log(`layer ${layerMs} loading ${sawLoading}`);
    save();

    await openMapOnPhone(page);
    const liveSummary = page.locator(".toolbar__fold--live > summary");
    if (await liveSummary.isVisible({ timeout: 4_000 }).catch(() => false)) {
      await liveSummary.click();
    }
    const quakes = page.getByRole("button", { name: /Earthquakes/ }).first();
    await quakes.waitFor({ state: "visible", timeout: 12_000 });
    const liveAt = Date.now();
    const usgsBefore = usgsTimes.length;
    await page.evaluate(() => window.__smoothFrames.start());
    await quakes.click();
    await closeMapOnPhone(page);
    let feedMs = null;
    const liveDeadline = Date.now() + 25_000;
    while (Date.now() < liveDeadline) {
      if (usgsTimes.length > usgsBefore) {
        feedMs = usgsTimes[usgsBefore] - liveAt;
        break;
      }
      await sleep(200);
    }
    const liveFrames = frameReport(
      await page.evaluate(() => window.__smoothFrames.stop())
    );
    result.moments.live = {
      ms: feedMs,
      frames: liveFrames,
      notes: await readView(page),
    };
    log(`live ${result.moments.live.ms}`);
    save();

    const beforeRead = (await readView(page)).readout;
    const playAt = Date.now();
    await page.evaluate(() => window.__smoothFrames.start());
    const played = await page.evaluate(() => {
      const button = document.querySelector(".timeline__play");
      if (!(button instanceof window.HTMLButtonElement)) return false;
      button.click();
      return true;
    });
    await sleep(4000);
    const playFrames = frameReport(
      await page.evaluate(() => window.__smoothFrames.stop())
    );
    const after = await readView(page);
    result.moments.play = {
      ms: Date.now() - playAt,
      clicked: played,
      from: beforeRead,
      to: after.readout,
      status: after.status,
      frames: playFrames,
    };
    log(`play ${played} ${beforeRead} -> ${after.readout}`);
    save();
    await page.evaluate(() => {
      const button = document.querySelector(".timeline__play");
      if (
        button instanceof window.HTMLButtonElement &&
        button.classList.contains("is-playing")
      ) {
        button.click();
      }
    });

    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.42);
    const backAt = Date.now();
    const backTiles = tileTimes.length;
    await page.evaluate(() => window.__smoothFrames.start());
    for (let i = 0; i < 8; i++) {
      await page.mouse.wheel(0, 400);
      await sleep(140);
    }
    let backMs = null;
    const backDeadline = Date.now() + 18_000;
    while (Date.now() < backDeadline) {
      const view = await readView(page);
      const wide = view.alt != null && view.alt > 1.2;
      const quiet = quietSince(tileTimes.slice(backTiles), backAt, 700, 1);
      if (wide && (quiet != null || tileTimes.length === backTiles)) {
        backMs = Date.now() - backAt;
        break;
      }
      if (wide && Date.now() - backAt > 2500) {
        backMs = Date.now() - backAt;
        break;
      }
      await sleep(200);
    }
    const backFrames = frameReport(
      await page.evaluate(() => window.__smoothFrames.stop())
    );
    result.moments.return = {
      ms: backMs,
      tiles: tileTimes.length - backTiles,
      frames: backFrames,
      notes: await readView(page),
    };
    log(`return ${backMs}`);
    save();
    return result;
  } catch (err) {
    result.error = err instanceof Error ? err.message : String(err);
    save();
    throw err;
  } finally {
    await context.close();
  }
}

async function phoneSession(browser) {
  const pixel = devices["Pixel 7"];
  const context = await browser.newContext({
    userAgent: pixel.userAgent,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    colorScheme: "dark",
  });
  await arm(context);
  const page = await context.newPage();
  page.setDefaultTimeout(12_000);
  const client = await context.newCDPSession(page);
  await client.send("Network.enable");
  await client.send(
    "Network.emulateNetworkConditions",
    networkConditions("fast4g")
  );
  await client.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const tileTimes = [];
  const usgsTimes = [];
  client.on("Network.responseReceived", (event) => {
    const req = event.response.url;
    if (/arcgisonline\.com\/.*\/tile\/|gibs.*\.(png|jpg|jpeg)/i.test(req)) {
      tileTimes.push(Date.now());
    }
    if (isUsgsFeed(req)) usgsTimes.push(Date.now());
  });
  return { context, page, tileTimes, usgsTimes };
}

/**
 * Phone moments each get a fresh page. One long visit locks software WebGL
 * and the next query never returns, so a later moment would be lost.
 */
async function phoneJourney(browser, url) {
  const only = (process.env.SMOOTH_ONLY ?? "")
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean);
  const priorPath = join(OUT, "phone.json");
  let result = { profile: "phone", split: true, moments: {} };
  if (only.length > 0 && existsSync(priorPath)) {
    try {
      result = JSON.parse(readFileSync(priorPath, "utf8"));
    } catch {
      result = { profile: "phone", split: true, moments: {} };
    }
  }
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const save = () => {
    mkdirSync(OUT, { recursive: true });
    writeFileSync(join(OUT, "phone.json"), JSON.stringify(result, null, 2));
  };
  const wheel = (page, delta) =>
    page.evaluate((dy) => {
      document.querySelector("#globe")?.dispatchEvent(
        new window.WheelEvent("wheel", {
          deltaY: dy,
          bubbles: true,
          cancelable: true,
        })
      );
    }, delta);

  async function moment(name, limitMs, fn) {
    if (only.length > 0 && !only.includes(name)) return;
    const session = await phoneSession(browser);
    let timer;
    const hung = new Promise((_, reject) => {
      timer = setTimeout(() => {
        session.context.close().catch(() => {});
        reject(new Error(`${name} hung`));
      }, limitMs);
    });
    try {
      await Promise.race([fn(session), hung]);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      result.moments[name] = {
        ...(result.moments[name] ?? {}),
        error: message,
      };
      log(`${name} error ${message}`);
    } finally {
      clearTimeout(timer);
      await session.context.close().catch(() => {});
      save();
    }
  }

  await moment("cold", 55_000, async ({ page }) => {
    const nav = Date.now();
    await page.goto(url, { waitUntil: "commit", timeout: 60_000 });
    await page.waitForFunction(() => window.__smoothFrames, null, {
      timeout: 15_000,
    });
    await page.evaluate(() => window.__smoothFrames.start());
    let curtainMs = null;
    let sharpMs = null;
    const deadline = Date.now() + 40_000;
    while (Date.now() < deadline) {
      const view = await readView(page);
      const t = Date.now() - nav;
      if (curtainMs == null && !view.curtain) curtainMs = t;
      if (sharpMs == null && view.quality === "sharp") sharpMs = t;
      if (curtainMs != null && sharpMs != null) break;
      await sleep(250);
    }
    const frames = frameReport(
      await page.evaluate(() => window.__smoothFrames.stop())
    );
    result.moments.cold = {
      curtainMs,
      sharpMs,
      frames,
      notes: await readView(page),
    };
    log(`cold curtain ${curtainMs} sharp ${sharpMs}`);
  });

  await moment("city", 70_000, async ({ page, tileTimes }) => {
    await page.goto(url, { waitUntil: "commit", timeout: 60_000 });
    await page.waitForFunction(
      () => {
        const loader = document.getElementById("loader");
        return loader && loader.classList.contains("is-hidden");
      },
      null,
      { timeout: 30_000 }
    );
    await page.locator(".search__input").fill("Paris");
    const paris = page
      .locator(".search__result-name", { hasText: "Paris" })
      .first();
    await paris.waitFor({ state: "visible", timeout: 25_000 });
    let searchAt = 0;
    const samples = [];
    page.on("console", (msg) => {
      const text = msg.text();
      if (!text.startsWith("HASH ") || searchAt === 0) return;
      const hash = new URLSearchParams(text.slice(5).replace(/^#/, ""));
      const alt = Number(hash.get("alt"));
      const lat = Number(hash.get("lat"));
      samples.push({ t: Date.now() - searchAt, alt, lat });
    });
    await page.evaluate(() => {
      window.setInterval(() => {
        console.error(`HASH ${window.location.hash}`);
      }, 400);
    });
    searchAt = Date.now();
    const tilesBefore = tileTimes.length;
    await paris.click();
    let landedMs = null;
    let photoMs = null;
    const deadline = Date.now() + 35_000;
    while (Date.now() < deadline) {
      const last = samples[samples.length - 1];
      if (
        landedMs == null &&
        last &&
        Number.isFinite(last.lat) &&
        Math.abs(last.lat - 48.86) < 1.5 &&
        Number.isFinite(last.alt) &&
        last.alt < 0.35
      ) {
        landedMs = last.t;
      }
      const quiet = quietSince(tileTimes.slice(tilesBefore), searchAt, 900, 4);
      if (landedMs != null && quiet != null) {
        photoMs = quiet;
        break;
      }
      await sleep(250);
    }
    const photoTimedOut = photoMs == null;
    if (photoMs == null && landedMs != null) photoMs = Date.now() - searchAt;
    result.moments.city = {
      landedMs,
      photoMs,
      photoTimedOut,
      tiles: tileTimes.length - tilesBefore,
      lastSample: samples[samples.length - 1] ?? null,
      sampleCount: samples.length,
    };
    log(
      `city landed ${landedMs} photo ${photoMs} tiles ${tileTimes.length - tilesBefore}`
    );
  });

  await moment("zoom", 55_000, async ({ page, tileTimes }) => {
    await page.goto(`${url}#lat=48.86&lon=2.35&alt=0.25`, {
      waitUntil: "domcontentloaded",
      timeout: 60_000,
    });
    await sleep(4000);
    const zoomAt = Date.now();
    const zoomTiles = tileTimes.length;
    await page.evaluate(() => window.__smoothFrames.start());
    for (let i = 0; i < 2; i++) {
      await wheel(page, -280);
      await sleep(250);
    }
    let zoomQuiet = null;
    const zoomDeadline = Date.now() + 16_000;
    while (Date.now() < zoomDeadline) {
      const quiet = quietSince(tileTimes.slice(zoomTiles), zoomAt, 800, 2);
      if (quiet != null) {
        zoomQuiet = quiet;
        break;
      }
      if (tileTimes.length === zoomTiles && Date.now() - zoomAt > 2500) {
        zoomQuiet = Date.now() - zoomAt;
        break;
      }
      await sleep(250);
    }
    const zoomFrames = frameReport(
      await page.evaluate(() => window.__smoothFrames.stop())
    );
    const outStart = await readView(page);
    const outAt = Date.now();
    const outTiles = tileTimes.length;
    await page.evaluate(() => window.__smoothFrames.start());
    for (let i = 0; i < 4; i++) {
      await wheel(page, 360);
      await sleep(200);
    }
    let outQuiet = null;
    const outDeadline = Date.now() + 16_000;
    while (Date.now() < outDeadline) {
      const view = await readView(page);
      const rose =
        view.alt != null &&
        outStart.alt != null &&
        view.alt > outStart.alt * 1.4;
      const wide = view.alt != null && view.alt > 0.4;
      const quiet = quietSince(tileTimes.slice(outTiles), outAt, 800, 1);
      if (
        (quiet != null && (wide || rose)) ||
        ((wide || rose) && Date.now() - outAt > 2500)
      ) {
        outQuiet = Date.now() - outAt;
        break;
      }
      await sleep(250);
    }
    const outFrames = frameReport(
      await page.evaluate(() => window.__smoothFrames.stop())
    );
    result.moments.zoomIn = {
      ms: zoomQuiet,
      tiles: outTiles - zoomTiles,
      frames: zoomFrames,
    };
    result.moments.zoomOut = {
      ms: outQuiet,
      fromAlt: outStart.alt,
      tiles: tileTimes.length - outTiles,
      frames: outFrames,
      notes: await readView(page),
    };
    log(`zoom in ${zoomQuiet} out ${outQuiet}`);
  });

  await moment("layer", 50_000, async ({ page, tileTimes }) => {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60_000 });
    await page.waitForFunction(
      () => {
        const loader = document.getElementById("loader");
        return loader && loader.classList.contains("is-hidden");
      },
      null,
      { timeout: 25_000 }
    );
    await openMapOnPhone(page);
    const layerButton = page.locator(
      ".view-card[data-layer='lst'] .view-card__open"
    );
    const nextCards = page.getByRole("button", { name: "More pictures" });
    for (let i = 0; i < 4; i++) {
      if (await layerButton.isVisible({ timeout: 3_000 }).catch(() => false))
        break;
      if (!(await nextCards.isVisible({ timeout: 3_000 }).catch(() => false)))
        break;
      await nextCards.click();
      await sleep(200);
    }
    await layerButton.click({ timeout: 8_000 });
    const layerAt = Date.now();
    const layerTiles = tileTimes.length;
    await page.evaluate(() => window.__smoothFrames.start());
    await closeMapOnPhone(page);
    let layerMs = null;
    let sawLoading = false;
    const deadline = Date.now() + 20_000;
    while (Date.now() < deadline) {
      const view = await readView(page);
      if (/Loading imagery/i.test(view.status)) sawLoading = true;
      const hashLayer = await page.evaluate(() =>
        new URLSearchParams(window.location.hash.replace(/^#/, "")).get("layer")
      );
      const quiet = quietSince(tileTimes.slice(layerTiles), layerAt, 700, 1);
      const switched = hashLayer === "lst";
      if (
        switched &&
        (view.quality === "sharp" || quiet != null) &&
        !/Loading imagery/i.test(view.status)
      ) {
        layerMs = Date.now() - layerAt;
        break;
      }
      if (switched && !sawLoading && Date.now() - layerAt > 1500) {
        layerMs = Date.now() - layerAt;
        break;
      }
      await sleep(250);
    }
    const timedOut = layerMs == null;
    if (layerMs == null) layerMs = Date.now() - layerAt;
    result.moments.layer = {
      ms: layerMs,
      timedOut,
      sawLoading,
      tiles: tileTimes.length - layerTiles,
      frames: frameReport(
        await page.evaluate(() => window.__smoothFrames.stop())
      ),
      notes: await readView(page),
    };
    log(`layer ${layerMs} loading ${sawLoading}`);
  });

  await moment("live", 45_000, async ({ page, usgsTimes }) => {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60_000 });
    await page.waitForFunction(
      () => {
        const loader = document.getElementById("loader");
        return loader && loader.classList.contains("is-hidden");
      },
      null,
      { timeout: 25_000 }
    );
    await openMapOnPhone(page);
    const liveSummary = page.locator(".toolbar__fold--live > summary");
    if (await liveSummary.isVisible({ timeout: 4_000 }).catch(() => false)) {
      await liveSummary.click();
    }
    const quakes = page.getByRole("button", { name: /Earthquakes/ }).first();
    await quakes.click({ timeout: 8_000 });
    const liveAt = Date.now();
    const before = usgsTimes.length;
    await page.evaluate(() => window.__smoothFrames.start());
    await closeMapOnPhone(page);
    let feedMs = null;
    const deadline = Date.now() + 20_000;
    while (Date.now() < deadline) {
      if (usgsTimes.length > before) {
        feedMs = usgsTimes[before] - liveAt;
        break;
      }
      await sleep(200);
    }
    result.moments.live = {
      ms: feedMs,
      frames: frameReport(
        await page.evaluate(() => window.__smoothFrames.stop())
      ),
      notes: await readView(page),
    };
    log(`live ${feedMs}`);
  });

  await moment("play", 40_000, async ({ page }) => {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60_000 });
    await page.waitForFunction(
      () => document.querySelector(".timeline__play"),
      null,
      {
        timeout: 20_000,
      }
    );
    const beforeRead = (await readView(page)).readout;
    const playAt = Date.now();
    await page.evaluate(() => window.__smoothFrames.start());
    const played = await page.evaluate(() => {
      const button = document.querySelector(".timeline__play");
      if (!(button instanceof window.HTMLButtonElement)) return false;
      button.click();
      return true;
    });
    await sleep(4000);
    const after = await readView(page);
    result.moments.play = {
      ms: Date.now() - playAt,
      clicked: played,
      from: beforeRead,
      to: after.readout,
      status: after.status,
      frames: frameReport(
        await page.evaluate(() => window.__smoothFrames.stop())
      ),
    };
    log(`play ${played} ${beforeRead} -> ${after.readout}`);
  });

  await moment("return", 45_000, async ({ page, tileTimes }) => {
    await page.goto(`${url}#lat=48.86&lon=2.35&alt=0.2`, {
      waitUntil: "domcontentloaded",
      timeout: 60_000,
    });
    await sleep(2500);
    const backAt = Date.now();
    const backTiles = tileTimes.length;
    await page.evaluate(() => window.__smoothFrames.start());
    for (let i = 0; i < 8; i++) {
      await wheel(page, 400);
      await sleep(150);
    }
    let backMs = null;
    const deadline = Date.now() + 16_000;
    while (Date.now() < deadline) {
      const view = await readView(page);
      if (view.alt != null && view.alt > 1.2) {
        backMs = Date.now() - backAt;
        break;
      }
      await sleep(250);
    }
    result.moments.return = {
      ms: backMs,
      tiles: tileTimes.length - backTiles,
      frames: frameReport(
        await page.evaluate(() => window.__smoothFrames.stop())
      ),
      notes: await readView(page),
    };
    log(`return ${backMs}`);
  });

  return result;
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  let url = process.env.SMOOTH_URL ?? "";
  const preview = url ? null : startPreview(PORT);
  const browser = await chromium.launch({
    args: [
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
    ],
  });
  try {
    if (preview) url = await preview.url;
    log(`smooth: ${PROFILE} ${url}`);
    const result =
      PROFILE === "phone"
        ? await phoneJourney(browser, url)
        : await journey(browser, url);
    const file = join(OUT, `${PROFILE}.json`);
    writeFileSync(file, JSON.stringify(result, null, 2));
    const m = result.moments;
    console.log(
      JSON.stringify({
        profile: PROFILE,
        file,
        coldCurtain: m.cold?.curtainMs ?? null,
        coldSharp: m.cold?.sharpMs ?? null,
        cityLanded: m.city?.landedMs ?? null,
        cityPhoto: m.city?.photoMs ?? null,
        zoomIn: m.zoomIn?.ms ?? null,
        zoomOut: m.zoomOut?.ms ?? null,
        layer: m.layer?.ms ?? null,
        live: m.live?.ms ?? null,
        playFrom: m.play?.from ?? "",
        playTo: m.play?.to ?? "",
        return: m.return?.ms ?? null,
      })
    );
  } finally {
    await browser.close();
    preview?.stop();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
