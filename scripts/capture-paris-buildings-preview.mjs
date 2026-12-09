// Regenerate docs/paris-buildings-preview shots.
// Usage: npm run dev, then node scripts/capture-city-buildings-preview.mjs
// FRAME_PHASE=before writes before-*.jpg. The default is after.
// FRAME_PORT defaults to 5173.
// FRAME_PLACE=paris|tokyo limits the place.
// FRAME_VIEW=desktop-1440x900 or phone-390x844 limits the window.
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

function requestHost(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

function requestPath(url) {
  try {
    return new URL(url).pathname;
  } catch {
    return "";
  }
}

const phase = process.env.FRAME_PHASE === "before" ? "before" : "after";
const port = process.env.FRAME_PORT ?? "5173";
const placeFilter = process.env.FRAME_PLACE ?? "all";
const viewFilter = process.env.FRAME_VIEW ?? "all";
const outDir = "docs/paris-buildings-preview";
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});

const views = [
  { name: "desktop-1440x900", width: 1440, height: 900 },
  { name: "phone-390x844", width: 390, height: 844 },
].filter((view) => viewFilter === "all" || view.name === viewFilter);

const places = [
  { id: "paris", query: "Paris", label: /^Paris$/ },
  { id: "tokyo", query: "Tokyo", label: /^Tokyo$/ },
].filter((place) => placeFilter === "all" || place.id === placeFilter);

async function boot(page) {
  await page.addInitScript(() => {
    window.localStorage.setItem("roamingeye:stories-welcome", "done");
  });
  await page.goto(`http://127.0.0.1:${port}/`, {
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

async function searchPlace(page, place) {
  const input = page.locator(".search__input");
  await input.click();
  await input.fill("");
  await input.fill(place.query);
  const row = page
    .locator(".search__result-name", { hasText: place.label })
    .first();
  await row.waitFor({ state: "visible", timeout: 20_000 });
  await row.click();
  await page
    .locator(".near-here")
    .waitFor({ state: "visible", timeout: 30_000 });
  // The flight lands, then the photo and the buildings stream in. A long
  // silent wait stalls the headless renderer, so keep ticking.
  const settle = Number(process.env.FRAME_SETTLE_MS ?? "40000");
  const slice = 4000;
  for (let left = settle; left > 0; left -= slice) {
    await page.waitForTimeout(Math.min(slice, left));
    await page.evaluate(() => document.visibilityState);
  }
  const settled = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const gaps = [];
        let last = window.performance.now();
        const loop = (now) => {
          gaps.push(now - last);
          last = now;
          if (gaps.length < 40) window.requestAnimationFrame(loop);
          else {
            const sorted = [...gaps].sort((a, b) => a - b);
            resolve({
              frames: gaps.length,
              p95: Math.round(sorted[Math.floor(sorted.length * 0.95)] ?? 0),
              max: Math.round(sorted[sorted.length - 1] ?? 0),
              over50: gaps.filter((gap) => gap > 50).length,
            });
          }
        };
        window.requestAnimationFrame(loop);
      })
  );
  console.log("SETTLED", place.id, JSON.stringify(settled));
  const hash = await page.evaluate(() => window.location.hash);
  const dock = await page.evaluate(() => {
    const controls = document.querySelector("#controls");
    const box = controls?.getBoundingClientRect();
    return {
      pill:
        document.querySelector(".layer-selector__current")?.textContent ?? "",
      source: document.querySelector("#provenance")?.textContent ?? "",
      dockWidth: box ? Math.round(box.width) : 0,
      near: document.querySelector(".near-here")?.innerText ?? "",
    };
  });
  console.log(place.id, hash, JSON.stringify(dock));
}

for (const view of views) {
  for (const place of places) {
    const page = await browser.newPage({
      viewport: { width: view.width, height: view.height },
      deviceScaleFactor: 1,
    });
    page.setDefaultTimeout(120_000);
    const hits = { overture: 0, openfreemap: 0, failed: 0 };
    page.on("response", (res) => {
      const url = res.url();
      const host = requestHost(url);
      const overture =
        host === "tiles.overturemaps.org" || host === "stac.overturemaps.org";
      const openfreemap = host === "tiles.openfreemap.org";
      if (overture) hits.overture += 1;
      if (openfreemap && requestPath(url).endsWith(".pbf"))
        hits.openfreemap += 1;
      if ((overture || openfreemap) && res.status() >= 400) {
        hits.failed += 1;
        console.log("TILE", res.status(), url.slice(0, 140));
      }
    });
    page.on("console", (msg) => {
      if (msg.type() === "error") console.log("PAGE", msg.text().slice(0, 240));
    });
    await boot(page);
    await searchPlace(page, place);
    const file = `${outDir}/${phase}-${place.id}-${view.name}.jpg`;
    await page.screenshot({
      path: file,
      type: "jpeg",
      quality: 72,
      timeout: 120_000,
    });
    console.log("SHOT", file, JSON.stringify(hits));
    await page.close();
  }
}

await browser.close();
