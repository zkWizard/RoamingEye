// Regenerate docs/city-spike-fix-preview shots.
// Usage: npm run dev, then node scripts/capture-city-spike-preview.mjs
// FRAME_PHASE=before writes before-*.jpg. The default is after.
// FRAME_PORT defaults to 5173.
// FRAME_PLACE=paris|tokyo limits the place.
// FRAME_VIEW=desktop-1440x900 or phone-390x844 limits the window.
// FRAME_SHOT=city|close limits the framing. The default is both.
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const phase = process.env.FRAME_PHASE === "before" ? "before" : "after";
const port = process.env.FRAME_PORT ?? "5173";
const placeFilter = process.env.FRAME_PLACE ?? "all";
const viewFilter = process.env.FRAME_VIEW ?? "all";
const shotFilter = process.env.FRAME_SHOT ?? "all";
const outDir = "docs/city-spike-fix-preview";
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
  { id: "paris", query: "Paris", label: /^Paris$/, close: true },
  { id: "tokyo", query: "Tokyo", label: /^Tokyo$/, close: false },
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

async function settle(page, ms) {
  const slice = 4000;
  for (let left = ms; left > 0; left -= slice) {
    await page.waitForTimeout(Math.min(slice, left));
    await page.evaluate(() => document.visibilityState);
  }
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
  const settleMs = Number(process.env.FRAME_SETTLE_MS ?? "68000");
  await settle(page, settleMs);
  const hash = await page.evaluate(() => window.location.hash);
  const dock = await page.evaluate(() => {
    const tilt = document.querySelector(".tilt-dock__3d");
    return {
      pill:
        document.querySelector(".layer-selector__current")?.textContent ?? "",
      pitch: window.__VIEW_PITCH__ ?? null,
      pressed: tilt?.getAttribute("aria-pressed") ?? "",
    };
  });
  console.log(place.id, hash, JSON.stringify(dock));
}

async function zoomCloser(page, view) {
  const x = Math.round(view.width * 0.42);
  const y = Math.round(view.height * 0.46);
  await page.mouse.move(x, y);
  for (let notch = 0; notch < 4; notch++) {
    await page.mouse.wheel(0, -100);
    await page.waitForTimeout(450);
  }
  await settle(page, Number(process.env.FRAME_CLOSE_MS ?? "18000"));
}

async function shot(page, file) {
  // A pointer left on the city, or on the wordmark, paints a coordinate tip.
  // The search field is not the globe, so the tip goes away.
  await page.locator(".search__input").hover();
  await page.evaluate(() => {
    const tip = document.querySelector("#hover-tooltip");
    if (!tip) return;
    tip.classList.remove("is-visible");
    tip.setAttribute("aria-hidden", "true");
    tip.textContent = "";
    tip.style.visibility = "hidden";
  });
  await page.waitForTimeout(250);
  await page.screenshot({
    path: file,
    type: "jpeg",
    quality: 72,
    timeout: 120_000,
  });
  console.log("SHOT", file);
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
    if (shotFilter !== "close") {
      const file = `${outDir}/${phase}-${place.id}-${view.name}.jpg`;
      await shot(page, file);
    }
    if (place.close && shotFilter !== "city") {
      await zoomCloser(page, view);
      const file = `${outDir}/${phase}-${place.id}-close-${view.name}.jpg`;
      await shot(page, file);
    }
    await page.close();
  }
}

await browser.close();
