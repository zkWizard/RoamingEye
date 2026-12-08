// Regenerate docs/quake-answer-preview shots.
// Usage: npm run dev, then node scripts/capture-quake-answer-preview.mjs
// FRAME_PHASE=before writes before-*.jpg. The default is after.
// FRAME_PORT defaults to 5173.
// FRAME_VIEW=desktop-1440x900 or phone-390x844 limits the window.
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const phase = process.env.FRAME_PHASE === "before" ? "before" : "after";
const port = process.env.FRAME_PORT ?? "5173";
const viewFilter = process.env.FRAME_VIEW ?? "all";
const outDir = "docs/quake-answer-preview";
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
    { timeout: 45_000 }
  );
  const skip = page.locator("#intro-skip");
  if (await skip.isVisible()) await skip.click();
  await page.evaluate(() => {
    document.getElementById("time-hint")?.setAttribute("hidden", "");
  });
  await page.locator(".view-card").first().waitFor({ state: "attached" });
}

async function askQuakes(page) {
  const input = page.locator(".search__input");
  await input.click();
  await input.fill("how many earthquakes today");
  const row = page.locator(".search__result", {
    hasText: "How many earthquakes today",
  });
  await row.waitFor({ state: "visible", timeout: 15_000 });
  await input.press("Enter");
  await page.waitForFunction(
    () => {
      const card = document.querySelector(".answer-card");
      if (!(card instanceof window.HTMLElement) || card.hidden) return false;
      const text = card.textContent ?? "";
      return /earthquake/i.test(text) && !/Checking/i.test(text);
    },
    null,
    { timeout: 45_000 }
  );
}

for (const view of views) {
  const page = await browser.newPage({
    viewport: { width: view.width, height: view.height },
    deviceScaleFactor: 1,
  });
  await boot(page);
  await askQuakes(page);
  await page.waitForFunction(
    () =>
      document
        .querySelector('[data-overlay="quakes"]')
        ?.getAttribute("aria-pressed") === "true",
    null,
    { timeout: 20_000 }
  );
  // Let the flight land and a first coat of monthly tiles arrive.
  await page.waitForTimeout(4500);
  const file = `${outDir}/${phase}-${view.name}.jpg`;
  await page.screenshot({ path: file, type: "jpeg", quality: 72 });
  const state = await page.evaluate(() => {
    const card = document.querySelector(".answer-card");
    const text =
      card instanceof window.HTMLElement
        ? (card.textContent ?? "").replace(/\s+/g, " ").trim()
        : "";
    return { text };
  });
  console.log(file, JSON.stringify(state));
  await page.close();
}

await browser.close();
