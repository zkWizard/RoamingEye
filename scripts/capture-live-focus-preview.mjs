// Regenerate docs/live-focus-preview after shots.
// Usage: npm run dev, then node scripts/capture-live-focus-preview.mjs
// LIVE_PHASE=before writes before-*.png. The default is after.
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const phase = process.env.LIVE_PHASE === "before" ? "before" : "after";
const outDir = "docs/live-focus-preview";
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});

async function boot(page) {
  await page.addInitScript(() => {
    window.localStorage.setItem("roamingeye:stories-welcome", "done");
  });
  await page.goto("http://127.0.0.1:5173/", { waitUntil: "domcontentloaded" });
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
    { timeout: 60000 }
  );
  const skip = page.locator("#intro-skip");
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await page.evaluate(() => {
    document.getElementById("time-hint")?.setAttribute("hidden", "");
  });
  await page.waitForTimeout(600);
}

const views = [
  { name: "desktop-1440x900", width: 1440, height: 900 },
  { name: "phone-390x844", width: 390, height: 844 },
];

const actions = [
  {
    name: "fires",
    query: "show me fires in California",
    pick: "Fires in California",
    wait: 7000,
  },
  {
    name: "wind",
    query: "wind over Texas",
    pick: "Wind over Texas",
    wait: 7000,
  },
  {
    name: "quakes",
    query: "earthquakes this week",
    pick: "Earthquakes",
    wait: 7000,
  },
  { name: "iss", query: "where is the ISS", pick: "ISS", wait: 8000 },
];

for (const view of views) {
  for (const action of actions) {
    const page = await browser.newPage({
      viewport: { width: view.width, height: view.height },
      deviceScaleFactor: 1,
    });
    await boot(page);
    const input = page.locator(".search__input");
    await input.click();
    await input.fill(action.query);
    await page.waitForTimeout(400);
    const row = page
      .locator(".search__result-name", { hasText: action.pick })
      .first();
    if (await row.isVisible().catch(() => false)) {
      await row.click();
      await page.waitForTimeout(action.wait);
    } else {
      console.log(`missing row ${action.pick} ${view.name}`);
    }
    const path = `${outDir}/${phase}-${view.name}-${action.name}.png`;
    await page.screenshot({ path, timeout: 60000 });
    console.log(`wrote ${path}`);
    await page.close();
  }
}

await browser.close();
