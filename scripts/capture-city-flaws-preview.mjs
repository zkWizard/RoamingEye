// Regenerate docs/city-flaws-preview shots.
// Usage: npm run dev, then node scripts/capture-city-flaws-preview.mjs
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
const outDir = "docs/city-flaws-preview";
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
    { timeout: 60_000 }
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
    .waitFor({ state: "visible", timeout: 25_000 });
  // The flight lands, then sharper tiles and building meshes stream in.
  // A long silent wait stalls the headless renderer. Short waits, with a
  // tick between them, let those parses finish.
  const settle = Number(process.env.FRAME_SETTLE_MS ?? "24000");
  const slice = 4000;
  for (let left = settle; left > 0; left -= slice) {
    await page.waitForTimeout(Math.min(slice, left));
    await page.evaluate(() => document.visibilityState);
  }
  const hash = await page.evaluate(() => window.location.hash);
  const dock = await page.evaluate(() => {
    const track = document.querySelector(".timeline__track");
    const readout = document.querySelector(".timeline__readout");
    const status = document.querySelector("#timeline-status");
    return {
      pill: document.querySelector("#layer-selector")?.textContent ?? "",
      source: document.querySelector("#provenance")?.textContent ?? "",
      track: track ? window.getComputedStyle(track).display : "missing",
      readout: readout
        ? `${window.getComputedStyle(readout).display}:${readout.textContent}`
        : "missing",
      status: status
        ? `${window.getComputedStyle(status).display}:${status.textContent}`
        : "missing",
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
    await boot(page);
    await searchPlace(page, place);
    const file = `${outDir}/${phase}-${place.id}-${view.name}.jpg`;
    await page.screenshot({ path: file, type: "jpeg", quality: 72 });
    console.log("SHOT", file);
    await page.close();
  }
}

await browser.close();
