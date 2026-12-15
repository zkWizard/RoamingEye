// Live Review 16 of https://roamingeye.org. Docs evidence only.
// One browser per shot: a screenshot wedges SwiftShader for later pages.
// JPEGs are written from PNG so a light button face survives.
//
//   node scripts/capture-live-review-16.mjs
//   ONLY=japan,credit node scripts/capture-live-review-16.mjs
//   FORCE=1 ONLY=phone-japan node scripts/capture-live-review-16.mjs
import { chromium } from "@playwright/test";
import { execFile } from "node:child_process";
import { appendFileSync, existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const LIVE = process.env.LIVE_URL ?? "https://roamingeye.org";
const outDir = "docs/live-review-16";
const notesPath = "/tmp/live-review-16-notes.jsonl";
const only = (process.env.ONLY ?? "all")
  .split(",")
  .map((part) => part.trim())
  .filter(Boolean);
const force = process.env.FORCE === "1";
const workers = Number(process.env.WORKERS ?? "2");

const glArgs = [
  "--use-gl=angle",
  "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader",
  "--disable-features=CDPScreenshotNewSurface",
];

const DESK = { tag: "desk", width: 1440, height: 900, phone: false };
const PHONE = { tag: "phone", width: 390, height: 844, phone: true };

// Search frames. The camera hash is the oblique city a search lands on.
// Opening the hash skips the search click, which wedges SwiftShader.
const PARIS =
  "#layer=ndvi&t=2026-11&lat=48.66733&lon=2.35300&alt=-0.005054&pitch=55.0&place=48.8581%2C2.3530%2C48.8481%2C48.8681%2C2.3430%2C2.3630%2C%2CParis&q=Paris";
const TOKYO =
  "#layer=ndvi&t=2026-11&lat=35.50485&lon=139.74950&alt=-0.004301&pitch=55.0&place=35.6870%2C139.7495%2C35.6770%2C35.6970%2C139.7395%2C139.7595%2C%2CTokyo&q=Tokyo";
const JAPAN = "#lat=36.5&lon=138.2&alt=0.38";
const WIDE = "#lat=0&lon=-160&alt=2.6";

await mkdir(outDir, { recursive: true });

function wanted(name) {
  if (only.length === 0 || only.includes("all")) return true;
  return only.some((part) => name.includes(part));
}

function note(row) {
  const line = JSON.stringify(row);
  appendFileSync(notesPath, `${line}\n`);
  console.log("NOTE", line.slice(0, 900));
}

async function saveJpeg(page, name, city) {
  if (!city) {
    // A corner of the canvas is still the globe, and that paints a place
    // tip. Rest the pointer on the search field instead.
    const search = page.locator(".search__input").first();
    const box = await search.boundingBox().catch(() => null);
    if (box) {
      await page.mouse.move(
        box.x + Math.min(24, box.width / 2),
        box.y + box.height / 2
      );
    }
  }
  const png = `/tmp/lr16-${name}.png`;
  const file = `${outDir}/${name}.jpg`;
  await page.screenshot({
    path: png,
    type: "png",
    animations: city ? "allow" : "disabled",
    timeout: city ? 60_000 : 25_000,
  });
  await execFileAsync("python3", [
    "-c",
    "from PIL import Image\n" +
      "Image.open(" +
      JSON.stringify(png) +
      ").convert('RGB').save(" +
      JSON.stringify(file) +
      ", quality=80, optimize=True)\n",
  ]);
  console.log("SHOT", file);
}

async function boot(page, { theme, hash, hideCards, holdCity }) {
  await page.addInitScript(
    ({ theme: mode, hideCards: hide, holdCity: hold }) => {
      try {
        window.localStorage.setItem("roamingeye:stories-welcome", "done");
        window.localStorage.setItem("roamingeye:time-hint", "done");
        window.localStorage.setItem("roamingeye:theme", mode);
      } catch {
        /* a blocked store still gets the theme attribute below */
      }
      if (hide) {
        const css =
          ".place-insights,.near-here,#hover-tooltip{display:none !important}";
        const attach = () => {
          if (document.getElementById("lr16-hide")) return;
          const style = document.createElement("style");
          style.id = "lr16-hide";
          style.textContent = css;
          (document.head || document.documentElement).appendChild(style);
        };
        if (document.head) attach();
        else document.addEventListener("DOMContentLoaded", attach);
      }
      if (hold) {
        window.__armHold = () => {
          window.requestAnimationFrame = () => 0;
        };
        // A desktop city that is still drawing never returns a screenshot.
        // Stop the loop once the photo has had time to arrive.
        const arm = window.setInterval(() => {
          if (window.performance.now() < 16000) return;
          window.clearInterval(arm);
          window.__armHold();
          window.__held = true;
          window.console.error("HELD " + window.location.hash.slice(0, 140));
        }, 400);
      }
    },
    { theme, hideCards: hideCards === true, holdCity: holdCity === true }
  );
  const target = hash ? new URL(hash, `${LIVE}/`) : new URL("/", `${LIVE}/`);
  await page.goto(target.href, {
    waitUntil: "domcontentloaded",
    timeout: 90_000,
  });
  await page.waitForFunction(
    () => {
      const loader = document.querySelector("#loader");
      return (
        window.__APP_READY__ === true &&
        !!loader &&
        loader.classList.contains("is-hidden")
      );
    },
    null,
    { timeout: 90_000 }
  );
  await page.evaluate((mode) => {
    document.documentElement.setAttribute("data-theme", mode);
    document.getElementById("time-hint")?.setAttribute("hidden", "");
  }, theme);
  if (hideCards) {
    await page.addStyleTag({
      content:
        ".place-insights,.near-here,#hover-tooltip{display:none !important}",
    });
  }
  await page
    .waitForFunction(() => document.fonts.status === "loaded", null, {
      timeout: 4_000,
    })
    .catch(() => {});
  const skip = page.locator("#intro-skip");
  if (await skip.isVisible().catch(() => false)) await skip.click();
}

async function openDock(page) {
  const collapsed = await page
    .evaluate(() =>
      document.querySelector("#controls")?.classList.contains("is-collapsed")
    )
    .catch(() => true);
  if (!collapsed) return "already-open";
  await page.locator("#hud-collapse").click({ timeout: 8_000 });
  await page.waitForTimeout(600);
  return "opened";
}

function shotName(view, name, theme) {
  const themeBit = theme === "light" ? "-light" : "";
  return `${view.tag}-${name}${themeBit}`;
}

const shots = [];

function add(view, name, theme, extra) {
  shots.push({
    name: shotName(view, name, theme),
    view,
    theme,
    hash: "",
    settle: 8000,
    hideCards: false,
    holdCity: false,
    waitFor: "",
    openDock: false,
    deadline: 110_000,
    run: async () => {},
    ...extra,
  });
}

for (const theme of ["dark", "light"]) {
  for (const view of [DESK, PHONE]) {
    add(view, "home", theme, { settle: 10000 });
  }
}

add(DESK, "wide", "dark", { hash: WIDE, settle: 12000 });
add(PHONE, "wide", "dark", { hash: WIDE, settle: 12000 });

for (const theme of ["dark", "light"]) {
  for (const view of [DESK, PHONE]) {
    add(view, "japan", theme, {
      hash: JAPAN,
      settle: 0,
      waitFor: "gibs",
      deadline: 140_000,
    });
  }
}

add(DESK, "paris", "dark", {
  hash: PARIS,
  hideCards: true,
  holdCity: true,
  settle: 0,
  waitFor: "esri",
  deadline: 140_000,
});
add(PHONE, "paris", "dark", {
  hash: PARIS,
  hideCards: true,
  holdCity: false,
  settle: 0,
  waitFor: "esri",
  deadline: 140_000,
});

for (const theme of ["dark", "light"]) {
  add(PHONE, "credit", theme, {
    hash: PARIS,
    hideCards: true,
    settle: 0,
    waitFor: "esri",
    openDock: true,
    deadline: 140_000,
  });
}

add(DESK, "tokyo", "dark", {
  hash: TOKYO,
  hideCards: true,
  holdCity: true,
  settle: 0,
  waitFor: "esri",
  deadline: 140_000,
});
add(PHONE, "tokyo", "dark", {
  hash: TOKYO,
  hideCards: true,
  settle: 0,
  waitFor: "esri",
  deadline: 140_000,
});

function overlaps(a, b) {
  if (!a || !b || a.w < 1 || b.w < 1) return false;
  return (
    a.x < b.x + b.w - 1 &&
    a.x + a.w > b.x + 1 &&
    a.y < b.y + b.h - 1 &&
    a.y + a.h > b.y + 1
  );
}

async function waitKind(page, tiles, kind, minCount) {
  const started = Date.now();
  let quietSince = Date.now();
  let last = 0;
  while (Date.now() - started < 50_000) {
    const count = tiles.filter(
      (tile) => tile.kind === kind && tile.status === 200
    ).length;
    if (count !== last) {
      last = count;
      quietSince = Date.now();
    }
    const quiet = Date.now() - quietSince > 4000;
    if (count >= minCount && quiet) return count;
    if (count >= minCount && Date.now() - started > 28_000) return count;
    await page.waitForTimeout(500);
  }
  return last;
}

async function readFacts(page) {
  return page.evaluate(() => {
    const clean = (value) => (value ?? "").replace(/\s+/g, " ").trim();
    const text = (sel) => clean(document.querySelector(sel)?.textContent ?? "");
    const boxOf = (el) => {
      if (!el || typeof el.getBoundingClientRect !== "function") return null;
      const rect = el.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return null;
      return {
        x: Math.round(rect.x),
        y: Math.round(rect.y),
        w: Math.round(rect.width),
        h: Math.round(rect.height),
      };
    };
    const wordsOf = (el) => {
      if (!el || typeof el.getBoundingClientRect !== "function") return null;
      const range = document.createRange();
      range.selectNodeContents(el);
      const rect = range.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return null;
      return {
        x: Math.round(rect.x),
        y: Math.round(rect.y),
        w: Math.round(rect.width),
        h: Math.round(rect.height),
      };
    };
    const labels = [...document.querySelectorAll(".city-cartography__label")]
      .filter((el) => !el.hidden && el.getClientRects().length > 0)
      .slice(0, 16)
      .map((el) => clean(el.textContent));
    const tilt = document.querySelector(".tilt-dock__3d");
    return {
      script:
        document.querySelector('script[type="module"]')?.getAttribute("src") ??
        "",
      hash: window.location.hash.slice(0, 180),
      theme: document.documentElement.dataset.theme ?? "",
      pill: text(".layer-selector__current").slice(0, 80),
      provenance: text("#provenance").slice(0, 180),
      legend: text(".legend__photo").slice(0, 160),
      collapsed:
        document
          .querySelector("#controls")
          ?.classList.contains("is-collapsed") === true,
      tilt: tilt?.getAttribute("aria-pressed") ?? "",
      labels,
      creditWords: wordsOf(document.querySelector("#provenance")),
      info: boxOf(document.querySelector("#hud-info")),
    };
  });
}

async function runOne(spec) {
  const file = `${outDir}/${spec.name}.jpg`;
  if (!force && existsSync(file)) {
    console.log("SKIP", spec.name);
    return;
  }
  const browser = await chromium.launch({ args: glArgs });
  const errors = [];
  const cap = setTimeout(() => {
    browser.close().catch(() => {});
  }, spec.deadline ?? 110_000);
  try {
    const context = await browser.newContext({
      viewport: { width: spec.view.width, height: spec.view.height },
      deviceScaleFactor: 1,
      colorScheme: spec.theme,
      hasTouch: spec.view.phone,
      isMobile: spec.view.phone,
    });
    const page = await context.newPage();
    page.setDefaultTimeout(20_000);
    const tiles = [];
    page.on("response", (res) => {
      const url = res.url();
      const kind = /arcgisonline|arcgis/i.test(url)
        ? "esri"
        : /earthdata|gibs|nasa\.gov/i.test(url)
          ? "gibs"
          : "";
      if (!kind) return;
      tiles.push({ status: res.status(), kind });
    });
    page.on("pageerror", (err) => errors.push(String(err).slice(0, 240)));
    let held = false;
    page.on("console", (msg) => {
      if (msg.text().includes("HELD")) held = true;
    });
    const hash = spec.hash.includes("&place=")
      ? spec.hash.replace(/&place=[^&]*/, "")
      : spec.hash;
    await boot(page, { ...spec, hash });
    let tileCount = 0;
    if (spec.waitFor === "gibs")
      tileCount = await waitKind(page, tiles, "gibs", 8);
    if (spec.waitFor === "esri" && !spec.holdCity) {
      await page
        .waitForFunction(
          () =>
            (document.querySelector("#provenance")?.textContent ?? "").includes(
              "Esri"
            ),
          null,
          { timeout: 40_000 }
        )
        .catch(() => {});
      tileCount = tiles.filter(
        (tile) => tile.kind === "esri" && tile.status === 200
      ).length;
      await page.waitForTimeout(6000);
    }
    if (spec.holdCity) {
      const started = Date.now();
      while (!held && Date.now() - started < 30_000) {
        await page.waitForTimeout(400);
      }
      note({ name: spec.name, held });
      tileCount = tiles.filter(
        (tile) => tile.kind === "esri" && tile.status === 200
      ).length;
      await page.waitForTimeout(400);
    }
    if (spec.settle) await page.waitForTimeout(spec.settle);
    if (spec.waitFor === "gibs") await page.waitForTimeout(8000);
    if (spec.openDock)
      await openDock(page).catch((err) =>
        note({
          name: spec.name,
          dock: String(err).slice(0, 160),
        })
      );
    await spec.run(page);
    if (spec.holdCity) {
      await page.evaluate(() => {
        if (typeof window.__armHold === "function") window.__armHold();
      });
      await page.waitForTimeout(400);
    }
    await saveJpeg(
      page,
      spec.name,
      spec.holdCity === true || spec.waitFor === "esri"
    );
    const pending = readFacts(page).catch((err) => ({
      facts: "failed",
      detail: String(err).slice(0, 160),
    }));
    const facts = await Promise.race([
      pending,
      new Promise((resolve) => {
        setTimeout(() => resolve({ facts: "timeout" }), 8_000);
      }),
    ]);
    const creditOverlap =
      facts && facts.creditWords && facts.info
        ? overlaps(facts.creditWords, facts.info)
        : null;
    note({
      name: spec.name,
      errors,
      waited: spec.waitFor,
      tileCount,
      esriOk: tiles.filter(
        (tile) => tile.kind === "esri" && tile.status === 200
      ).length,
      gibsOk: tiles.filter(
        (tile) => tile.kind === "gibs" && tile.status === 200
      ).length,
      creditOverlap,
      ...facts,
    });
  } finally {
    globalThis.clearTimeout(cap);
    await browser.close().catch(() => {});
  }
}

const queue = shots.filter((spec) => wanted(spec.name));
console.log(`live-review-16: ${queue.length} shots, ${workers} at a time`);
let cursor = 0;
async function worker() {
  while (cursor < queue.length) {
    const index = cursor;
    cursor += 1;
    const spec = queue[index];
    try {
      await runOne(spec);
    } catch (err) {
      note({
        name: spec.name,
        error: err instanceof Error ? err.message : String(err),
      });
      console.error(
        "FAIL",
        spec.name,
        err instanceof Error ? err.message : err
      );
    }
  }
}
await Promise.all(Array.from({ length: Math.max(1, workers) }, () => worker()));
console.log("live-review-16: done");
