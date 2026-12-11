// Regenerate docs/city-polish-preview shots.
// Usage: npm run dev, then node scripts/capture-city-polish-preview.mjs
// FRAME_PHASE=before writes before-*.jpg. The default is after.
// FRAME_PORT defaults to 5173.
// FRAME_PLACE=paris|tokyo limits the place.
// FRAME_VIEW=desktop-1440x900 or phone-390x844 limits the window.
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const phase = process.env.FRAME_PHASE === "before" ? "before" : "after";
const port = process.env.FRAME_PORT ?? "5173";
const placeFilter = process.env.FRAME_PLACE ?? "all";
const viewFilter = process.env.FRAME_VIEW ?? "all";
const outDir = "docs/city-polish-preview";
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
  await page.evaluate(() => {
    const gaps = [];
    let last = window.performance.now();
    window.__FRAME_GAPS__ = gaps;
    const loop = (now) => {
      gaps.push(now - last);
      last = now;
      if (gaps.length < 800) window.requestAnimationFrame(loop);
    };
    window.requestAnimationFrame(loop);
  });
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
  const settle = Number(process.env.FRAME_SETTLE_MS ?? "55000");
  const slice = 4000;
  for (let left = settle; left > 0; left -= slice) {
    await page.waitForTimeout(Math.min(slice, left));
    await page.evaluate(() => document.visibilityState);
  }
  const hash = await page.evaluate(() => window.location.hash);
  const dock = await page.evaluate(() => {
    const controls = document.querySelector("#controls");
    const box = controls?.getBoundingClientRect();
    const gaps = window.__FRAME_GAPS__ ?? [];
    const sorted = [...gaps].sort((a, b) => a - b);
    const p95 = sorted[Math.floor(sorted.length * 0.95)] ?? 0;
    const max = sorted[sorted.length - 1] ?? 0;
    const over50 = gaps.filter((gap) => gap > 50).length;
    const tail = [...gaps.slice(-40)].sort((a, b) => a - b);
    const settled = tail[Math.floor(tail.length * 0.95)] ?? 0;
    const tilt = document.querySelector(".tilt-dock__3d");
    const tiltBox = tilt?.getBoundingClientRect();
    const tiltBg = tilt ? window.getComputedStyle(tilt).backgroundColor : "";
    return {
      pill:
        document.querySelector(".layer-selector__current")?.textContent ?? "",
      source: document.querySelector("#provenance")?.textContent ?? "",
      dockWidth: box ? Math.round(box.width) : 0,
      near: document.querySelector(".near-here")?.innerText ?? "",
      frames: gaps.length,
      p95: Math.round(p95),
      settled: Math.round(settled),
      max: Math.round(max),
      over50,
      pitch: window.__VIEW_PITCH__ ?? null,
      pressed: tilt?.getAttribute("aria-pressed") ?? "",
      tiltBg,
      tiltBox: tiltBox
        ? {
            x: Math.round(tiltBox.x),
            y: Math.round(tiltBox.y),
            w: Math.round(tiltBox.width),
            h: Math.round(tiltBox.height),
          }
        : null,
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
    await boot(page);
    await searchPlace(page, place);
    const file = `${outDir}/${phase}-${place.id}-${view.name}.jpg`;
    await page.screenshot({
      path: file,
      type: "jpeg",
      quality: 72,
      timeout: 120_000,
    });
    console.log("SHOT", file);
    await page.close();
  }
}

await browser.close();
