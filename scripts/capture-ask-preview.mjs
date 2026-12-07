// Regenerate docs/ask-the-planet-preview.
// Usage: npm run dev, then node scripts/capture-ask-preview.mjs
// ASK_PHASE=before writes the before-*.png frames. The default is after.
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const phase = process.env.ASK_PHASE === "before" ? "before" : "after";
const outDir = "docs/ask-the-planet-preview";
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
  await page.waitForTimeout(800);
}

async function shot(page, name) {
  const path = `${outDir}/${phase}-${name}.png`;
  await page.screenshot({ path });
  console.log(`wrote ${path}`);
}

async function openSearch(page) {
  const input = page.locator(".search__input");
  await input.click();
  await page.waitForTimeout(400);
  return input;
}

const views = [
  { name: "desktop-1440x900", width: 1440, height: 900 },
  { name: "phone-390x844", width: 390, height: 844 },
];

for (const view of views) {
  const page = await browser.newPage({
    viewport: { width: view.width, height: view.height },
    deviceScaleFactor: 1,
  });
  await boot(page);
  await shot(page, `${view.name}-earth`);

  const input = await openSearch(page);
  await shot(page, `${view.name}-search`);

  await input.fill("show me fires in California");
  await page.waitForTimeout(500);
  await shot(page, `${view.name}-fires-query`);

  await input.fill("make the ocean glow");
  await page.waitForTimeout(500);
  await shot(page, `${view.name}-hint`);

  await input.fill("Paris");
  await page.waitForTimeout(500);
  await shot(page, `${view.name}-paris`);

  await page.close();
}

if (phase === "after") {
  const actions = [
    {
      name: "fires",
      query: "show me fires in California",
      pick: "Fires in California",
    },
    { name: "night", query: "night vision", pick: "Night vision" },
    { name: "wind", query: "wind over Texas", pick: "Wind over Texas" },
    { name: "quakes", query: "earthquakes this week", pick: "Earthquakes" },
    {
      name: "everest",
      query: "go to Everest in 3D",
      pick: "Go to Everest in 3D",
    },
    {
      name: "monsoon",
      query: "rain in India last monsoon",
      pick: "Rain in India",
    },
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
        await page.waitForTimeout(3500);
      }
      await shot(page, `${view.name}-${action.name}`);
      await page.close();
    }
  }
}

await browser.close();
