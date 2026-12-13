// Live Review 15 of https://roamingeye.org. Docs evidence only.
// One browser per shot: a screenshot wedges SwiftShader for later pages.
// JPEGs are written from PNG so a light button face survives.
//
//   node scripts/capture-live-review-15.mjs
//   ONLY=home,paris node scripts/capture-live-review-15.mjs
//   FORCE=1 ONLY=desk-paris node scripts/capture-live-review-15.mjs
import { chromium } from "@playwright/test";
import { execFile } from "node:child_process";
import { appendFileSync, existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const LIVE = process.env.LIVE_URL ?? "https://roamingeye.org";
const outDir = "docs/live-review-15";
const notesPath = "/tmp/live-review-15-notes.jsonl";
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
];

const DESK = { tag: "desk", width: 1440, height: 900, phone: false };
const PHONE = { tag: "phone", width: 390, height: 844, phone: true };

// Search result links. Opening the hash skips the search click, which
// wedges SwiftShader. These are the oblique city frames a search lands on.
const CITIES = {
  paris: {
    hash: "#layer=ndvi&t=2026-11&lat=48.66733&lon=2.35300&alt=-0.005054&pitch=55.0&place=48.8581%2C2.3530%2C48.8481%2C48.8681%2C2.3430%2C2.3630%2C%2CParis&q=Paris",
  },
  tokyo: {
    hash: "#layer=ndvi&t=2026-11&lat=35.50485&lon=139.74950&alt=-0.004301&pitch=55.0&place=35.6870%2C139.7495%2C35.6770%2C35.6970%2C139.7395%2C139.7595%2C%2CTokyo&q=Tokyo",
  },
  newyork: {
    hash: "#layer=ndvi&t=2026-11&lat=40.53141&lon=-73.99570&alt=-0.004583&pitch=55.0&place=40.7216%2C-73.9957%2C40.7116%2C40.7316%2C-74.0057%2C-73.9857%2C%2CNew+York&q=New+York",
  },
};

const AMAZON = "#layer=ndvi&t=2026-11&lat=-3.40&lon=-62.00&alt=0.85";

await mkdir(outDir, { recursive: true });

function wanted(name) {
  if (only.length === 0 || only.includes("all")) return true;
  return only.some((part) => name.includes(part));
}

function note(row) {
  const line = JSON.stringify(row);
  appendFileSync(notesPath, `${line}\n`);
  console.log("NOTE", line.slice(0, 700));
}

async function saveJpeg(page, name, city) {
  if (!city) await page.mouse.move(2, 2).catch(() => {});
  const png = `/tmp/lr15-${name}.png`;
  const file = `${outDir}/${name}.jpg`;
  await page.screenshot({
    path: png,
    type: "png",
    // A city loop never goes idle. Waiting for animations to finish is what
    // makes the city screenshot time out.
    animations: city ? "allow" : "disabled",
    timeout: city ? 60_000 : 20_000,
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
        const style = document.createElement("style");
        style.textContent =
          ".place-insights,.near-here,#hover-tooltip{display:none !important}";
        document.documentElement.appendChild(style);
      }
      if (hold) {
        const orig = window.requestAnimationFrame.bind(window);
        let armedAt = 0;
        let close = 0;
        window.requestAnimationFrame = (cb) =>
          orig((time) => {
            cb(time);
            const loader = document.getElementById("loader");
            const ready = !!loader && loader.classList.contains("is-hidden");
            if (!ready) return;
            if (!armedAt) armedAt = window.performance.now();
            // Let the satellite tiles paint, then stop the loop so the
            // screenshot can return. A city that is still drawing never does.
            if (window.performance.now() - armedAt < 14000) return;
            const hashNow = window.location.hash;
            if (
              hashNow.indexOf("pitch=") !== -1 &&
              hashNow.indexOf("alt=-") !== -1
            ) {
              close += 1;
            }
            if (close >= 4) window.requestAnimationFrame = () => 0;
          });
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
  await page
    .waitForFunction(() => document.fonts.status === "loaded", null, {
      timeout: 4_000,
    })
    .catch(() => {});
  const skip = page.locator("#intro-skip");
  if (await skip.isVisible().catch(() => false)) await skip.click();
}

async function openMore(page) {
  const menu = page.locator("#more-menu");
  if (await menu.isVisible().catch(() => false)) return;
  await page.locator("#more-button").click();
  await menu.waitFor({ state: "visible", timeout: 10_000 });
}

async function openDock(page) {
  const collapsed = await page
    .evaluate(() =>
      document.querySelector("#controls")?.classList.contains("is-collapsed")
    )
    .catch(() => true);
  if (!collapsed) return "already-open";
  await page.locator("#hud-collapse").click({ timeout: 6_000 });
  await page.waitForTimeout(500);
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
    settle: 4000,
    hideCards: false,
    holdCity: false,
    deadline: 100_000,
    run: async () => {},
    ...extra,
  });
}

for (const theme of ["dark", "light"]) {
  for (const view of [DESK, PHONE]) {
    add(view, "home", theme, { settle: 5000 });
  }
}

add(PHONE, "dock", "light", {
  settle: 2500,
  run: async (page) => {
    await openDock(page);
  },
});

for (const id of ["paris", "tokyo", "newyork"]) {
  add(DESK, id, "dark", {
    hash: CITIES[id].hash,
    hideCards: true,
    holdCity: true,
    settle: 18000,
    deadline: 120_000,
  });
}

add(PHONE, "paris", "dark", {
  hash: CITIES.paris.hash,
  hideCards: true,
  holdCity: true,
  settle: 18000,
  deadline: 120_000,
});

add(PHONE, "paris", "light", {
  hash: CITIES.paris.hash,
  hideCards: true,
  holdCity: true,
  settle: 18000,
  deadline: 120_000,
  run: async (page) => {
    await openDock(page).catch(() => {});
  },
});

async function waitToday(page) {
  const started = Date.now();
  let tiles = 0;
  const onResponse = (res) => {
    if (res.url().includes("CorrectedReflectance_TrueColor") && res.ok()) {
      tiles += 1;
    }
  };
  page.on("response", onResponse);
  while (tiles < 8 && Date.now() - started < 28_000) {
    await page.waitForTimeout(500);
  }
  page.off("response", onResponse);
  await page.waitForTimeout(12_000);
}

add(DESK, "north", "dark", {
  hash: "#lat=84&lon=12&alt=1.35&pitch=20&hdg=0&do=layer:today-earth",
  settle: 0,
  deadline: 140_000,
  run: waitToday,
});
add(PHONE, "north", "dark", {
  hash: "#lat=84&lon=12&alt=0.8&pitch=18&hdg=0&do=layer:today-earth",
  settle: 0,
  deadline: 140_000,
  run: waitToday,
});
add(DESK, "dateline", "dark", {
  hash: "#lat=70&lon=180&alt=1.25&pitch=36&hdg=0&do=layer:today-earth",
  settle: 0,
  deadline: 140_000,
  run: waitToday,
});
add(PHONE, "dateline", "dark", {
  hash: "#lat=76&lon=180&alt=0.9&pitch=34&hdg=0&do=layer:today-earth",
  settle: 0,
  deadline: 140_000,
  run: waitToday,
});

add(DESK, "compare", "dark", {
  hash: "#lat=28&lon=-90&alt=1.7&pitch=12",
  settle: 4000,
  deadline: 90_000,
  run: async (page) => {
    const button = page.locator(".compare-button");
    await button.waitFor({ state: "visible", timeout: 20_000 });
    await button.click();
    await page
      .waitForFunction(
        () =>
          (
            document.querySelector("#compare-divider")?.textContent ?? ""
          ).includes("Now"),
        null,
        { timeout: 20_000 }
      )
      .catch(() => {});
    await page.waitForTimeout(3500);
  },
});

add(PHONE, "fires", "dark", {
  hash: "#lat=2&lon=22&alt=2.05&pitch=18&hdg=0&do=layer:fires",
  settle: 1500,
  run: async (page) => {
    await page
      .waitForFunction(
        () =>
          (
            document.querySelector(".legend__photo")?.textContent ?? ""
          ).includes("easy to see"),
        null,
        { timeout: 25_000 }
      )
      .catch(() => {});
    await page.waitForTimeout(1500);
  },
});
add(PHONE, "fires", "light", {
  hash: "#lat=2&lon=22&alt=2.05&pitch=18&hdg=0&do=layer:fires",
  settle: 1500,
  run: async (page) => {
    await page
      .waitForFunction(
        () =>
          (
            document.querySelector(".legend__photo")?.textContent ?? ""
          ).includes("easy to see"),
        null,
        { timeout: 25_000 }
      )
      .catch(() => {});
    await page.waitForTimeout(1500);
  },
});

async function shareView(page, phone) {
  if (phone) await openMore(page);
  const button = page.locator(".share-button");
  await button.waitFor({ state: "visible", timeout: 20_000 });
  await button.click();
  await page
    .waitForFunction(
      () => {
        const toast = document.querySelector(".share-toast");
        const label =
          document.querySelector(".share-button__label")?.textContent ?? "";
        const toastOn =
          !!toast &&
          !toast.hidden &&
          (toast.textContent ?? "").includes("copied");
        return label.includes("copied") || toastOn;
      },
      null,
      { timeout: 8_000 }
    )
    .catch(() => {});
  await page.waitForTimeout(400);
}

add(PHONE, "share", "dark", {
  settle: 2000,
  run: (page) => shareView(page, true),
});
add(PHONE, "share", "light", {
  settle: 2000,
  run: (page) => shareView(page, true),
});

async function armDraw(page, phone) {
  if (phone) await openMore(page);
  await page.locator(".draw-button").click();
  await page.waitForFunction(
    () =>
      document.querySelector(".draw-button")?.getAttribute("aria-pressed") ===
      "true",
    null,
    { timeout: 15_000 }
  );
}

async function dragBox(page, phone) {
  const canvas = page.locator("#globe");
  const box = await canvas.boundingBox();
  if (!box) throw new Error("globe has no box");
  const cx = box.x + box.width * (phone ? 0.55 : 0.48);
  const cy = box.y + box.height * 0.46;
  const dx = Math.min(box.width, box.height) * (phone ? 0.18 : 0.1);
  const dy = Math.min(box.width, box.height) * (phone ? 0.1 : 0.07);
  await page.mouse.move(cx - dx, cy - dy);
  await page.mouse.down();
  await page.mouse.move(cx + dx, cy + dy, { steps: 8 });
  await page.mouse.up();
  await page.locator(".probe.is-open").waitFor({
    state: "visible",
    timeout: 20_000,
  });
}

async function waitChart(page, label) {
  const status = page.locator(".probe__status");
  const started = Date.now();
  let last = "";
  while (Date.now() - started < 360_000) {
    const text = ((await status.textContent().catch(() => "")) ?? "").trim();
    if (text !== last) {
      console.log(
        `${label} ${Math.round((Date.now() - started) / 1000)}s ${text.slice(0, 220)}`
      );
      last = text;
    }
    if (/\d+ months \(/.test(text) && /Low /.test(text)) return text;
    await page.waitForTimeout(1500);
  }
  throw new Error(`chart did not finish: ${last.slice(0, 180)}`);
}

function addChart(view) {
  add(view, "chart", "dark", {
    hash: AMAZON,
    settle: 1500,
    deadline: 420_000,
    run: async (page) => {
      await armDraw(page, view.phone);
      await dragBox(page, view.phone);
      const text = await waitChart(page, shotName(view, "chart", "dark"));
      note({ name: `${shotName(view, "chart", "dark")}-status`, text });
      const downloads = await page
        .locator(".probe__download")
        .evaluateAll((nodes) =>
          nodes.map((node) => {
            const rect = node.getBoundingClientRect();
            return {
              text: (node.textContent ?? "").trim(),
              x: Math.round(rect.x),
              y: Math.round(rect.y),
              w: Math.round(rect.width),
              h: Math.round(rect.height),
              bottom: Math.round(rect.bottom),
            };
          })
        )
        .catch(() => []);
      note({
        name: `${shotName(view, "chart", "dark")}-csv`,
        downloads,
        viewport: view.height,
      });
    },
  });
}

addChart(DESK);
addChart(PHONE);

async function readFacts(page) {
  return page.evaluate(() => {
    const clean = (value) => (value ?? "").replace(/\s+/g, " ").trim();
    const text = (sel) => clean(document.querySelector(sel)?.textContent ?? "");
    const boxOf = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return null;
      return {
        x: Math.round(rect.x),
        y: Math.round(rect.y),
        w: Math.round(rect.width),
        h: Math.round(rect.height),
        bottom: Math.round(rect.bottom),
      };
    };
    const toasts = [...document.querySelectorAll(".share-toast")].map((el) => ({
      text: clean(el.textContent),
      hidden: el.hidden,
      box: (() => {
        const rect = el.getBoundingClientRect();
        return {
          x: Math.round(rect.x),
          y: Math.round(rect.y),
          w: Math.round(rect.width),
          h: Math.round(rect.height),
        };
      })(),
    }));
    return {
      script:
        document.querySelector('script[type="module"]')?.getAttribute("src") ??
        "",
      theme: document.documentElement.dataset.theme ?? "",
      pill: text(".layer-selector__current").slice(0, 80),
      provenance: text("#provenance").slice(0, 180),
      legend: text(".legend__photo").slice(0, 220),
      compare: text("#compare-divider").slice(0, 240),
      chart: text(".probe__status").slice(0, 240),
      measure: text(".probe details, .probe__measure, details").slice(0, 80),
      shareLabel: text(".share-button__label"),
      menuOpen: !document.querySelector("#more-menu")?.hidden,
      collapsed:
        document
          .querySelector("#controls")
          ?.classList.contains("is-collapsed") === true,
      toasts,
      info: boxOf("#hud-info"),
      cite: boxOf("#provenance"),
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
  }, spec.deadline ?? 100_000);
  try {
    const context = await browser.newContext({
      viewport: { width: spec.view.width, height: spec.view.height },
      deviceScaleFactor: 1,
      colorScheme: spec.theme,
      hasTouch: spec.view.phone,
      isMobile: spec.view.phone,
      permissions: ["clipboard-read", "clipboard-write"],
    });
    const page = await context.newPage();
    page.setDefaultTimeout(20_000);
    const tiles = [];
    page.on("response", (res) => {
      const url = res.url();
      const kind = /arcgisonline/i.test(url)
        ? "esri"
        : /earthdata|gibs/i.test(url)
          ? "gibs"
          : "";
      if (!kind) return;
      tiles.push({ status: res.status(), kind });
    });
    page.on("pageerror", (err) => errors.push(String(err).slice(0, 240)));
    await boot(page, spec);
    if (spec.settle) await page.waitForTimeout(spec.settle);
    await spec.run(page);
    await saveJpeg(page, spec.name, spec.hideCards === true);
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
    note({
      name: spec.name,
      errors,
      esriOk: tiles.filter(
        (tile) => tile.kind === "esri" && tile.status === 200
      ).length,
      gibsOk: tiles.filter(
        (tile) => tile.kind === "gibs" && tile.status === 200
      ).length,
      ...facts,
    });
  } finally {
    globalThis.clearTimeout(cap);
    await browser.close().catch(() => {});
  }
}

const queue = shots.filter((spec) => wanted(spec.name));
console.log(`live-review-15: ${queue.length} shots, ${workers} at a time`);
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
console.log("live-review-15: done");
