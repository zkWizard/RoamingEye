// Before/after shots for the phone tidy pass.
// FRAME_PHASE=before|after  FRAME_PORT=5173
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const phase = process.env.FRAME_PHASE === "before" ? "before" : "after";
const port = process.env.FRAME_PORT ?? "5173";
const outDir = "docs/phone-tidy-preview";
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
];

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
  await page.waitForTimeout(2500);
}

async function openDock(page, phone) {
  if (!phone) return;
  const fold = page.locator("#hud-collapse");
  const expanded = await fold.getAttribute("aria-expanded");
  if (expanded !== "true") await fold.click();
  await page.waitForTimeout(400);
}

async function searchTokyo(page) {
  const input = page.locator(".search__input");
  await input.click();
  await input.fill("");
  await input.fill("Tokyo");
  const row = page
    .locator(".search__result-name", { hasText: /^Tokyo$/ })
    .first();
  await row.waitFor({ state: "visible", timeout: 20_000 });
  await row.click();
  await page
    .locator(".near-here")
    .waitFor({ state: "visible", timeout: 25_000 });
  const settle = 12000;
  const slice = 4000;
  for (let left = settle; left > 0; left -= slice) {
    await page.waitForTimeout(Math.min(slice, left));
    await page.evaluate(() => document.visibilityState);
  }
}

for (const view of views) {
  const phone = view.width < 600;
  const page = await browser.newPage({
    viewport: { width: view.width, height: view.height },
    deviceScaleFactor: 1,
  });
  await boot(page);
  await openDock(page, phone);
  const dock = `${outDir}/${phase}-${view.name}-dock.jpg`;
  await page.screenshot({ path: dock, type: "jpeg", quality: 72 });
  console.log("SHOT", dock);
  await page.close();

  const city = await browser.newPage({
    viewport: { width: view.width, height: view.height },
    deviceScaleFactor: 1,
  });
  await boot(city);
  await searchTokyo(city);
  const tokyo = `${outDir}/${phase}-tokyo-${view.name}.jpg`;
  await city.screenshot({ path: tokyo, type: "jpeg", quality: 72 });
  console.log("SHOT", tokyo);
  await city.close();
}

await browser.close();
