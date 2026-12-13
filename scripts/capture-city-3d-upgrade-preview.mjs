// Regenerate docs/city-3d-upgrade-preview shots.
// Usage: preview or dev server, then node scripts/capture-city-3d-upgrade-preview.mjs
// FRAME_PHASE=before writes before-*.jpg. The default is after.
// FRAME_PORT defaults to 5173.
// FRAME_PLACE=paris|tokyo|newyork limits the place.
// FRAME_VIEW=desktop-1440x900 or phone-390x844 limits the window.
import { execFileSync } from "node:child_process";
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const phase = process.env.FRAME_PHASE === "before" ? "before" : "after";
const port = process.env.FRAME_PORT ?? "5173";
const placeFilter = process.env.FRAME_PLACE ?? "all";
const viewFilter = process.env.FRAME_VIEW ?? "all";
const outDir = "docs/city-3d-upgrade-preview";
const useVideo = process.env.FRAME_VIDEO === "1";
const useX11 = process.env.FRAME_X11 === "1";
await mkdir(outDir, { recursive: true });
await mkdir("/tmp/city-video", { recursive: true });

const launchArgs = [
  "--use-gl=angle",
  "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader",
];

const views = [
  { name: "desktop-1440x900", width: 1440, height: 900 },
  { name: "phone-390x844", width: 390, height: 844 },
].filter((view) => viewFilter === "all" || view.name === viewFilter);

// Hashes from the oblique city search. Opening the link skips the search
// click, which wedges SwiftShader after the first shot.
const places = [
  {
    id: "paris",
    query: "Paris",
    name: /^Paris$/,
    sub: /France/,
    hash: "#layer=ndvi&t=2026-11&lat=48.66733&lon=2.35300&alt=-0.005054&pitch=55.0&place=48.8581%2C2.3530%2C48.8481%2C48.8681%2C2.3430%2C2.3630%2C%2CParis&q=Paris",
  },
  {
    id: "tokyo",
    query: "Tokyo",
    name: /^Tokyo$/,
    sub: /Japan/,
    hash: "#layer=ndvi&t=2026-11&lat=35.50485&lon=139.74950&alt=-0.004301&pitch=55.0&place=35.6870%2C139.7495%2C35.6770%2C35.6970%2C139.7395%2C139.7595%2C%2CTokyo&q=Tokyo",
  },
  {
    id: "newyork",
    query: "New York",
    name: /^New York$/,
    sub: /United States of America/,
    hash: "#layer=ndvi&t=2026-11&lat=40.53141&lon=-73.99570&alt=-0.004583&pitch=55.0&place=40.7216%2C-73.9957%2C40.7116%2C40.7316%2C-74.0057%2C-73.9857%2C%2CNew+York&q=New+York",
  },
].filter((place) => placeFilter === "all" || place.id === placeFilter);

async function boot(page, hash = "") {
  page.on("pageerror", (err) => console.log("PAGEERROR", err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error")
      console.log("CONSOLE", msg.text().slice(0, 180));
  });
  await page.addInitScript(() => {
    window.localStorage.setItem("roamingeye:stories-welcome", "done");
    window.localStorage.setItem("roamingeye:theme", "dark");
  });
  await page.goto(`http://127.0.0.1:${port}/${hash}`, {
    waitUntil: "domcontentloaded",
  });
  await page.waitForFunction(
    () => {
      const loader = document.querySelector("#loader");
      return (
        window.__APP_READY__ === true &&
        !!loader &&
        window.getComputedStyle(loader).visibility === "hidden"
      );
    },
    null,
    { timeout: 90_000 }
  );
  const skip = page.locator("#intro-skip");
  if (await skip.isVisible()) await skip.click();
  await page.evaluate(() => {
    document.getElementById("time-hint")?.setAttribute("hidden", "");
  });
}

async function settle(page, ms) {
  // Do not evaluate while SwiftShader is streaming the city. A second
  // call into that page can sit until the screenshot.
  await page.waitForTimeout(ms);
}

async function searchPlace(page, place) {
  const input = page.locator(".search__input");
  await input.click();
  await input.fill("");
  await input.fill(place.query);
  const row = page
    .locator(".search__result")
    .filter({
      has: page.locator(".search__result-sub", { hasText: place.sub }),
    })
    .first();
  await row.waitFor({ state: "visible", timeout: 20_000 });
  await page.addStyleTag({
    content:
      ".place-insights,.near-here,#hover-tooltip{display:none !important}",
  });
  const box = await row.boundingBox();
  console.log("ROW", place.id, JSON.stringify(box));
  if (box) {
    const hit = await page.evaluate(
      ({ x, y }) => {
        const el = document.elementFromPoint(x, y);
        return el
          ? `${el.tagName}.${String(el.className).slice(0, 80)}`
          : "none";
      },
      { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    );
    console.log("HIT", hit);
  }
  await page.evaluate(
    ({ query, sub }) => {
      const rows = [...document.querySelectorAll(".search__result")];
      const row = rows.find((el) => {
        const name =
          el.querySelector(".search__result-name")?.textContent ?? "";
        const text = el.querySelector(".search__result-sub")?.textContent ?? "";
        return name === query && text.includes(sub);
      });
      console.error(
        "PICK",
        row ? (row.textContent ?? "").slice(0, 80) : "missing"
      );
      if (row && typeof row.click === "function") row.click();
    },
    { query: place.query, sub: place.sub.source }
  );
  // The click is the last call into the page. Polling while the city
  // streams wedges SwiftShader, and the phone Near here card stays hidden.
  const settleMs = Number(process.env.FRAME_SETTLE_MS ?? "55000");
  await settle(page, settleMs);
  console.log("SETTLED", place.id);
}

async function shot(page, file) {
  await page.screenshot({
    path: file,
    type: "jpeg",
    quality: 78,
    timeout: 90_000,
  });
  console.log("SHOT", file);
}

for (const view of views) {
  for (const place of places) {
    console.log("BEGIN", place.id, view.name);
    const browser = await chromium.launch({
      headless: !useX11,
      args: [
        ...launchArgs,
        "--window-position=0,0",
        `--window-size=${view.width},${view.height + 80}`,
      ],
    });
    const context = await browser.newContext({
      viewport: { width: view.width, height: view.height },
      deviceScaleFactor: 1,
      recordVideo: useVideo
        ? {
            dir: "/tmp/city-video",
            size: { width: view.width, height: view.height },
          }
        : undefined,
    });
    const page = await context.newPage();
    page.setDefaultTimeout(120_000);
    const file = `${outDir}/${phase}-${place.id}-${view.name}.jpg`;
    const phoneShot = view.width < 500;
    let held = false;
    if (phoneShot) {
      page.on("console", (msg) => {
        if (msg.text().includes("HOLD")) held = true;
      });
      await page.addInitScript(() => {
        const orig = window.requestAnimationFrame.bind(window);
        let close = 0;
        window.requestAnimationFrame = (cb) =>
          orig((time) => {
            cb(time);
            const hash = window.location.hash;
            if (hash.indexOf("pitch=") !== -1 && hash.indexOf("alt=-") !== -1) {
              close += 1;
            }
            if (close >= 4) {
              window.console.error("HOLD");
              window.requestAnimationFrame = () => 0;
            }
          });
      });
    }
    try {
      const hash = process.env.FRAME_HASH === "1" ? place.hash : "";
      await boot(page, hash);
      if (hash) {
        await settle(page, Number(process.env.FRAME_SETTLE_MS ?? "28000"));
        console.log("SETTLED", place.id);
      } else {
        await searchPlace(page, place);
      }
      if (phoneShot) {
        const start = Date.now();
        while (!held && Date.now() - start < 180000) {
          await page.waitForTimeout(500);
        }
        if (!held) throw new Error("phone frame did not hold");
        await page.waitForTimeout(300);
      }
      if (process.env.FRAME_LOG === "1") {
        console.log("LOGGED", place.id);
      } else if (useX11) {
        const ids = execFileSync(
          "xdotool",
          ["search", "--onlyvisible", "--class", "Chromium"],
          {
            encoding: "utf8",
          }
        )
          .trim()
          .split("\n")
          .filter(Boolean);
        let best = null;
        for (const id of ids) {
          const geo = execFileSync("xdotool", ["getwindowgeometry", id], {
            encoding: "utf8",
          });
          const pos = geo.match(/Position: (\d+),(\d+)/);
          const size = geo.match(/Geometry: (\d+)x(\d+)/);
          if (!pos || !size) continue;
          const w = Number(size[1]);
          const h = Number(size[2]);
          if (w < view.width || h < view.height) continue;
          best = {
            x: Number(pos[1]),
            y: Number(pos[2]),
            w,
            h,
          };
        }
        if (!best) throw new Error("no chromium window");
        console.log("WINDOW", best);
        execFileSync("ffmpeg", [
          "-y",
          "-f",
          "x11grab",
          "-video_size",
          `${best.w}x${best.h}`,
          "-i",
          `:1.0+${best.x},${best.y}`,
          "-frames:v",
          "1",
          "-q:v",
          "3",
          file,
        ]);
        console.log("SHOT", file);
      } else if (!useVideo) {
        await shot(page, file);
      }
    } finally {
      await page.close();
      if (useVideo) {
        const video = page.video();
        const videoPath = video ? await video.path() : "";
        await context.close();
        if (videoPath) {
          execFileSync("ffmpeg", [
            "-y",
            "-sseof",
            "-0.4",
            "-i",
            videoPath,
            "-frames:v",
            "1",
            "-q:v",
            "3",
            file,
          ]);
          console.log("SHOT", file);
        }
      }
      await browser.close();
    }
  }
}
